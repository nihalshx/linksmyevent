import { newId } from '@linksmyevent/content'
import {
  addMedia,
  countWorkspaceMedia,
  createDb,
  deleteMedia,
  getEventForUser,
  getMedia,
  isFlagOn,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { verifyMedia } from '../signed'

const SIZES = [400, 800, 1600] as const
const MAX_FILE = 8 * 1024 * 1024
const MAX_TOTAL = 15 * 1024 * 1024 // docs/01-architecture.md: max 15 MB
export const FREE_PHOTOS = 100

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
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const ws = row.event.workspaceId
    if (!(await isFlagOn(db, 'beta_unlimited')) && (await countWorkspaceMedia(db, ws)) >= FREE_PHOTOS) {
      return apiError(
        c,
        403,
        'limit_reached',
        `The free plan holds ${FREE_PHOTOS} photos. Delete some or upgrade.`,
      )
    }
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
    await Promise.all(
      files.map((f) =>
        c.env.MEDIA.put(`${base}/${f.size}.webp`, f.bytes, { httpMetadata: { contentType: f.mime } }),
      ),
    )
    await addMedia(db, {
      workspaceId: ws,
      eventId: row.event.id,
      r2Key: base,
      width,
      height,
      bytes: total,
      mime: files[0]!.mime,
      uploadedBy: c.get('user').id,
    })
    return c.json({ media: { id: mediaId, w: width, h: height } }, 201)
  })

  app.get('/v1/events/:id/media/:mediaId/:file', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'viewer')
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
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const media = await getMedia(db, row.event.id, c.req.param('mediaId'))
    if (!media) return apiError(c, 404, 'not_found', 'We could not find that photo.')
    await c.env.MEDIA.delete(SIZES.map((s) => `${media.r2Key}/${s}.webp`))
    await deleteMedia(db, row.event.id, media.id)
    return c.json({ ok: true })
  })
}
