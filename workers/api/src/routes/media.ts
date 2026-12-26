import { newId, photoFiles, photosByUse, spotCount, type EventContent } from '@linksmyevent/content'
import {
  addMedia,
  createDb,
  deleteMedia,
  getEventForUser,
  getMedia,
  listEventMedia,
  mediaIdsInOrder,
  letGoOfMedia,
} from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { designOf } from '../designs'
import { eventForBuilder } from '../builds/access'
import { apiError } from '../errors'
import { verifyMedia } from '../signed'

const SIZES = [400, 800, 1600] as const
const MAX_FILE = 8 * 1024 * 1024
const MAX_TOTAL = 15 * 1024 * 1024 // docs/01-architecture.md: max 15 MB
/** No page holds more than this, whatever its content says (the roomiest design shows 26). */
export const PAGE_PHOTO_CAP = 40
/** Whole photos and the cuts made from them. */
const PAGE_FILE_CAP = 120
/** An upload that has not reached the page after this long never will: its file is cleared away. */
const UPLOAD_WAIT_MS = 10 * 60 * 1000

const filesOf = (content: EventContent | undefined) => (content ? photoFiles(content) : [])
const roomLine = (n: number) =>
  n === 0 ? 'shows no photos' : `has room for ${n === 1 ? '1 photo' : `${n} photos`}`

/** Check what a file really is from its first bytes, not from what the browser says. */
function sniff(bytes: Uint8Array): 'image/webp' | 'image/jpeg' | null {
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b))
  if (bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  return null
}

/**
 * Photos (phase 1 task 1.16). The phone resizes each photo to 400/800/1600 px WebP before upload
 * (re-encoding also drops EXIF location). Uploads go through the Worker into R2, so every file is
 * checked here; only the couple and their editors can upload.
 */
