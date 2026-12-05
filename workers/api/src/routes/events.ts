import {
  DEFAULT_PHOTO_SPOTS,
  albumCanPublish,
  dayWords,
  photoAlbumOf,
  DEFAULT_LOOK,
  EventContentSchema,
  OCCASIONS,
  PagePasswordSchema,
  PageSettingsSchema,
  ReadyDraftSchema,
  applyPageSettings,
  describeChanges,
  checkPageSafety,
  checkSlug,
  defaultContent,
  describeMatches,
  draftToContent,
  friendlyIssues,
  publishProblems,
  slugify,
  suggestSlugs,
  type EventContent,
  isNewDesign,
  isPlanId,
  todayInIndia,
  withCurrentOccasion,
} from '@linksmyevent/content'
import {
  DbError,
  countLiveEvents,
  createDb,
  createEvent,
  ensurePersonalWorkspace,
  flagPageAutomatically,
  getEventForUser,
  getPublishedTemplate,
  getWorkspace,
  isFlagOn,
  isSlugAvailable,
  keepOldLink,
  forgetOldLink,
  getEventById,
  listBuilderEvents,
  listEventsForUser,
  listPublishedTemplates,
  saveDraft,
  setEventPassword,
  setEventSlug,
  setEventStatus,
  setOfflineByPlan,
  shownWishes,
  addPageVersion,
  albumUsage,
  getAlbumPhoto,
  latestPageVersion,
  type DB,
} from '@linksmyevent/db'
import {
  hashPagePassword,
  kvKeys,
  removeSnapshot,
  renderEventPage,
  writeSnapshot,
  type PublishedSnapshot,
  type TemplateBundle,
} from '@linksmyevent/renderer'
import * as Sentry from '@sentry/cloudflare'
import type { Context, Hono } from 'hono'
import { limitsFor } from '../entitlements'
import { accountLink, pageLiveEmail, type SendEmail } from '../email'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { designOf, showsFor } from '../designs'
import { albumAllowed } from '../album/access'
import { removeAllFaces } from './album-faces'
import { eventForBuilder } from '../builds/access'
import { freeView, startFreeDays } from '../free/days'
import type { Env } from '../env'
import { apiError } from '../errors'
import { previewExpiry, signMedia } from '../signed'
import { registerHistoryRoutes } from './history'

type C = Context<AppEnv>
export type EventRow = NonNullable<Awaited<ReturnType<typeof getEventForUser>>>

/** Live pages per plan (Free, Plus, Pro; no Business plan, owner 30 Nov 2026). Part 9 moves every limit to one place. */

export const eventUrl = (env: Env, slug: string) => env.EVENT_URL.replace('{slug}', slug)

/** Load an event the signed-in person may use, or answer 404 (never reveal that it exists). */
type MemberRow = NonNullable<Awaited<ReturnType<typeof getEventForUser>>>
/** A page and how the caller reaches it: as a member of its account, or as the staff member building it. */
type PageRow = { event: MemberRow['event']; role: MemberRow['role'] | 'builder' }

async function eventFor(
  c: C,
  role?: 'viewer' | 'editor' | 'owner',
): Promise<{ db: DB; row: MemberRow | null }>
/** Routes that pass `builder: true` are also open to the staff member building this page (Built for you). */
async function eventFor(
  c: C,
  role: 'viewer' | 'editor',
  opts: { builder: true },
): Promise<{ db: DB; row: PageRow | null }>
async function eventFor(
  c: C,
  role: 'viewer' | 'editor' | 'owner' = 'viewer',
  opts?: { builder: true },
): Promise<{ db: DB; row: PageRow | null }> {
  const db = createDb(c.env.DB)
  const id = c.req.param('id') ?? ''
  const row = await getEventForUser(db, id, c.get('user').id, role)
  return { db, row: row ?? (opts?.builder ? await eventForBuilder(c, db, id) : null) }
}

function dbErrorResponse(c: C, err: unknown) {
  if (err instanceof DbError) {
    const status =
      err.code === 'slug_taken' ? 409 : err.code === 'not_found' ? 404 : err.code === 'forbidden' ? 403 : 400
    return apiError(c, status, err.code, err.message)
  }
  throw err
}

export async function loadBundle(env: Env, id: string, version: string) {
  return env.KV.get<TemplateBundle>(kvKeys.template(id, version), { type: 'json', cacheTtl: 300 })
}

