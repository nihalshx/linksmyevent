import { applyPageSettings, pageSettingsOf, type EventContent, type MediaRef } from '@linksmyevent/content'
import {
  existingMediaIds,
  getEventForUser,
  getPageVersion,
  listPageVersions,
  saveDraft,
  type DB,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import type { EventRow } from './events'

type C = Context<AppEnv>

/** "28 Nov, 8:15 pm" in the page's time zone. */
function when(date: Date, timeZone: string) {
  const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone }).format(date)
  const time = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  })
    .format(date)
    .toLowerCase()
  return `${day}, ${time}`
}

/** An old version with today's settings, and without photos that were deleted since. */
export function restoredContent(old: EventContent, draft: EventContent, photos: Set<string>): EventContent {
  const content = applyPageSettings(structuredClone(old), pageSettingsOf(draft))
  const keep = (m: MediaRef | undefined) => (m && photos.has(m.id) ? m : undefined)
  const cover = keep(content.cover.photo)
  if (cover) content.cover.photo = cover
  else delete content.cover.photo
  if (content.story) {
    const story = keep(content.story.photo)
    if (story) content.story.photo = story
    else delete content.story.photo
  }
  content.album = { ...content.album, photos: content.album.photos.filter((m) => photos.has(m.id)) }
  return content
}

/**
 * Page history (build roadmap Part 8, board PageHistory): every publish, newest first, and going back to one.
 * Going back changes only the page: guests, replies and today's settings stay. Editors only.
 */
export function registerHistoryRoutes(
  app: Hono<AppEnv>,
  deps: {
    eventFor: (c: C, role: 'viewer' | 'editor' | 'owner') => Promise<{ db: DB; row: EventRow | null }>
    publish: (c: C, db: DB, row: EventRow, opts?: { summary?: string }) => Promise<Response>
  },
) {
  app.get('/v1/events/:id/versions', async (c) => {
    const { db, row } = await deps.eventFor(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const versions = await listPageVersions(db, row.event.id)
    return c.json({
      versions: versions.map((v, i) => ({
        id: v.id,
        summary: v.summary,
        createdAt: v.createdAt.toISOString(),
        current: i === 0 && row.event.status === 'live',
      })),
    })
  })

  app.get('/v1/events/:id/versions/:versionId', async (c) => {
    const { db, row } = await deps.eventFor(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const v = await getPageVersion(db, row.event.id, c.req.param('versionId'))
    if (!v) return apiError(c, 404, 'not_found', 'That version isn’t in this page’s history.')
    return c.json({
      version: { id: v.id, summary: v.summary, createdAt: v.createdAt.toISOString(), content: v.content },
    })
  })

  app.post('/v1/events/:id/versions/:versionId/restore', async (c) => {
    const { db, row } = await deps.eventFor(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const v = await getPageVersion(db, row.event.id, c.req.param('versionId'))
    if (!v) return apiError(c, 404, 'not_found', 'That version isn’t in this page’s history.')
    const draft = row.event.draftContent as EventContent
    await saveDraft(
      db,
      row.event.id,
      restoredContent(v.content, draft, await existingMediaIds(db, row.event.id)),
    )
    const fresh = await getEventForUser(db, row.event.id, c.get('user').id, 'editor')
    const res = await deps.publish(c, db, fresh!, {
      summary: `Went back to ${when(v.createdAt, draft.timeZone ?? 'Asia/Kolkata')}`,
    })
    // It couldn't go live (its design was withdrawn, a plan lock…): the draft goes back to what it was.
    if (!res.ok) await saveDraft(db, row.event.id, draft)
    return res
  })
}