export function registerMediaRoutes(app: Hono<AppEnv>) {
  app.post('/v1/events/:id/media', async (c) => {
    const db = createDb(c.env.DB)
    const row =
      (await getEventForUser(db, c.req.param('id'), c.get('user').id, 'editor')) ??
      (await eventForBuilder(c, db, c.req.param('id')))
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const ws = row.event.workspaceId
    // Photos follow the design (Part 8d): a page holds as many as its design shows, on every plan. Photos a
    // design with less room is keeping stay, and do not take a spot.
    const draft = row.event.draftContent
    const design = await designOf(c.env, db, draft.look.templateId)
    const live = await c.env.KV.get<PublishedSnapshot>(kvKeys.published(row.event.id), 'json')
    const onPage = new Set(filesOf(draft))
    const inUse = new Set([...onPage, ...filesOf(live?.content)])
    const stored = await listEventMedia(db, row.event.id)
    const cutoff = Date.now() - UPLOAD_WAIT_MS
    const lost = stored.filter((m) => !inUse.has(m.id) && m.createdAt.getTime() < cutoff)
    for (const m of lost) {
      await c.env.MEDIA.delete(SIZES.map((size) => `${m.r2Key}/${size}.webp`))
      await deleteMedia(db, row.event.id, m.id)
    }
    const kept = stored.filter((m) => !lost.includes(m))
    // A cut of a photo already on the page (the couple moved or zoomed it): it takes that photo's place, so
    // the design's room does not matter. Only the number of files is held down.
    const cropOf = c.req.query('cropOf')
    if (cropOf && !(onPage.has(cropOf) && stored.some((m) => m.id === cropOf && !m.cropOf)))
      return apiError(c, 404, 'not_found', 'We could not find that photo.')
    if (cropOf && kept.length >= PAGE_FILE_CAP)
      return apiError(c, 403, 'limit_reached', 'Too many changes to photos at once. Try again in 10 minutes.')
    const held = kept.filter((m) => !m.cropOf).length
    // Uploaded a moment ago and not yet placed: each is on its way to a spot.
    const onTheWay = kept.filter((m) => !inUse.has(m.id) && !m.cropOf).length
    const room = spotCount(design.photoSpots)
    // "Change photo": the new one takes the place of one on the page, so the design's room does not matter.
    const swapping = onPage.has(c.req.query('insteadOf') ?? '')
    if (!cropOf && !swapping && photosByUse(draft, design.photoSpots).shown.length + onTheWay >= room)
      return apiError(
        c,
        403,
        'limit_reached',
        room === 0
          ? `Your design, ${design.name}, shows no photos. Pick a design with photos to add one.`
          : `Your design, ${design.name}, ${roomLine(room)}. Remove one to add another.`,
      )
    if (!cropOf && held >= PAGE_PHOTO_CAP)
      return apiError(
        c,
        403,
        'limit_reached',
        `This page already holds ${PAGE_PHOTO_CAP} photos. Remove some to add more.`,
      )
    let form: FormData
    try {
      form = await c.req.formData()
    } catch {
      return apiError(c, 400, 'bad_request', 'The photo did not arrive. Please try again.')
    }
    const width = Number(form.get('width'))
    const height = Number(form.get('height'))
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1 ||
      width > 4000 ||
      height > 4000
    ) {
      return apiError(c, 400, 'invalid', 'This photo’s size looks wrong. Please try another.')
    }
    const files: { size: number; bytes: Uint8Array; mime: string }[] = []
    let total = 0
    for (const size of SIZES) {
      const file = form.get(`w${size}`)
      if (!(file instanceof File))
        return apiError(c, 400, 'invalid', 'The photo did not arrive. Please try again.')
      if (file.size > MAX_FILE)
        return apiError(c, 413, 'too_large', 'This photo is too large. Please try a smaller one.')
      const bytes = new Uint8Array(await file.arrayBuffer())
      const mime = sniff(bytes)
      if (!mime)
        return apiError(
          c,
          415,
          'not_a_photo',
          'That file is not a photo we can use. Please choose a JPEG or WebP photo.',
        )
      total += bytes.length
      files.push({ size, bytes, mime })
    }
    if (total > MAX_TOTAL)
      return apiError(c, 413, 'too_large', 'This photo is too large. Please try a smaller one.')

    const mediaId = newId('med')
    const base = `media/${ws}/${row.event.id}/${mediaId}`
    // Take the spot first, then store the files. Several photos arriving at once each see the ones that took
    // a spot before them (in the order the database wrote them), so only as many as there is room for stay.
    await addMedia(db, {
      workspaceId: ws,
      eventId: row.event.id,
      r2Key: base,
      width,
      height,
      bytes: total,
      mime: files[0]!.mime,
      uploadedBy: c.get('user').id,
      ...(cropOf ? { cropOf } : {}),
    })
    const order = (await mediaIdsInOrder(db, row.event.id)).filter((id) => !lost.some((m) => m.id === id))
    const mine = order.indexOf(mediaId)
    const waitingBeforeMe = order.slice(0, mine).filter((id) => !inUse.has(id)).length
    if (
      !cropOf &&
      ((!swapping && photosByUse(draft, design.photoSpots).shown.length + waitingBeforeMe >= room) ||
        mine >= PAGE_PHOTO_CAP)
    ) {
      await deleteMedia(db, row.event.id, mediaId)
      return apiError(
        c,
        403,
        'limit_reached',
        mine >= PAGE_PHOTO_CAP
          ? `This page already holds ${PAGE_PHOTO_CAP} photos. Remove some to add more.`
          : `Your design, ${design.name}, ${roomLine(room)}. Remove one to add another.`,
      )
    }
    try {
      await Promise.all(
        files.map((f) =>
          c.env.MEDIA.put(`${base}/${f.size}.webp`, f.bytes, { httpMetadata: { contentType: f.mime } }),
        ),
      )
    } catch (err) {
      await deleteMedia(db, row.event.id, mediaId)
      throw err
    }
    return c.json({ media: { id: mediaId, w: width, h: height } }, 201)
  })

  app.get('/v1/events/:id/media/:mediaId/:file', async (c) => {
    const db = createDb(c.env.DB)
    const row =
      (await getEventForUser(db, c.req.param('id'), c.get('user').id, 'viewer')) ??
      (await eventForBuilder(c, db, c.req.param('id')))
    const size = c.req.param('file').match(/^(400|800|1600)\.webp$/)?.[1]
    if (!row || !size) return apiError(c, 404, 'not_found', 'We could not find that photo.')
    const media = await getMedia(db, row.event.id, c.req.param('mediaId'))
    const object = media ? await c.env.MEDIA.get(`${media.r2Key}/${size}.webp`) : null
    if (!object) return apiError(c, 404, 'not_found', 'We could not find that photo.')
    return new Response(object.body, {
      headers: {
        'Content-Type': object.httpMetadata?.contentType ?? 'image/webp',
        'Cache-Control': 'private, max-age=3600',
      },
    })
  })

  // Signed, expiring links for the editor preview (no cookie there).
  app.get('/v1/public/media/:eventId/:mediaId/:file', async (c) => {
    const { eventId, mediaId, file } = c.req.param()
    const size = file.match(/^(400|800|1600)\.webp$/)?.[1]
    const exp = Number(c.req.query('exp'))
    const ok =
      size && (await verifyMedia(c.env.BETTER_AUTH_SECRET, eventId, mediaId, exp, c.req.query('sig') ?? ''))
    if (!ok) return apiError(c, 404, 'not_found', 'We could not find that photo.')
    const media = await getMedia(createDb(c.env.DB), eventId, mediaId)
    const object = media ? await c.env.MEDIA.get(`${media.r2Key}/${size}.webp`) : null
    if (!object) return apiError(c, 404, 'not_found', 'We could not find that photo.')
    return new Response(object.body, {
      headers: {
        'Content-Type': object.httpMetadata?.contentType ?? 'image/webp',
        'Cache-Control': 'private, max-age=3600',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    })
  })

  app.delete('/v1/events/:id/media/:mediaId', async (c) => {
    const db = createDb(c.env.DB)
    const row =
      (await getEventForUser(db, c.req.param('id'), c.get('user').id, 'editor')) ??
      (await eventForBuilder(c, db, c.req.param('id')))
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const media = await getMedia(db, row.event.id, c.req.param('mediaId'))
    if (!media) return apiError(c, 404, 'not_found', 'We could not find that photo.')
    // Guests still see it until the change is published: keep the files. They are cleared away later, once
    // neither the draft nor the live page uses the photo (the "lost" sweep at the next upload).
    const live = await c.env.KV.get<PublishedSnapshot>(kvKeys.published(row.event.id), 'json')
    if (filesOf(live?.content).includes(media.id)) {
      // It had its place, so it is not a new photo on its way to one: it must not hold a place at the next upload.
      await letGoOfMedia(db, media.id, new Date(Date.now() - UPLOAD_WAIT_MS - 1000))
      return c.json({ ok: true, kept: true })
    }
    await c.env.MEDIA.delete(SIZES.map((s) => `${media.r2Key}/${s}.webp`))
    await deleteMedia(db, row.event.id, media.id)
    return c.json({ ok: true })
  })
}