/** The design a new page starts with: the occasion's default if it is published, else the first that fits. */
export async function startingLook(db: DB, occasion: (typeof OCCASIONS)[number], plusOpen: boolean) {
  // While Plus is locked, a new page never starts on a premium design it could not publish.
  const published = (await listPublishedTemplates(db)).filter((t) => plusOpen || t.tier !== 'premium')
  const preferred = DEFAULT_LOOK[occasion]
  if (published.some((t) => t.id === preferred.templateId)) return preferred
  const fits = published.find((t) => t.occasions.includes(occasion)) ?? published[0]
  return { templateId: fits?.id ?? 'starter', palette: 'default' }
}

export async function firstFreeSlug(db: DB, primary: string, secondary: string | undefined, year: number) {
  for (const s of suggestSlugs({ primary, secondary }, year)) if (await isSlugAvailable(db, s)) return s
  const base = slugify(primary) || 'my-event'
  for (;;) {
    const s = `${base.slice(0, 30)}-${Math.random().toString(36).slice(2, 6)}`
    if (await isSlugAvailable(db, s)) return s
  }
}

const NewEventSchema = z.object({
  occasion: z.enum(OCCASIONS, { error: 'Please choose what you are celebrating.' }),
  primary: z.string().trim().min(1, 'Please add a name.').max(80),
  secondary: z.string().trim().max(80).optional(),
  hosts: z.string().trim().max(200).optional(),
  marriedYear: z.number({ error: 'Please check the year you married.' }).int().optional(),
  mainDate: z.iso.date({ error: 'Please pick the date.' }),
  city: z.string().trim().max(80).optional(),
})

async function body<T>(
  c: C,
  schema: z.ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; res: Response }> {
  let raw: unknown
  try {
    raw = await c.req.json()
  } catch {
    return { ok: false, res: apiError(c, 400, 'bad_request', 'Something was missing. Please try again.') }
  }
  const parsed = schema.safeParse(raw)
  if (parsed.success) return { ok: true, data: parsed.data }
  const issue = friendlyIssues(parsed.error)[0]
  return {
    ok: false,
    res: c.json(
      { error: { code: 'invalid', message: issue?.message ?? 'Please check this.', field: issue?.path } },
      400,
    ),
  }
}

/** Plus (premium) designs are open on a paid plan, or to everyone while the beta switch is on. */
export async function plusOpenFor(db: DB, workspaceId: string) {
  return (await limitsFor(db, workspaceId)).premiumDesigns
}

/** The design the live page shows now (from its published snapshot), or null when it is not published. */
async function liveTemplateId(env: Env, eventId: string) {
  const snap = await env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
  return snap?.templateId ?? null
}

/** The same JSON whatever order the keys were written in. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  )
}

/**
 * Changes what guests see on a live page right away, without publishing the draft's other edits
 * (page settings, the password; plan 2026-12-02-page-features). `publishedAt` moves on, because it is
 * part of the page server's cache key. False when the page is not live.
 */
export async function liveSnapshotPatch(
  env: Env,
  eventId: string,
  patch: (s: PublishedSnapshot) => PublishedSnapshot,
): Promise<boolean> {
  const snap = await env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
  if (!snap || snap.status !== 'live') return false
  await writeSnapshot(env.KV, { ...patch(snap), publishedAt: new Date().toISOString() })
  return true
}

/** The wishes a live page shows: the newest 60 the couple chose to show. */
export async function snapshotWishes(db: DB, eventId: string) {
  return (await shownWishes(db, eventId, 60)).map((w) => ({ name: w.name, message: w.message }))
}

