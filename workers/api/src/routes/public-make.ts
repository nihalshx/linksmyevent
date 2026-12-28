import {
  FREE_DESIGN,
  MakeDraftSchema,
  checkSlug,
  draftToContent,
  friendlyIssues,
} from '@linksmyevent/content'
import {
  createDb,
  getPublishedTemplate,
  isSlugAvailable,
  listLibrarySongs,
  listPublishedTemplates,
} from '@linksmyevent/db'
import { renderEventPage } from '@linksmyevent/renderer'
import type { Context, Hono } from 'hono'
import { cors } from 'hono/cors'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { MAKE_PASS_SECONDS, makePass, verifyMakePass } from '../signed'
import type { VerifyTurnstile } from '../turnstile'
import { eventUrl, loadBundle } from './events'

type C = Context<AppEnv>

const PassSchema = z.object({ turnstileToken: z.string().max(4096).optional() })
const PreviewSchema = z.object({
  pass: z.string().max(200).optional(),
  draft: z.unknown(),
  /** Start on the design's opening, as a guest does. */
  opening: z.boolean().optional(),
})

/** A signed-out visitor's requests, counted per connection. Answers a 429 response when over the limit. */
async function overLimit(c: C, what: 'pass' | 'preview' | 'link') {
  if (!c.env.MAKE_LIMITER) return null
  const ip = c.req.header('cf-connecting-ip') || 'unknown'
  const { success } = await c.env.MAKE_LIMITER.limit({ key: `${what}:${ip}` })
  return success
    ? null
    : apiError(c, 429, 'too_many', 'Too many tries from this connection. Please wait a minute.')
}

