import { albumSections, photoAlbumOf } from '@linksmyevent/content'
import { allAlbumPhotos, createDb } from '@linksmyevent/db'
import { kvKeys, type AlbumData, type PublishedSnapshot } from '@linksmyevent/renderer'
import type { Context, Hono } from 'hono'
import { albumAllowed } from '../album/access'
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
    faces: [],
  }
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
}