/** A page as the app sees it, with whether Premium designs are open to it and which design is live. */
export async function eventView(env: Env, db: DB, row: PageRow) {
  const e = row.event
  const design = await designOf(env, db, e.draftContent.look.templateId)
  const workspace = await getWorkspace(db, e.workspaceId)
  const limits = await limitsFor(db, e.workspaceId)
  const live = await env.KV.get<PublishedSnapshot>(kvKeys.published(e.id), 'json')
  return {
    // What the account's plan allows here, so the screens can show a lock. The server still checks each one.
    // The account the page belongs to: Plan and billing shows that account's plan (a helper reads it too).
    workspaceId: e.workspaceId,
    limits: { functions: limits.functions, passwordPage: limits.passwordPage, replies: limits.replies },
    // Free's 30 days open to guests: the end date and the days left, or null when they do not apply.
    free: freeView(workspace, await isFlagOn(db, 'beta_unlimited')),
    // The design's name and its photo spots: the Photos tab shows one tile per spot (Part 8d).
    designName: design.name,
    photoSpots: design.photoSpots,
    plusOpen: limits.premiumDesigns,
    // Whether guests are asked for a password. The hash itself never leaves the server.
    hasPassword: Boolean(e.passwordHash),
    liveTemplateId: live?.templateId ?? null,
    id: e.id,
    slug: e.slug,
    title: e.title,
    occasion: e.occasion,
    status: e.status,
    role: row.role,
    publishedAt: e.publishedAt,
    updatedAt: e.updatedAt,
    url: eventUrl(env, e.slug),
    // Saved after the last publish, and not simply undone back to what guests see.
    hasUnpublishedChanges:
      e.status === 'live' &&
      e.publishedAt !== null &&
      e.updatedAt > e.publishedAt &&
      (!live || stableJson(live.content) !== stableJson(e.draftContent)),
    content: withCurrentOccasion(e.draftContent),
  }
}

/**
 * Scam word check (task 1.23, packages/content/src/safety.ts). A match goes to the moderators as an
 * automatic report; publishing is never blocked and the couple is never told. Logs the page ID only,
 * never page text (it can hold guests' and couples' personal details).
 */
async function checkForScamWords(db: DB, eventId: string, content: EventContent) {
  try {
    const check = checkPageSafety(content)
    if (!check.flagged) return
    const result = await flagPageAutomatically(db, eventId, describeMatches(check.matches))
    console.warn('page_auto_flagged', eventId, result)
  } catch {
    console.error('page_auto_flag_failed', eventId)
  }
}

/**
 * What our team's builder saves (Built for you): the page's words, design and photos. The couple's own choices
 * stay as they are: page settings, the album's download and names-on-photos switches, how guests reply, the
 * save-the-date, the thank-you page and the music.
 */
function keepCoupleChoices(incoming: EventContent, theirs: EventContent): EventContent {
  const { saveTheDate: _s, thankYou: _t, music: _m, ...rest } = incoming
  return {
    ...rest,
    rsvp: theirs.rsvp,
    settings: theirs.settings,
    album: {
      ...incoming.album,
      allowDownload: theirs.album.allowDownload,
      watermark: theirs.album.watermark,
    },
    ...(theirs.saveTheDate ? { saveTheDate: theirs.saveTheDate } : {}),
    ...(theirs.thankYou ? { thankYou: theirs.thankYou } : {}),
    ...(theirs.music ? { music: theirs.music } : {}),
  }
}

/**
 * The photo album's switches are changed only through page settings, where the plan, the date and the photos
 * are checked: saving the page keeps them as they are.
 */
function withStoredAlbum(incoming: EventContent, stored: EventContent): EventContent {
  const { photoAlbum: _theirs, ...rest } = incoming
  return { ...rest, ...(stored.photoAlbum ? { photoAlbum: stored.photoAlbum } : {}) }
}

