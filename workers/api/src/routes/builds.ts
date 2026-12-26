import {
  BuildChangeSchema,
  BuildRequestSchema,
  defaultContent,
  friendlyIssues,
  type BuildRequest,
} from '@linksmyevent/content'
import {
  addBuildChange,
  builderEmail,
  createBuild,
  createDb,
  createOnlyEvent,
  deleteUnusedDraft,
  ensurePersonalWorkspace,
  getBuild,
  getPublishedTemplate,
  listBuildsOf,
  openBuildOf,
  pageOfWorkspace,
  type BuildRow,
  type DB,
  getEventById,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { z } from 'zod'
import type { AppEnv } from '../app'
import { buildChangesEmail, type SendEmail } from '../email'
import { apiError } from '../errors'
import { firstFreeSlug, plusOpenFor, startingLook } from './events'

/**
 * Built for you, the couple's side (spec 2026-12-03 section 8; boards BuiltForYou, BuiltForYouPhone): send the
 * details, see the request, ask for changes. The page is made as a draft in the couple's own account at once,
 * so their photos go straight onto it. Payment joins in Part 9; until then a request is taken without it.
 */

/** A request as its owner sees it. */
const view = (b: BuildRow) => ({
  id: b.id,
  eventId: b.eventId,
  status: b.status,
  details: b.details,
  changes: b.changes,
  /** Paid for. Only matters while payments are on: then our team starts once this is true. */
  paid: Boolean(b.paidAt),
  createdAt: b.createdAt,
})

function invalid(c: Parameters<typeof apiError>[0], error: z.ZodError) {
  const issue = friendlyIssues(error)[0]
  return c.json(
    { error: { code: 'invalid', message: issue?.message ?? 'Please check this.', field: issue?.path } },
    400,
  )
}

/** The design the draft starts in: the one they picked if anyone may use it now, else the occasion's own. */
async function lookFor(db: DB, details: BuildRequest, workspaceId: string) {
  const plusOpen = await plusOpenFor(db, workspaceId)
  if (details.design !== 'choose') {
    const picked = await getPublishedTemplate(db, details.design)
    if (picked?.version && (plusOpen || picked.tier !== 'premium')) return { templateId: picked.id }
  }
  return startingLook(db, details.occasion, plusOpen)
}

export function registerBuildRoutes(app: Hono<AppEnv>, { sendEmail }: { sendEmail: SendEmail }) {
  app.get('/v1/builds', async (c) => {
    const builds = await listBuildsOf(createDb(c.env.DB), c.get('user').id)
    return c.json({ builds: builds.map(view) })
  })

  app.post('/v1/builds', async (c) => {
    const sent = (await c.req.json().catch(() => null)) as { eventId?: unknown } | null
    const parsed = BuildRequestSchema.safeParse(sent)
    if (!parsed.success) return invalid(c, parsed.error)
    const details = parsed.data
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const already = () =>
      apiError(
        c,
        409,
        'already_open',
        'We are already making a page for you. You can send us changes for that one.',
      )
    if (await openBuildOf(db, user.id)) return already()
    const workspaceId = await ensurePersonalWorkspace(db, { id: user.id, name: user.name })
    // One account, one page (owner, 26 Dec 2026): our team works on the page they have; else on a new one.
    // An older account with several pages: the one they have open.
    const opened = typeof sent?.eventId === 'string' ? await getEventById(db, sent.eventId) : undefined
    const theirs = opened?.workspaceId === workspaceId ? opened : await pageOfWorkspace(db, workspaceId)
    if (theirs?.status === 'taken_down')
      return apiError(
        c,
        403,
        'taken_down',
        'This page was taken down by our team. Please write to us from Help.',
      )
    if (theirs) {
      const build = await createBuild(db, { workspaceId, eventId: theirs.id, userId: user.id, details })
      return build ? c.json({ build: view(build) }, 201) : already()
    }
    const content = defaultContent(details.occasion, {
      primary: details.primary,
      secondary: details.secondary,
      mainDate: details.date,
    })
    content.look = { ...content.look, ...(await lookFor(db, details, workspaceId)) }
    const slug = await firstFreeSlug(db, details.primary, details.secondary, Number(details.date.slice(0, 4)))
    let event: Awaited<ReturnType<typeof createOnlyEvent>>
    try {
      event = await createOnlyEvent(db, { workspaceId, slug, content })
    } catch {
      // Two taps at once: the other one is making the request.
      return already()
    }
    const build = await createBuild(db, { workspaceId, eventId: event.id, userId: user.id, details })
    if (!build) {
      // Two taps at once: the other one made the request. This draft is not needed.
      await deleteUnusedDraft(db, event.id)
      return already()
    }
    return c.json({ build: view(build) }, 201)
  })

  app.post('/v1/builds/:id/changes', async (c) => {
    const db = createDb(c.env.DB)
    const build = await getBuild(db, c.req.param('id'))
    if (!build || build.userId !== c.get('user').id)
      return apiError(c, 404, 'not_found', 'We could not find that request.')
    if (build.status === 'done')
      return apiError(c, 409, 'done', 'This page is finished. Write to us from Help if something is wrong.')
    const parsed = BuildChangeSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return invalid(c, parsed.error)
    await addBuildChange(db, build, { at: new Date().toISOString(), text: parsed.data.text })
    // Tell the person building it. The email carries none of the couple's words: they read them in admin.
    const to = await builderEmail(db, build)
    if (to)
      await sendEmail(c.env, buildChangesEmail(to, `${c.env.ADMIN_ORIGIN}/builds`)).catch(() => {
        console.error('build_changes_email_failed', build.id)
      })
    const fresh = await getBuild(db, build.id)
    return c.json({ build: view(fresh!) })
  })
}
