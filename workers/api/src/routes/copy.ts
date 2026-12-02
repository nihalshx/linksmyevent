import { CopyPageSchema, copyContent, newId, type EventContent, type MediaRef } from '@linksmyevent/content'
import {
  addMedia,
  copyGuests,
  countWorkspaceMedia,
  createDb,
  createEvent,
  getEventForUser,
  isFlagOn,
  mediaForEvent,
  saveDraft,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { eventView, firstFreeSlug, plusOpenFor, startingLook } from './events'
import { FREE_PHOTOS } from './media'

const WIDTHS = [400, 800, 1600] as const

/**
 * Copy a page (build roadmap Part 8, board CopyPage): the owner starts the next celebration from this one. The
 * words and functions always come; the design, the guest list and the photos when asked; replies never.
 */
export function registerCopyRoutes(app: Hono<AppEnv>) {
  app.post('/v1/events/:id/copy', async (c) => {
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const row = await getEventForUser(db, c.req.param('id'), user.id, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (row.role !== 'owner') return apiError(c, 403, 'forbidden', 'Only the page’s owner can copy it.')
    // A page our team took down cannot come back under a new link.
    if (row.event.status === 'taken_down')
      return apiError(c, 403, 'taken_down', 'This page was taken down by our team, so it can’t be copied.')
    const parsed = CopyPageSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Please check the form.')
    const { occasion, design, guests, photos } = parsed.data
    const from = row.event
    const ws = from.workspaceId
    const source = from.draftContent as EventContent

    // Only photos the page shows: the cover, the story photo and the album. The limit is checked first, so a
    // refused copy leaves nothing behind.
    const refs = [source.cover.photo, source.story?.photo, ...source.album.photos].filter(
      (m): m is MediaRef => m !== undefined,
    )
    const rows = photos ? await mediaForEvent(db, from.id, [...new Set(refs.map((m) => m.id))]) : []
    if (
      rows.length &&
      !(await isFlagOn(db, 'beta_unlimited')) &&
      (await countWorkspaceMedia(db, ws)) + rows.length > FREE_PHOTOS
    )
      return apiError(
        c,
        403,
        'limit_reached',
        `The free plan holds ${FREE_PHOTOS} photos. Copy without photos.`,
      )

    const content = copyContent(source, { occasion, keepDesign: design, photos: false })
    if (!design)
      content.look = { ...content.look, ...(await startingLook(db, occasion, await plusOpenFor(db, ws))) }
    const slug = await firstFreeSlug(
      db,
      content.people.primary,
      content.people.secondary,
      Number(content.mainDate.slice(0, 4)),
    )
    const event = await createEvent(db, { workspaceId: ws, slug, content })

    if (photos) {
      const ids = new Map<string, string>()
      for (const m of rows) {
        const files = await Promise.all(WIDTHS.map((w) => c.env.MEDIA.get(`${m.r2Key}/${w}.webp`)))
        if (files.some((f) => !f)) continue // a file is gone: leave this photo out
        const id = newId('med')
        const base = `media/${ws}/${event.id}/${id}`
        for (const [i, f] of files.entries())
          await c.env.MEDIA.put(`${base}/${WIDTHS[i]}.webp`, await f!.arrayBuffer(), {
            httpMetadata: { contentType: f!.httpMetadata?.contentType ?? m.mime },
          })
        await addMedia(db, {
          workspaceId: ws,
          eventId: event.id,
          r2Key: base,
          width: m.width,
          height: m.height,
          bytes: m.bytes,
          mime: m.mime,
          uploadedBy: user.id,
        })
        ids.set(m.id, id)
      }
      const moved = (ref: MediaRef | undefined) =>
        ref && ids.has(ref.id) ? { ...ref, id: ids.get(ref.id)! } : undefined
      const withPhotos = structuredClone(content)
      const cover = moved(source.cover.photo)
      if (cover) withPhotos.cover.photo = cover
      const story = moved(source.story?.photo)
      if (story && withPhotos.story) withPhotos.story.photo = story
      withPhotos.album.photos = source.album.photos.map(moved).filter((m): m is MediaRef => m !== undefined)
      await saveDraft(db, event.id, withPhotos)
    }
    if (guests) await copyGuests(db, from.id, event.id)

    const fresh = await getEventForUser(db, event.id, user.id)
    return c.json({ event: await eventView(c.env, db, fresh!) }, 201)
  })
}