export function registerEventRoutes(app: Hono<AppEnv>, { sendEmail }: { sendEmail: SendEmail }) {
  app.get('/v1/events', async (c) => {
    const db = createDb(c.env.DB)
    const user = c.get('user').id
    const rows = await listEventsForUser(db, user)
    // Built for you: the pages this staff member is building for couples, after their own.
    const building = (await listBuilderEvents(db, user))
      .filter((b) => !rows.some((r) => r.id === b.id))
      .map((b) => ({ ...b, role: 'builder' as const }))
    return c.json({ events: [...rows, ...building].map((e) => ({ ...e, url: eventUrl(c.env, e.slug) })) })
  })

  // A new page from who and when, with a free link name for now. The account makes pages from a draft
  // (/v1/events/from-draft) since the old setup steps were retired (4 Dec 2026); the API tests use this.
  app.post('/v1/events', async (c) => {
    const parsed = await body(c, NewEventSchema)
    if (!parsed.ok) return parsed.res
    const input = parsed.data
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const workspaceId = await ensurePersonalWorkspace(db, { id: user.id, name: user.name })
    const content = defaultContent(input.occasion, input)
    content.look = {
      ...content.look,
      ...(await startingLook(db, input.occasion, await plusOpenFor(db, workspaceId))),
    }
    const slug = await firstFreeSlug(db, input.primary, input.secondary, Number(input.mainDate.slice(0, 4)))
    try {
      const event = await createEvent(db, { workspaceId, slug, content })
      const row = await getEventForUser(db, event.id, user.id)
      return c.json({ event: await eventView(c.env, db, row!) }, 201)
    } catch (err) {
      return dbErrorResponse(c, err)
    }
  })

  // Try first (plan 2026-12-02-try-first): the page made signed out at /make becomes this account's page.
  // The design they tried is kept, Plus too; the plan lock applies when it goes live.
  app.post('/v1/events/from-draft', async (c) => {
    const parsed = await body(c, z.object({ draft: ReadyDraftSchema }))
    if (!parsed.ok) return parsed.res
    const draft = parsed.data.draft
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const workspaceId = await ensurePersonalWorkspace(db, { id: user.id, name: user.name })
    const content = draftToContent(draft)
    const template = await getPublishedTemplate(db, draft.look.templateId)
    const bundle = template?.version ? await loadBundle(c.env, template.id, template.version) : null
    if (!template || !bundle) {
      content.look = {
        ...content.look,
        ...(await startingLook(db, draft.occasion, await plusOpenFor(db, workspaceId))),
      }
    } else if (!bundle.manifest.palettes.some((p) => p.id === draft.look.palette)) {
      content.look = { ...content.look, palette: bundle.manifest.palettes[0]?.id ?? 'default' }
    }
    const slug = await firstFreeSlug(db, draft.primary, draft.secondary, Number(draft.date.slice(0, 4)))
    try {
      const event = await createEvent(db, { workspaceId, slug, content })
      const row = await getEventForUser(db, event.id, user.id)
      return c.json({ event: await eventView(c.env, db, row!) }, 201)
    } catch (err) {
      return dbErrorResponse(c, err)
    }
  })

  app.get('/v1/events/:id', async (c) => {
    const { db, row } = await eventFor(c, 'viewer', { builder: true })
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    return c.json({ event: await eventView(c.env, db, row) })
  })

  app.put('/v1/events/:id/content', async (c) => {
    const { db, row } = await eventFor(c, 'editor', { builder: true })
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const parsed = await body(c, z.object({ content: EventContentSchema }))
    if (!parsed.ok) return parsed.res
    try {
      await saveDraft(
        db,
        row.event.id,
        withStoredAlbum(
          row.role === 'builder'
            ? keepCoupleChoices(parsed.data.content, row.event.draftContent)
            : parsed.data.content,
          row.event.draftContent,
        ),
      )
    } catch (err) {
      return dbErrorResponse(c, err)
    }
    // The same page again, as this caller reaches it (a member, or the staff member building it).
    const fresh = await getEventById(db, row.event.id)
    return c.json({ event: await eventView(c.env, db, { event: fresh!, role: row.role }) })
  })

  // "Choose your link name": live availability check with suggestions.
  app.get('/v1/slugs/:slug', async (c) => {
    const db = createDb(c.env.DB)
    const check = checkSlug(c.req.param('slug'))
    const wanted = check.ok ? check.slug : null
    const eventId = c.req.query('eventId')
    let mine = false
    let ownId: string | undefined
    if (check.ok && eventId) {
      const row = await getEventForUser(db, eventId, c.get('user').id)
      mine = row?.event.slug === check.slug
      ownId = row?.event.id
    }
    // A page's own old names are open to it (switching back); other pages' old names are not.
    const available = check.ok && (mine || (await isSlugAvailable(db, check.slug, ownId)))
    const suggestions: string[] = []
    if (!available && eventId) {
      const row = await getEventForUser(db, eventId, c.get('user').id)
      if (row) {
        const people = row.event.draftContent.people
        const year = Number(row.event.mainDate.slice(0, 4))
        for (const s of suggestSlugs(people, year)) {
          if (suggestions.length >= 3) break
          if (s !== wanted && (s === row.event.slug || (await isSlugAvailable(db, s, row.event.id))))
            suggestions.push(s)
        }
      }
    }
    return c.json({
      slug: check.ok ? check.slug : c.req.param('slug'),
      available,
      message: !check.ok
        ? check.message
        : available
          ? 'That link is yours.'
          : 'Someone already has that link name.',
      suggestions,
      url: check.ok ? eventUrl(c.env, check.slug) : null,
    })
  })

  // Page settings (board AccountSettings) and the save-the-date switch: saved to the draft, and a live
  // page changes at once. Other unpublished edits stay unpublished.
  app.put('/v1/events/:id/settings', async (c) => {
    const { db, row } = await eventFor(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const parsed = await body(c, PageSettingsSchema)
    if (!parsed.ok) return parsed.res
    const e = row.event
    // The photo album (Part 8d): Pro only, published only after the day and with photos in it.
    const album = parsed.data.photoAlbum
    if (album) {
      // Off is always allowed: a couple no longer on Pro can still take the album and its faces away.
      const onlyOff = Object.entries(album).every(([key, value]) => key !== 'cover' && value === false)
      if (!onlyOff && !(await albumAllowed(db, e.workspaceId)))
        return apiError(c, 403, 'plan', 'The photo album is part of Pro.')
      const now = photoAlbumOf(e.draftContent)
      if (album.on && !now.on) {
        if (!albumCanPublish(e.draftContent))
          return apiError(
            c,
            409,
            'too_early',
            `You can publish the album after your day, ${dayWords(e.draftContent.mainDate)}.`,
          )
        if ((await albumUsage(db, e.id)).photos === 0)
          return apiError(c, 400, 'no_photos', 'Add photos to your album first.')
      }
      if (album.cover && album.cover !== now.cover && !(await getAlbumPhoto(db, e.id, album.cover)))
        return apiError(c, 400, 'invalid', 'Please choose a photo from this album.')
    }
    const hadOtherChanges = e.status === 'live' && e.publishedAt !== null && e.updatedAt > e.publishedAt
    try {
      await saveDraft(db, e.id, applyPageSettings(e.draftContent as EventContent, parsed.data))
    } catch (err) {
      return dbErrorResponse(c, err)
    }
    // Face search turned off: every face of this page is deleted (Part 8d).
    if (album?.faces === false && photoAlbumOf(e.draftContent).faces) await removeAllFaces(c.env, db, e)
    const live = await liveSnapshotPatch(c.env, e.id, (snap) => ({
      ...snap,
      content: applyPageSettings(snap.content, parsed.data),
    }))
    // Nothing else was waiting, so the page still matches the draft.
    if (live && !hadOtherChanges) await setEventStatus(db, e.id, 'live', new Date())
    const fresh = await getEventForUser(db, e.id, c.get('user').id)
    return c.json({ event: await eventView(c.env, db, fresh!) })
  })

  // The page password (board AccountSettings): only the owner sets it. Stored hashed; a live page asks
  // for it at once. Null removes it.
  app.put('/v1/events/:id/password', async (c) => {
    const { db, row } = await eventFor(c, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const parsed = await body(c, PagePasswordSchema)
    if (!parsed.ok) return parsed.res
    // Removing a password always works; setting one needs a plan with the password page.
    if (parsed.data.password !== null && !(await limitsFor(db, row.event.workspaceId)).passwordPage)
      return apiError(c, 403, 'plan', 'A password page comes with Plus and Pro.')
    const hash = parsed.data.password === null ? null : await hashPagePassword(parsed.data.password)
    await setEventPassword(db, row.event.id, hash)
    await liveSnapshotPatch(c.env, row.event.id, ({ passwordHash: _old, ...snap }) => ({
      ...snap,
      ...(hash ? { passwordHash: hash } : {}),
    }))
    const fresh = await getEventForUser(db, row.event.id, c.get('user').id)
    return c.json({ event: await eventView(c.env, db, fresh!) })
  })

  app.put('/v1/events/:id/slug', async (c) => {
    const { db, row } = await eventFor(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const parsed = await body(c, z.object({ slug: z.string().max(60) }))
    if (!parsed.ok) return parsed.res
    const check = checkSlug(parsed.data.slug)
    if (!check.ok) return apiError(c, 400, check.reason, check.message)
    const old = row.event.slug
    if (check.slug !== old) {
      if (!(await isSlugAvailable(db, check.slug, row.event.id)))
        return apiError(c, 409, 'slug_taken', 'Someone already has that link name. Try another.')
      await setEventSlug(db, row.event.id, check.slug)
      // Taking an old name back: it is the page's name again, not an old link.
      await forgetOldLink(db, row.event.id, check.slug)
      // A page that has been live keeps its old link: guests holding it are forwarded to the new one (the page
      // server, by snapshot.slug), and nobody else can take the name. Three old names at most.
      if (row.event.publishedAt) {
        for (const name of await keepOldLink(db, row.event.id, old)) await c.env.KV.delete(kvKeys.slug(name))
        await c.env.KV.put(kvKeys.slug(old), row.event.id)
      }
      // A live page moves to its new link at once.
      if (row.event.status === 'live') {
        const snap = await c.env.KV.get<PublishedSnapshot>(kvKeys.published(row.event.id), 'json')
        if (snap) await writeSnapshot(c.env.KV, { ...snap, slug: check.slug })
      }
    }
    const fresh = await getEventForUser(db, row.event.id, c.get('user').id)
    return c.json({ event: await eventView(c.env, db, fresh!) })
  })

  /**
   * Publish the draft: the checks, the snapshot guests see, and a line in the page history. "Go back" in Page
   * history publishes an old version through here too (`summary` says so).
   */
  async function publishEvent(c: C, db: DB, row: EventRow, opts: { summary?: string } = {}) {
    if (row.event.status === 'taken_down') {
      return apiError(
        c,
        403,
        'taken_down',
        'This page was removed for breaking our rules. Write to hello@linksmyevent.com.',
      )
    }
    const content = row.event.draftContent as EventContent
    const problems = publishProblems(content)
    if (problems.length) {
      return c.json({ error: { code: 'not_ready', message: problems[0]!.message, problems } }, 400)
    }
    const workspace = await getWorkspace(db, row.event.workspaceId)
    const plan: PublishedSnapshot['plan'] = isPlanId(workspace?.planId) ? workspace.planId : 'free'
    const limits = await limitsFor(db, row.event.workspaceId)
    if (limits.functions !== null && content.functions.length > limits.functions) {
      return apiError(
        c,
        403,
        'limit_reached',
        `Free pages have ${limits.functions} functions. Remove one, or choose Plus to keep them all.`,
      )
    }
    if (row.event.status !== 'live' && limits.livePages !== null) {
      const live = await countLiveEvents(db, row.event.workspaceId)
      if (live >= limits.livePages) {
        return apiError(
          c,
          403,
          'limit_reached',
          'Your plan has no more live pages. Unpublish another page or upgrade.',
        )
      }
    }
    const template = await getPublishedTemplate(db, content.look.templateId)
    // Premium designs need a paid plan (or the beta switch). A live page keeps the design it already has.
    if (
      template?.tier === 'premium' &&
      (await liveTemplateId(c.env, row.event.id)) !== template.id &&
      !(await plusOpenFor(db, row.event.workspaceId))
    ) {
      return apiError(
        c,
        403,
        'premium_design',
        `${template.name} is a premium design. Pick a free design to go live now, or upgrade to Plus to use it.`,
      )
    }
    if (!template?.version || !(await loadBundle(c.env, template.id, template.version))) {
      return apiError(
        c,
        409,
        'design_unavailable',
        'That design is not available right now. Please pick another.',
      )
    }
    const now = new Date()
    // Free is open to guests for 30 days: the count starts once, and the page carries its end date.
    const freeEnds = await startFreeDays(db, row.event.workspaceId, now)
    await writeSnapshot(c.env.KV, {
      eventId: row.event.id,
      workspaceId: row.event.workspaceId,
      slug: row.event.slug,
      status: 'live',
      content,
      templateId: template.id,
      templateVersion: template.version,
      plan,
      publishedAt: now.toISOString(),
      ...(row.event.passwordHash ? { passwordHash: row.event.passwordHash } : {}),
      ...(freeEnds ? { freeUntil: freeEnds } : {}),
      wishes: await snapshotWishes(db, row.event.id),
    })
    await setEventStatus(db, row.event.id, 'live', now)
    if (row.event.offlineByPlan) await setOfflineByPlan(db, row.event.id, false)
    // Page history (Part 8): what guests see now, with what changed in plain words.
    const prev = await latestPageVersion(db, row.event.id)
    await addPageVersion(db, {
      eventId: row.event.id,
      content,
      templateId: template.id,
      templateVersion: template.version,
      summary:
        opts.summary ??
        (prev || row.event.publishedAt === null
          ? describeChanges(prev?.content ?? null, content, { designName: template.name })
          : 'Published changes'),
      publishedBy: c.get('user').id,
    })
    await checkForScamWords(db, row.event.id, content)
    if (row.event.publishedAt === null) {
      // First publish: email the link (task 1.24). In the background, so publishing never waits on it.
      const url = eventUrl(c.env, row.event.slug)
      const mail = sendEmail(
        c.env,
        pageLiveEmail(c.get('user').email, content.title, url, accountLink(c.env)),
      ).catch((error: unknown) => {
        Sentry.captureException(error)
        console.error('page_live_email_failed', row.event.id)
      })
      try {
        c.executionCtx.waitUntil(mail)
      } catch {
        await mail // tests have no execution context
      }
    }
    const fresh = await getEventForUser(db, row.event.id, c.get('user').id)
    return c.json({ event: await eventView(c.env, db, fresh!) })
  }

  app.post('/v1/events/:id/publish', async (c) => {
    const { db, row } = await eventFor(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    return publishEvent(c, db, row)
  })

  registerHistoryRoutes(app, { eventFor, publish: publishEvent })

  app.post('/v1/events/:id/unpublish', async (c) => {
    const { db, row } = await eventFor(c, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    // A page our team took down stays taken down: unpublishing must not clear that (then Publish would work).
    if (row.event.status === 'taken_down')
      return apiError(
        c,
        403,
        'taken_down',
        'This page was taken down by our team. Write to us to bring it back.',
      )
    await removeSnapshot(c.env.KV, row.event.id, row.event.slug)
    await setEventStatus(db, row.event.id, 'unpublished')
    const fresh = await getEventForUser(db, row.event.id, c.get('user').id)
    return c.json({ event: await eventView(c.env, db, fresh!) })
  })

  // Live preview in the editor: the real renderer with the couple's unsaved changes. Editors only, as
  // viewers never edit (Part 6: a viewer can't use any write-method route).
  app.post('/v1/events/:id/preview', async (c) => {
    const { db, row } = await eventFor(c, 'editor', { builder: true })
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    let content = row.event.draftContent as EventContent
    const raw = (await c.req.json().catch(() => ({}))) as { content?: unknown }
    if (raw.content) {
      const parsed = EventContentSchema.safeParse(raw.content)
      if (parsed.success) content = parsed.data
    }
    const template =
      (await getPublishedTemplate(db, content.look.templateId)) ?? (await getPublishedTemplate(db, 'starter'))
    const bundle = template?.version ? await loadBundle(c.env, template.id, template.version) : null
    if (!template || !bundle)
      return apiError(c, 409, 'design_unavailable', 'That design is not available right now.')
    const api = c.env.API_ORIGIN
    const render = c.env.RENDER_ORIGIN
    // Sign every photo the page may show (the renderer's mediaUrl is synchronous).
    const exp = previewExpiry()
    const refs = [content.cover.photo, content.story?.photo, ...content.album.photos].filter(
      (m) => m !== undefined,
    )
    const sigs = new Map(
      await Promise.all(
        refs.map(
          async (m) => [m.id, await signMedia(c.env.BETTER_AUTH_SECRET, row.event.id, m.id, exp)] as const,
        ),
      ),
    )
    const html = renderEventPage({
      bundle,
      content,
      runtime: {
        eventId: row.event.id,
        pageUrl: eventUrl(c.env, row.event.slug),
        rsvpUrl: '#',
        showBadge: true,
        now: new Date(),
        assetBase: `${render}/_t/${template.id}@${template.version}`,
        runtimeBase: `${render}/_lme`,
        icsBase: `${render}/_ics/${row.event.id}`,
        reportUrl: '#',
        mediaUrl: (ref, w) =>
          `${api}/v1/public/media/${row.event.id}/${ref.id}/${w}.webp?exp=${exp}&sig=${sigs.get(ref.id) ?? ''}`,
        preview: true,
      },
    })
    return c.html(html, 200, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })
  })

  // Designs for "Pick a design" and "Change design".
  app.get('/v1/templates', async (c) => {
    const db = createDb(c.env.DB)
    const rows = await listPublishedTemplates(db)
    const today = todayInIndia()
    const templates = await Promise.all(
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
          // Build roadmap Part 7: the New badge admin sets, and what the design shows.
          isNew: isNewDesign(t.newUntil, today),
          shows: await showsFor(c.env, db, { slug: t.id, ...t }),
          photoSpots: bundle.manifest.photoSpots ?? DEFAULT_PHOTO_SPOTS,
        }
      }),
    )
    return c.json({ templates: templates.filter(Boolean) })
  })
}
