import { albumSections, FACE_MIN_PHOTOS, photoAlbumOf } from '@linksmyevent/content'
import { allAlbumPhotos, createDb, faceList, facePhotoLinks } from '@linksmyevent/db'
import { kvKeys, type AlbumData, type PublishedSnapshot } from '@linksmyevent/renderer'
import type { Context, Hono } from 'hono'
import { albumAllowed } from '../album/access'
import { fileSlug, guestZips, zipSections } from '../album/zips'
import { ZipWriter } from '../data/zip'
import type { AppEnv } from '../app'
import { apiError } from '../errors'

type C = Context<AppEnv>

/**
 * True only for a request that came through the page server's service binding: it calls this API as
 * `api.internal`, a host name no request from the internet can carry (those arrive on this API's own
 * address). The page server has already checked the page password, so nothing else may reach these routes.
 */
export const fromPageServer = (c: C) => new URL(c.req.url).hostname === 'api.internal'

/** The live page whose album is published and still allowed (Pro), or null. */
async function publishedAlbum(c: C, eventId: string) {
  if (!/^evt_[A-Za-z0-9_-]+$/.test(eventId)) return null
  const snap = await c.env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
  if (!snap || snap.status === 'taken_down' || !photoAlbumOf(snap.content).on) return null
  const db = createDb(c.env.DB)
  return (await albumAllowed(db, snap.workspaceId)) ? { snap, db } : null
}

/** The people guests may pick: not hidden, and in at least two photos. Ids, counts and photos; never numbers. */
async function guestFaces(db: ReturnType<typeof createDb>, eventId: string): Promise<AlbumData['faces']> {
  const [people, links] = await Promise.all([faceList(db, eventId), facePhotoLinks(db, eventId)])
  return people
    .filter((p) => !p.hidden && Number(p.photos) >= FACE_MIN_PHOTOS)
    .map((p) => ({
      id: p.id,
      n: Number(p.photos),
      photos: links.filter((l) => l.faceId === p.id).map((l) => l.photoId),
    }))
}

/** The album as guests see it: photos by section, in upload order. */
export async function albumData(c: C, eventId: string): Promise<AlbumData | null> {
  const found = await publishedAlbum(c, eventId)
  if (!found) return null
  const { snap, db } = found
  const rows = await allAlbumPhotos(db, eventId)
  const sections = albumSections(snap.content).map((s) => ({
    ...s,
    photos: [] as AlbumData['sections'][0]['photos'],
  }))
  const byId = new Map(sections.map((s) => [s.id, s]))
  const rest = sections.at(-1)!
  for (const r of rows) (byId.get(r.fn) ?? rest).photos.push({ id: r.id, w: r.w, h: r.h })
  const chosen = photoAlbumOf(snap.content).cover
  const cover = rows.find((r) => r.id === chosen) ?? rows[0]
  return {
    cover: cover ? { id: cover.id, w: cover.w, h: cover.h } : null,
    total: rows.length,
    sections,
    faces: photoAlbumOf(snap.content).faces ? await guestFaces(db, eventId) : [],
    // "Download all photos": offered only while the couple lets guests download.
    ...(snap.content.album.allowDownload
      ? { zips: guestZips(zipSections(snap.content, rows)).map(({ entries: _files, ...z }) => z) }
      : {}),
  }
}

/** One function's photos in full size, as a ZIP written while it is sent. */
async function guestZip(c: C, eventId: string) {
  const found = await publishedAlbum(c, eventId)
  if (!found || !found.snap.content.album.allowDownload) return null
  const { snap, db } = found
  const part = Number(c.req.query('part') ?? 1)
  const zip = guestZips(zipSections(snap.content, await allAlbumPhotos(db, eventId))).find(
    (z) => z.section === c.req.query('section') && z.part === part,
  )
  if (!zip) return null
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const out = writable.getWriter()
  const work = (async () => {
    try {
      const writer = new ZipWriter((chunk) => out.write(chunk))
      for (const entry of zip.entries) {
        const photo = await c.env.MEDIA.get(`${entry.r2Key}/full`)
        if (photo) await writer.add(entry.path, photo.body)
      }
      await writer.finish()
      await out.close()
    } catch (error) {
      await out.abort(error).catch(() => {})
    }
  })()
  try {
    c.executionCtx.waitUntil(work)
  } catch {
    // no execution context (tests): the response's reader keeps the work going
  }
  const name = `${snap.slug}-${fileSlug(zip.name)}${zip.of > 1 ? `-${zip.part}-of-${zip.of}` : ''}.zip`
  return new Response(readable, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'private, no-store',
    },
  })
}

/**
 * What the page server asks about a published album (it has no database of its own). Registered before the
 * sign-in check: these answer the page server only.
 */
export function registerInternalAlbum(app: Hono<AppEnv>) {
  app.get('/v1/internal/album/:eventId', async (c) => {
    const data = fromPageServer(c) ? await albumData(c, c.req.param('eventId')) : null
    if (!data) return apiError(c, 404, 'not_found', 'Not found.')
    return c.json(data)
  })

  app.get('/v1/internal/album/:eventId/zip', async (c) => {
    const zip = fromPageServer(c) ? await guestZip(c, c.req.param('eventId')) : null
    return zip ?? apiError(c, 404, 'not_found', 'Not found.')
  })
}
