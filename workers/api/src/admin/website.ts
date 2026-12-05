import {
  defaultSiteSettings,
  mediaIdsIn,
  resolveSiteSettings,
  SiteSettingsSchema,
  type SiteMediaMap,
  type SiteSettings,
} from '@linksmyevent/content'
import {
  createDb,
  getSiteDraft,
  getSitePublished,
  listSiteVersions,
  publishSiteDraft,
  republishSite,
  saveSiteDraft,
  siteMediaByIds,
  type DB,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import type { AppEnv } from '../app'
import type { Env } from '../env'
import { apiError } from '../errors'
import type { TellSearchEngines } from '../indexnow'

/**
 * The website's settings (build roadmap Part 2; board AdminWebsite). Admin saves one draft, previews it with
 * a link, publishes it (KV `site:published`, which the site's Worker reads) and can go back to any version.
 */
type C = Context<AppEnv>
export type Guard = (action: 'site.edit') => (c: C) => Response | null
export type Audit = (
  c: C,
  action: string,
  targetType: string,
  targetId: string,
  details?: Record<string, unknown>,
) => Promise<void>

export const SITE_KEYS = {
  published: 'site:published',
  offers: 'site:offers',
  preview: (token: string) => `site:preview:${token}`,
} as const
const PREVIEW_TTL = 24 * 60 * 60

/** Where preview links point: the website (falls back to the account's origin, which is the website too). */
const siteOrigin = (env: Env) => (env.SITE_ORIGIN || env.APP_ORIGIN).replace(/\/$/, '')

function token(length = 24) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

/** The name and shape of every picture the settings use, so the site can caption it and give it alt text. */
export async function mediaFor(db: DB, settings: SiteSettings): Promise<SiteMediaMap> {
  const rows = await siteMediaByIds(db, mediaIdsIn(settings))
  return Object.fromEntries(
    rows.flatMap((m) =>
      // Library songs (Part 8) are for couples' pages, never the website.
      m.kind === 'song' ? [] : [[m.id, { name: m.name, kind: m.kind, width: m.width, height: m.height }]],
    ),
  )
}

export async function writePublished(env: Env, db: DB, version: number, data: unknown) {
  const settings = resolveSiteSettings(data)
  await env.KV.put(
    SITE_KEYS.published,
    JSON.stringify({
      version,
      settings,
      media: await mediaFor(db, settings),
      publishedAt: new Date().toISOString(),
    }),
  )
}

/** The website pages that show the saved settings' own words (the header and footer are on every page). */
const SETTINGS_PAGES = ['/', '/pricing', '/reviews']

export function registerWebsiteRoutes(
  app: Hono<AppEnv>,
  { guard, audit, tell }: { guard: Guard; audit: Audit; tell: TellSearchEngines },
) {
  const denied = guard('site.edit')

  app.get('/v1/admin/site', async (c) => {
    const no = denied(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const [draft, published] = await Promise.all([getSiteDraft(db), getSitePublished(db)])
    const view = (v: { number: number; data: unknown } | null) =>
      v ? { number: v.number, settings: resolveSiteSettings(v.data) } : null
    return c.json({ draft: view(draft), published: view(published), defaults: defaultSiteSettings() })
  })

  app.put('/v1/admin/site/draft', async (c) => {
    const no = denied(c)
    if (no) return no
    const body = (await c.req.json().catch(() => ({}))) as { settings?: unknown; base?: unknown }
    const parsed = SiteSettingsSchema.safeParse(body.settings)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return apiError(
        c,
        400,
        'invalid',
        issue ? `${issue.path.join(' › ')}: ${issue.message}` : 'These settings look wrong.',
      )
    }
    const db = createDb(c.env.DB)
    // The logo must be a logo from Media and the small icon a small icon: nothing else is drawn in their place.
    const { logo, favicon } = parsed.data.brand
    const chosen = await siteMediaByIds(
      db,
      [logo, favicon].filter((x): x is string => x !== null),
    )
    const is = (id: string | null, kind: 'logo' | 'favicon') =>
      id === null || chosen.some((m) => m.id === id && m.kind === kind)
    if (!is(logo, 'logo')) return apiError(c, 400, 'invalid', 'Choose a logo you added in Media.')
    if (!is(favicon, 'favicon')) return apiError(c, 400, 'invalid', 'Choose a small icon you added in Media.')
    const base = typeof body.base === 'number' ? body.base : null
    const saved = await saveSiteDraft(db, parsed.data, c.get('staff').id, base)
    if (saved === 'stale')
      return apiError(c, 409, 'stale', 'Someone else changed the website. Reload to see their changes.')
    return c.json(saved)
  })

  app.post('/v1/admin/site/publish', async (c) => {
    const no = denied(c)
    if (no) return no
    const db = createDb(c.env.DB)
    if (!(await getSiteDraft(db))) return apiError(c, 409, 'no_changes', 'There are no changes to publish.')
    const v = await publishSiteDraft(db, c.get('staff').id)
    await writePublished(c.env, db, v.number, v.data)
    await tell(c, SETTINGS_PAGES)
    await audit(c, 'site.publish', 'site', String(v.number))
    return c.json({ number: v.number })
  })

  app.get('/v1/admin/site/versions', async (c) => {
    const no = denied(c)
    if (no) return no
    return c.json({ versions: await listSiteVersions(createDb(c.env.DB)) })
  })

  app.post('/v1/admin/site/versions/:number/republish', async (c) => {
    const no = denied(c)
    if (no) return no
    const number = Number(c.req.param('number'))
    if (!Number.isInteger(number) || number < 1) return apiError(c, 404, 'not_found', 'No such version.')
    const db = createDb(c.env.DB)
    const v = await republishSite(db, number, c.get('staff').id).catch(() => null)
    if (!v) return apiError(c, 404, 'not_found', 'No such version.')
    await writePublished(c.env, db, v.number, v.data)
    await tell(c, SETTINGS_PAGES)
    await audit(c, 'site.go_back', 'site', String(v.number), { from: number })
    return c.json({ number: v.number })
  })

  app.post('/v1/admin/site/preview', async (c) => {
    const no = denied(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const draft = await getSiteDraft(db)
    if (!draft) return apiError(c, 409, 'no_changes', 'There is no draft to preview. Change something first.')
    const t = token()
    const settings = resolveSiteSettings(draft.data)
    await c.env.KV.put(
      SITE_KEYS.preview(t),
      JSON.stringify({ settings, media: await mediaFor(db, settings) }),
      {
        expirationTtl: PREVIEW_TTL,
      },
    )
    return c.json({ url: `${siteOrigin(c.env)}/?preview=${t}` })
  })
}

/**
 * The published settings for anyone (the site reads KV directly; this is for checks and tools). Couples without
 * written permission and unverified reviews are personal data that never leaves admin (DPDP).
 */
export function registerPublicSite(app: Hono<AppEnv>) {
  app.get('/v1/public/site', async (c) => {
    const stored = await c.env.KV.get<{ version: number; settings: unknown }>(SITE_KEYS.published, 'json')
    const settings = resolveSiteSettings(stored?.settings ?? null)
    return c.json({
      version: stored?.version ?? 0,
      settings: {
        ...settings,
        couples: settings.couples.filter((x) => x.permission),
        reviews: settings.reviews.filter((r) => r.verified),
      },
    })
  })
}
