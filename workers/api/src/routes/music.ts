import { applyPageSettings, musicOf, newId, type EventContent, type Song } from '@linksmyevent/content'
import {
  createDb,
  getEventForUser,
  listLibrarySongs,
  roleAtLeast,
  saveDraft,
  setEventStatus,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { liveSnapshotPatch } from './events'

/**
 * "Play our song" (build roadmap Part 8, board MusicPicker): the couple's own MP3, or one from our library.
 * Guests hear it only after they tap the button on the page.
 */
export const SONG_MAX = 10 * 1024 * 1024

/** An MP3 starts with an ID3 tag or with a frame sync (0xFF, then 0xE0 or more). Checked from the bytes. */
export function isMp3(b: Uint8Array): boolean {
  if (b.length < 4) return false
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true
  return b[0] === 0xff && (b[1]! & 0xe0) === 0xe0
}

/** "Our first dance.mp3" → "Our first dance" (at most 60 letters). */
function songTitle(fileName: string) {
  return (
    fileName
      .replace(/\.mp3$/i, '')
      .trim()
      .slice(0, 60)
      .trim() || 'Our song'
  )
}

export function registerMusicRoutes(app: Hono<AppEnv>) {
  // The couple's own song. It replaces the page's earlier own song (that file is deleted) and becomes the
  // page's song at once; whether the button shows stays as it was.
  app.post('/v1/events/:id/music', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!roleAtLeast(row.role, 'editor'))
      return apiError(c, 403, 'forbidden', 'Only the couple can choose the song.')
    const form = await c.req.formData().catch(() => null)
    const file = form?.get('file')
    if (!(file instanceof File))
      return apiError(c, 400, 'bad_request', 'The song did not arrive. Please try again.')
    if (file.size > SONG_MAX) return apiError(c, 400, 'too_large', 'Songs must be 10 MB or smaller.')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!isMp3(bytes)) return apiError(c, 400, 'not_mp3', 'Use an MP3 song.')

    const e = row.event
    const folder = `media/${e.workspaceId}/${e.id}/song/`
    const song: Song = { kind: 'own', id: newId('sng'), title: songTitle(file.name) }
    await c.env.MEDIA.put(`${folder}${song.id}.mp3`, bytes, { httpMetadata: { contentType: 'audio/mpeg' } })
    const earlier = await c.env.MEDIA.list({ prefix: folder })
    await Promise.all(
      earlier.objects
        .filter((o) => o.key !== `${folder}${song.id}.mp3`)
        .map((o) => c.env.MEDIA.delete(o.key)),
    )

    const draft = e.draftContent as EventContent
    const settings = { music: { on: musicOf(draft).on, song } }
    const hadOtherChanges = e.status === 'live' && e.publishedAt !== null && e.updatedAt > e.publishedAt
    await saveDraft(db, e.id, applyPageSettings(draft, settings))
    const live = await liveSnapshotPatch(c.env, e.id, (snap) => ({
      ...snap,
      content: applyPageSettings(snap.content, { music: { on: musicOf(snap.content).on, song } }),
    }))
    if (live && !hadOtherChanges) await setEventStatus(db, e.id, 'live', new Date())
    return c.json({ song })
  })

  // Our library: songs admin added (site media of kind "song").
  app.get('/v1/music/library', async (c) => {
    const songs = await listLibrarySongs(createDb(c.env.DB))
    return c.json({ songs })
  })
}