async function readJson<T>(c: C, schema: z.ZodType<T>): Promise<T | null> {
  try {
    const parsed = schema.safeParse(await c.req.json())
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/**
 * Try first (build roadmap Part 4, plan 2026-12-02-try-first). A visitor makes a page at /account/make
 * without an account; the draft stays in their browser. These routes list the designs, give a 30-minute
 * pass after one Turnstile check, and draw the draft with the real renderer. Nothing is stored, and the
 * draft (names, date, place) is never logged.
 */
export function registerPublicMake(app: Hono<AppEnv>, verify: VerifyTurnstile) {
  // Only the account calls these (other public routes are called by event pages or server to server).
  app.use('/v1/public/make/*', (c, next) =>
    cors({
      origin: (origin) => (origin === c.env.APP_ORIGIN ? origin : null),
      credentials: true,
      allowHeaders: ['Content-Type'],
      allowMethods: ['GET', 'POST'],
      maxAge: 600,
    })(c, next),
  )
  app.use('/v1/public/make/*', async (c, next) => {
    if (c.req.method === 'POST' && c.req.header('origin') !== c.env.APP_ORIGIN)
      return apiError(c, 403, 'bad_origin', 'This request is not allowed from here.')
    await next()
  })

  app.get('/v1/public/make/designs', async (c) => {
    const rows = await listPublishedTemplates(createDb(c.env.DB))
    const designs = await Promise.all(
      rows.map(async (t) => {
        const bundle = t.version ? await loadBundle(c.env, t.id, t.version) : null
        if (!bundle) return null
        return {
          id: t.id,
          name: t.name,
          tier: t.tier,
          occasions: t.occasions,
          version: t.version,
          palettes: bundle.manifest.palettes,
          introAnimations: bundle.manifest.introAnimations,
          editable: bundle.manifest.editable,
          fontChoices: (bundle.manifest.fontChoices ?? []).map((f) => ({
            id: f.id,
            name: f.name,
            hint: f.hint,
          })),
        }
      }),
    )
    return c.json({ designs: designs.filter(Boolean) }, 200, { 'Cache-Control': 'public, max-age=300' })
  })

  // The songs to choose from while making the page (the same library the account's Music screen offers).
  app.get('/v1/public/make/songs', async (c) => {
    const songs = await listLibrarySongs(createDb(c.env.DB))
    return c.json({ songs }, 200, { 'Cache-Control': 'public, max-age=300' })
  })

  // "Your page link" before sign-in: is this link name free right now? Nothing is held for them: the page gets
  // the name when it is made, if it is still free.
  app.get('/v1/public/make/link/:slug', async (c) => {
    const limited = await overLimit(c, 'link')
    if (limited) return limited
    const check = checkSlug(c.req.param('slug'))
    const available = check.ok && (await isSlugAvailable(createDb(c.env.DB), check.slug))
    return c.json(
      {
        slug: check.ok ? check.slug : c.req.param('slug'),
        available,
        message: !check.ok
          ? check.message
          : available
            ? 'That link is free.'
            : 'Someone already has that link name. Try another.',
        url: check.ok ? eventUrl(c.env, check.slug) : null,
      },
      200,
      { 'Cache-Control': 'no-store' },
    )
  })

  app.post('/v1/public/make/pass', async (c) => {
    const limited = await overLimit(c, 'pass')
    if (limited) return limited
    const input = await readJson(c, PassSchema)
    if (!input) return apiError(c, 400, 'bad_request', 'Something was missing. Please try again.')
    if (c.env.TURNSTILE_SECRET_KEY) {
      const ip = c.req.header('cf-connecting-ip') || undefined
      const ok = input.turnstileToken
        ? await verify(c.env.TURNSTILE_SECRET_KEY, input.turnstileToken, ip)
        : false
      if (!ok)
        return apiError(c, 403, 'turnstile_failed', 'We couldn’t check you’re not a robot. Please try again.')
    }
    const expiresAt = Math.floor(Date.now() / 1000) + MAKE_PASS_SECONDS
    return c.json({ pass: await makePass(c.env.BETTER_AUTH_SECRET, expiresAt), expiresAt }, 200, {
      'Cache-Control': 'no-store',
    })
  })

  app.post('/v1/public/make/preview', async (c) => {
    const limited = await overLimit(c, 'preview')
    if (limited) return limited
    const input = await readJson(c, PreviewSchema)
    if (!input) return apiError(c, 400, 'bad_request', 'Something was missing. Please try again.')
    if (!input.pass || !(await verifyMakePass(c.env.BETTER_AUTH_SECRET, input.pass)))
      return apiError(c, 401, 'need_pass', 'Please wait a moment and try again.')
    const parsed = MakeDraftSchema.safeParse(input.draft)
    if (!parsed.success) {
      const issue = friendlyIssues(parsed.error)[0]
      return c.json(
        { error: { code: 'invalid', message: issue?.message ?? 'Please check this.', field: issue?.path } },
        400,
      )
    }
    const content = draftToContent(parsed.data)
    const db = createDb(c.env.DB)
    // Any published design may be tried, Plus ones too; the plan lock applies when the page goes live.
    const template =
      (await getPublishedTemplate(db, content.look.templateId)) ??
      (await getPublishedTemplate(db, FREE_DESIGN))
    const bundle = template?.version ? await loadBundle(c.env, template.id, template.version) : null
    if (!template || !bundle)
      return apiError(c, 409, 'design_unavailable', 'That design is not available right now.')
    const render = c.env.RENDER_ORIGIN
    const html = renderEventPage({
      bundle,
      content,
      runtime: {
        eventId: 'evt_makepreview',
        pageUrl: eventUrl(c.env, 'your-names'),
        rsvpUrl: '#',
        // A page being tried shows no badge (owner, 28 Dec 2026).
        showBadge: false,
        now: new Date(),
        assetBase: `${render}/_t/${template.id}@${template.version}`,
        runtimeBase: `${render}/_lme`,
        icsBase: '#',
        reportUrl: '#',
        mediaUrl: () => '',
        preview: true,
        opening: input.opening,
      },
    })
    return c.html(html, 200, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })
  })
}
