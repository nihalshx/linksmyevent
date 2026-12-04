import {
  ALBUM_BYTES,
  ALBUM_MAX_FILE,
  ALBUM_MAX_PHOTOS,
  albumCanPublish,
  albumSections,
  newId,
  photoAlbumOf,
  stripLocation,
  type EventContent,
} from '@linksmyevent/content'
import {
  addAlbumPhoto,
  albumCounts,
  albumUsage,
  albumUsageUpTo,
  createDb,
  deleteAlbumPhotos,
  getAlbumPhoto,
  getAlbumPhotos,
  getEventForUser,
  listAlbumPhotos,
  type DB,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import { ALBUM_FILES, albumAllowed, albumKey, setAlbumSwitches } from '../album/access'
import type { AppEnv } from '../app'
import type { Env } from '../env'
import { apiError } from '../errors'
import { tidyFacesAfterDelete } from './album-faces'

type C = Context<AppEnv>

const MAX_SMALL = 1024 * 1024
const MAX_LARGE = 8 * 1024 * 1024
const PAGE = 200
const GB = 1024 ** 3

/** Check what a file really is from its first bytes, not from what the browser says. */
function sniff(bytes: Uint8Array): 'image/webp' | 'image/jpeg' | null {
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b))
  if (bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  return null
}

const notPro = (c: C) => apiError(c, 403, 'plan', 'The photo album is part of Pro.')
const full = (c: C) =>
  apiError(
    c,
    403,
    'limit_reached',
    `Your album is full: it holds ${ALBUM_BYTES / GB} GB. Remove some photos to add more.`,
  )
const tooMany = (c: C) =>
  apiError(
    c,
    403,
    'limit_reached',
    `An album holds up to ${ALBUM_MAX_PHOTOS.toLocaleString('en-IN')} photos. Remove some to add more.`,
  )

/** The page, for a member of its account with at least this role, and whether its album is open. */
async function albumFor(c: C, role: 'viewer' | 'editor') {
  const db = createDb(c.env.DB)
  const row = await getEventForUser(db, c.req.param('id') ?? '', c.get('user').id, role)
  if (!row) return { db, row: null, allowed: false }
  return { db, row, allowed: await albumAllowed(db, row.event.workspaceId) }
}

/** The album's sections with how many photos each holds and its first photo. */
export async function sectionCounts(db: DB, eventId: string, content: EventContent) {
  const counts = await albumCounts(db, eventId)
  const sections = albumSections(content)
  const known = new Set(sections.map((s) => s.id).filter((id): id is string => id !== null))
  return sections.map((s) => {
    const rows = counts.filter((r) =>
      s.id === null ? r.functionId === null || !known.has(r.functionId) : r.functionId === s.id,
    )
    return {
      id: s.id,
      name: s.name,
      photos: rows.reduce((n, r) => n + Number(r.photos), 0),
      cover: rows[0]?.first ?? null,
    }
  })
}

/** Remove album photos: their files, then their rows. An empty album cannot stay published. */
export async function removeAlbumPhotos(
  env: Env,
  db: DB,
  event: Parameters<typeof setAlbumSwitches>[2] & { workspaceId: string },
  ids: string[],
) {
  const rows = await getAlbumPhotos(db, event.id, ids)
  if (!rows.length) return 0
  await env.MEDIA.delete(rows.flatMap((r) => ALBUM_FILES.map((f) => `${r.r2Key}/${f}`)))
  await deleteAlbumPhotos(
    db,
    event.id,
    rows.map((r) => r.id),
  )
  await tidyFacesAfterDelete(env, db, event.id)
  const album = photoAlbumOf(event.draftContent)
  const left = (await albumUsage(db, event.id)).photos
  const coverGone = album.cover !== undefined && rows.some((r) => r.id === album.cover)
  if ((album.on && left === 0) || coverGone)
    await setAlbumSwitches(env, db, event, ({ cover, ...now }) => ({
      ...now,
      on: now.on && left > 0,
      ...(cover && !rows.some((r) => r.id === cover) ? { cover } : {}),
    }))
  return rows.length
}

/**
 * The Pro photo album (build roadmap Part 8d, board AlbumBuilder): photos by function, up to 10 GB a page. The
 * browser makes the two small copies; the full photo is kept for downloads, without its location. Only the
 * couple and their editors upload; our team's builders never open it.
 */
