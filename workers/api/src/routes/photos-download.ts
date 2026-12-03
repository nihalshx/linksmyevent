import {
  allAlbumPhotos,
  exportFiles,
  countRecentExports,
  createDb,
  createExport,
  getEventForUser,
  latestExport,
  photosOfEvent,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { albumAllowed } from '../album/access'
import { albumZipParts, zipSections } from '../album/zips'
import { DAY, exportView, PER_DAY, STALE, staleAfter } from './data'

/**
 * "Download all photos" (build roadmap Part 8, board DownloadAll): one ZIP of a page's photos in full size,
 * made by Part 7's queue job and emailed as a link to Photos. For the couple and editors; one at a time per
 * page, three a day.
 */
export function registerPhotosDownloadRoutes(app: Hono<AppEnv>) {
  app.get('/v1/events/:id/photos-download', async (c) => {
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const row = await getEventForUser(db, c.req.param('id'), user.id, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const [latest, photos] = await Promise.all([
      latestExport(db, user.id, 'photos', row.event.id),
      photosOfEvent(db, row.event.id),
    ])
    let view = latest ? { ...exportView(latest, new Date()), size: null as number | null } : null
    if (view?.status === 'ready' && latest?.r2Key) {
      const head = await c.env.MEDIA.head(latest.r2Key)
      view = head ? { ...view, size: head.size } : { ...view, status: 'expired' }
    }
    return c.json({ export: view, photos: photos.length, email: user.email })
  })

  app.post('/v1/events/:id/photos-download', async (c) => {
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const row = await getEventForUser(db, c.req.param('id'), user.id, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const now = new Date()
    const latest = await latestExport(db, user.id, 'photos', row.event.id)
    if (latest && exportView(latest, now).status === 'preparing')
      return c.json({ export: exportView(latest, now), email: user.email }, 202)
    if (!(await photosOfEvent(db, row.event.id)).length)
      return apiError(c, 400, 'no_photos', 'There are no photos on this page yet.')
    const count = await countRecentExports(
      db,
      user.id,
      new Date(now.getTime() - DAY),
      new Date(now.getTime() - STALE),
      'photos',
    )
    if (count >= PER_DAY)
      return apiError(
        c,
        429,
        'too_many',
        'You can prepare 3 photo downloads a day. Please try again tomorrow.',
      )
    if (!c.env.EXPORTS) return apiError(c, 503, 'unavailable', 'Downloads aren’t switched on here yet.')
    const created = await createExport(db, user.id, { kind: 'photos', eventId: row.event.id })
    await c.env.EXPORTS.send({ exportId: created.id })
    return c.json({ export: exportView(created, now), email: user.email }, 202)
  })

  // "Download the whole album" (Part 8d): the same queue, several ZIP files. Pro, the couple and editors.
  app.get('/v1/events/:id/album/download', async (c) => {
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const row = await getEventForUser(db, c.req.param('id'), user.id, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!(await albumAllowed(db, row.event.workspaceId)))
      return apiError(c, 403, 'plan', 'The photo album is part of Pro.')
    const [latest, photos] = await Promise.all([
      latestExport(db, user.id, 'album', row.event.id),
      allAlbumPhotos(db, row.event.id),
    ])
    const bytes = photos.reduce((n, p) => n + p.bytes, 0)
    if (!latest) return c.json({ export: null, photos: photos.length, bytes, email: user.email })
    const view = exportView(latest, new Date())
    let parts: { part: number; size: number; photos: number | null }[] = []
    let status = view.status
    if (status === 'ready' && latest.r2Key) {
      const heads = await Promise.all(
        exportFiles({ ...latest, r2Key: latest.r2Key }).map((key) => c.env.MEDIA.head(key)),
      )
      // How many photos each file holds, while the album is still as it was when the files were made.
      const plan = albumZipParts(zipSections(row.event.draftContent, photos))
      if (heads.every((h) => h !== null))
        parts = heads.map((h, i) => ({
          part: i + 1,
          size: h!.size,
          photos: plan.length === heads.length ? plan[i]!.length : null,
        }))
      else status = 'expired'
    }
    return c.json({ export: { ...view, status, parts }, photos: photos.length, bytes, email: user.email })
  })

  app.post('/v1/events/:id/album/download', async (c) => {
    const db = createDb(c.env.DB)
    const user = c.get('user')
    const row = await getEventForUser(db, c.req.param('id'), user.id, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!(await albumAllowed(db, row.event.workspaceId)))
      return apiError(c, 403, 'plan', 'The photo album is part of Pro.')
    const now = new Date()
    const latest = await latestExport(db, user.id, 'album', row.event.id)
    if (latest && exportView(latest, now).status === 'preparing')
      return c.json({ export: exportView(latest, now), email: user.email }, 202)
    if (!(await allAlbumPhotos(db, row.event.id)).length)
      return apiError(c, 400, 'no_photos', 'There are no photos in your album yet.')
    const count = await countRecentExports(
      db,
      user.id,
      new Date(now.getTime() - DAY),
      new Date(now.getTime() - staleAfter('album')),
      'album',
    )
    if (count >= PER_DAY)
      return apiError(
        c,
        429,
        'too_many',
        'You can prepare 3 album downloads a day. Please try again tomorrow.',
      )
    if (!c.env.EXPORTS) return apiError(c, 503, 'unavailable', 'Downloads aren’t switched on here yet.')
    const created = await createExport(db, user.id, { kind: 'album', eventId: row.event.id })
    await c.env.EXPORTS.send({ exportId: created.id })
    return c.json({ export: exportView(created, now), email: user.email }, 202)
  })
}