export function registerAlbumRoutes(app: Hono<AppEnv>) {
  app.get('/v1/events/:id/album', async (c) => {
    const { db, row, allowed } = await albumFor(c, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const content = row.event.draftContent
    const usage = allowed ? await albumUsage(db, row.event.id) : { bytes: 0, photos: 0 }
    return c.json({
      allowed,
      bytes: usage.bytes,
      photos: usage.photos,
      limit: ALBUM_BYTES,
      maxPhotos: ALBUM_MAX_PHOTOS,
      canPublish: albumCanPublish(content),
      sections: allowed
        ? await sectionCounts(db, row.event.id, content)
        : albumSections(content).map((s) => ({ ...s, photos: 0, cover: null })),
    })
  })

  app.get('/v1/events/:id/album/photos', async (c) => {
    const { db, row, allowed } = await albumFor(c, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!allowed) return notPro(c)
    const section = c.req.query('section') ?? 'none'
    const functionIds = row.event.draftContent.functions.map((f) => f.id)
    const rest = section === 'none'
    if (!rest && !functionIds.includes(section))
      return apiError(c, 404, 'not_found', 'We could not find that part of the album.')
    const after = c.req.query('after')
    const rows = await listAlbumPhotos(db, row.event.id, {
      functionIds: rest ? functionIds : [section],
      rest,
      after: after && /^aph_[A-Za-z0-9_-]+$/.test(after) ? after : undefined,
      limit: PAGE + 1,
    })
    const photos = rows.slice(0, PAGE)
    return c.json({ photos, next: rows.length > PAGE ? photos.at(-1)!.id : null })
  })

  app.post('/v1/events/:id/album/photos', async (c) => {
    const { db, row, allowed } = await albumFor(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!allowed) return notPro(c)
    const event = row.event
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
    )
      return apiError(c, 400, 'invalid', 'This photo’s size looks wrong. Please try another.')
    const fn = form.get('fn')
    if (fn !== null && (typeof fn !== 'string' || !event.draftContent.functions.some((f) => f.id === fn)))
      return apiError(c, 400, 'invalid', 'That function is not on your page any more. Please choose again.')

    const parts: { name: (typeof ALBUM_FILES)[number]; bytes: Uint8Array; mime: string }[] = []
    for (const [field, name, max] of [
      ['full', 'full', ALBUM_MAX_FILE],
      ['w600', '600.webp', MAX_SMALL],
      ['w1600', '1600.webp', MAX_LARGE],
    ] as const) {
      const file = form.get(field)
      if (!(file instanceof File))
        return apiError(c, 400, 'invalid', 'The photo did not arrive. Please try again.')
      if (file.size > max)
        return apiError(
          c,
          413,
          'too_large',
          `This photo is too large. A photo can be up to ${ALBUM_MAX_FILE / 1024 / 1024} MB.`,
        )
      const bytes = new Uint8Array(await file.arrayBuffer())
      const mime = sniff(bytes)
      if (!mime)
        return apiError(
          c,
          415,
          'not_a_photo',
          'That file is not a photo we can use. Please choose a JPEG or WebP photo.',
        )
      // Guests may download the full photo: it is stored without where it was taken.
      parts.push({ name, bytes: field === 'full' ? stripLocation(bytes) : bytes, mime })
    }
    const total = parts.reduce((n, p) => n + p.bytes.length, 0)
    const before = await albumUsage(db, event.id)
    if (before.photos >= ALBUM_MAX_PHOTOS) return tooMany(c)
    if (before.bytes + total > ALBUM_BYTES) return full(c)

    // Take the room first, then store the files. Photos arriving at once each count the ones the database
    // wrote before them, so the album never ends above its limit.
    const id = newId('aph')
    const base = albumKey(event.workspaceId, event.id, id)
    await addAlbumPhoto(db, {
      id,
      eventId: event.id,
      functionId: fn,
      r2Key: base,
      width,
      height,
      bytes: total,
      fullBytes: parts[0]!.bytes.length,
      fullMime: parts[0]!.mime,
      uploadedBy: c.get('user').id,
    })
    const upToMe = await albumUsageUpTo(db, event.id, id)
    if (upToMe.bytes > ALBUM_BYTES || upToMe.photos > ALBUM_MAX_PHOTOS) {
      await deleteAlbumPhotos(db, event.id, [id])
      return upToMe.photos > ALBUM_MAX_PHOTOS ? tooMany(c) : full(c)
    }
    try {
      await Promise.all(
        parts.map((p) =>
          c.env.MEDIA.put(`${base}/${p.name}`, p.bytes, { httpMetadata: { contentType: p.mime } }),
        ),
      )
    } catch (err) {
      await c.env.MEDIA.delete(ALBUM_FILES.map((f) => `${base}/${f}`)).catch(() => {})
      await deleteAlbumPhotos(db, event.id, [id])
      throw err
    }
    return c.json({ photo: { id, w: width, h: height, fn } }, 201)
  })

  app.get('/v1/events/:id/album/photos/:photoId/:file', async (c) => {
    const { db, row, allowed } = await albumFor(c, 'viewer')
    const file = c.req.param('file')
    if (!row || !(ALBUM_FILES as readonly string[]).includes(file))
      return apiError(c, 404, 'not_found', 'We could not find that photo.')
    if (!allowed) return notPro(c)
    const photo = await getAlbumPhoto(db, row.event.id, c.req.param('photoId'))
    const object = photo ? await c.env.MEDIA.get(`${photo.r2Key}/${file}`) : null
    if (!object) return apiError(c, 404, 'not_found', 'We could not find that photo.')
    return new Response(object.body, {
      headers: {
        'Content-Type': object.httpMetadata?.contentType ?? 'image/webp',
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  })

  // Several at once (the section screen's "Select"). A POST, so the ids travel in the body.
  app.post('/v1/events/:id/album/photos/delete', async (c) => {
    const { db, row, allowed } = await albumFor(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!allowed) return notPro(c)
    const parsed = z
      .object({
        ids: z
          .array(z.string().regex(/^aph_[A-Za-z0-9_-]+$/))
          .min(1)
          .max(50),
      })
      .safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Please choose up to 50 photos at a time.')
    const removed = await removeAlbumPhotos(c.env, db, row.event, parsed.data.ids)
    return c.json({ ok: true, removed })
  })
}
