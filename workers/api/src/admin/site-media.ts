import { newId, resolveSiteSettings, type Offer } from '@linksmyevent/content'
import {
  addSiteMedia,
  createDb,
  deleteSiteMedia,
  getSiteDraft,
  getSiteMedia,
  getSitePublished,
  listOffers,
  listSiteMedia,
  pagesUsingSong,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import type { Env } from '../env'
import { SONG_MAX, isMp3 } from '../routes/music'
import type { Audit, Guard } from './website'

/**
 * The website's own photos, videos and stickers (build roadmap Part 2; board AdminMedia). Staff only: couples
 * still never upload video. Photos arrive as 400/800/1600 px WebP made in the browser, like couples' photos;
 * stickers as one small WebP; videos as an already-compressed MP4 of up to 60 seconds; (Part 8) library songs
 * as an MP3 of up to 10 MB, with a name and no size.
 */
const PHOTO_SIZES = [400, 800, 1600] as const
const STICKER_MAX = 300 * 1024
const VIDEO_MAX = 20 * 1024 * 1024
const VIDEO_SECONDS = 60
const PHOTO_MAX = 4 * 1024 * 1024

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.slice(from, to))
const isWebp = (b: Uint8Array) => b.length > 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP'
const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
const isMp4 = (b: Uint8Array) => b.length > 8 && ascii(b, 4, 8) === 'ftyp'

const FILES: Record<string, { type: string }> = {
  '400.webp': { type: 'image/webp' },
  '800.webp': { type: 'image/webp' },
  '1600.webp': { type: 'image/webp' },
  'sticker.webp': { type: 'image/webp' },
  'video.mp4': { type: 'video/mp4' },
  'song.mp3': { type: 'audio/mpeg' },
}

const intField = (v: File | string | null) => {
  const n = Number(typeof v === 'string' ? v : NaN)
  return Number.isInteger(n) && n > 0 ? n : null
}

async function bytesOf(v: File | string | null) {
  return v && typeof v !== 'string' ? new Uint8Array(await v.arrayBuffer()) : null
}

/** Where a media item shows: home sections (draft or published) and offers. */
async function usedIn(env: Env, id: string): Promise<string[]> {
  const db = createDb(env.DB)
  const places = new Set<string>()
  for (const v of [await getSiteDraft(db), await getSitePublished(db)]) {
    if (!v) continue
    const s = resolveSiteSettings(v.data)
    for (const sec of s.home.sections) {
      if (sec.photos.includes(id) || sec.video === id || sec.stickers.includes(id)) places.add(sec.id)
    }
    if (s.couples.some((c) => c.mediaId === id)) places.add('couples')
  }
  for (const o of (await listOffers(db)) as Offer[]) if (o.popupMediaId === id) places.add(`Offer: ${o.name}`)
  // A library song couples chose for their page (Part 8).
  const pages = await pagesUsingSong(db, id)
  if (pages) places.add(pages === 1 ? '1 couple’s page' : `${pages} couples’ pages`)
  return [...places]
}

export function registerSiteMediaRoutes(app: Hono<AppEnv>, { guard, audit }: { guard: Guard; audit: Audit }) {
  const denied = guard('site.edit')

  app.post('/v1/admin/site-media', async (c) => {
    const no = denied(c)
    if (no) return no
    const form = await c.req.formData().catch(() => null)
    if (!form) return apiError(c, 400, 'bad_request', 'The file did not arrive. Please try again.')
    const kind = form.get('kind')
    const name = String(form.get('name') ?? '')
      .trim()
      .slice(0, 80)
    // A song has no picture size.
    const width = kind === 'song' ? 0 : intField(form.get('width'))
    const height = kind === 'song' ? 0 : intField(form.get('height'))
    if (!name) return apiError(c, 400, 'invalid', 'Give it a name.')
    if (width === null || height === null || width > 4000 || height > 4000)
      return apiError(c, 400, 'invalid', 'Give it a name, and check the picture’s size.')
    const id = newId('med')
    const base = `site/${id}`
    let puts: { key: string; bytes: Uint8Array; type: string }[] = []
    let seconds: number | null = null

    if (kind === 'photo') {
      for (const size of PHOTO_SIZES) {
        const b = await bytesOf(form.get(`w${size}`))
        if (!b || b.length > PHOTO_MAX)
          return apiError(c, 400, 'invalid', 'The photo did not arrive. Please try again.')
        const type = isWebp(b) ? 'image/webp' : isJpeg(b) ? 'image/jpeg' : null
        if (!type) return apiError(c, 400, 'invalid', 'Use a JPEG or WebP photo.')
        puts.push({ key: `${base}/${size}.webp`, bytes: b, type })
      }
    } else if (kind === 'sticker') {
      const b = await bytesOf(form.get('file'))
      if (!b || !isWebp(b))
        return apiError(c, 400, 'invalid', 'Use a WebP picture (admin turns PNG stickers into WebP for you).')
      if (b.length > STICKER_MAX) return apiError(c, 400, 'invalid', 'Stickers must be 300 KB or smaller.')
      puts = [{ key: `${base}/sticker.webp`, bytes: b, type: 'image/webp' }]
    } else if (kind === 'video') {
      const b = await bytesOf(form.get('file'))
      seconds = intField(form.get('seconds'))
      if (!b || !isMp4(b)) return apiError(c, 400, 'invalid', 'Use an MP4 video.')
      if (b.length > VIDEO_MAX)
        return apiError(c, 400, 'invalid', 'Videos must be 20 MB or smaller. Compress it first.')
      if (!seconds || seconds > VIDEO_SECONDS)
        return apiError(c, 400, 'invalid', 'Videos must be 60 seconds or shorter.')
      puts = [{ key: `${base}/video.mp4`, bytes: b, type: 'video/mp4' }]
    } else if (kind === 'song') {
      const file = form.get('file')
      if (file instanceof File && file.size > SONG_MAX)
        return apiError(c, 400, 'invalid', 'Songs must be 10 MB or smaller.')
      const b = await bytesOf(file)
      if (!b || !isMp3(b)) return apiError(c, 400, 'invalid', 'Use an MP3 song.')
      puts = [{ key: `${base}/song.mp3`, bytes: b, type: 'audio/mpeg' }]
    } else {
      return apiError(c, 400, 'invalid', 'Choose a photo, a video, a sticker or a song.')
    }

    await Promise.all(
      puts.map((p) => c.env.MEDIA.put(p.key, p.bytes, { httpMetadata: { contentType: p.type } })),
    )
    const bytes = puts.reduce((n, p) => n + p.bytes.length, 0)
    await addSiteMedia(createDb(c.env.DB), {
      id,
      kind,
      name,
      r2Key: base,
      bytes,
      width,
      height,
      seconds,
      createdBy: c.get('staff').id,
    })
    await audit(c, 'site_media.add', 'site_media', id, { kind, name, bytes })
    return c.json({ id })
  })

  app.get('/v1/admin/site-media', async (c) => {
    const no = denied(c)
    if (no) return no
    const rows = await listSiteMedia(createDb(c.env.DB))
    const media = await Promise.all(rows.map(async (m) => ({ ...m, usedIn: await usedIn(c.env, m.id) })))
    return c.json({ media })
  })

  app.delete('/v1/admin/site-media/:id', async (c) => {
    const no = denied(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const m = await getSiteMedia(db, c.req.param('id'))
    if (!m) return apiError(c, 404, 'not_found', 'No such file.')
    const places = await usedIn(c.env, m.id)
    if (places.length) {
      return c.json(
        {
          error: {
            code: 'in_use',
            message: `It’s still used in: ${places.join(', ')}. Take it out there first.`,
            usedIn: places,
          },
        },
        409,
      )
    }
    const listed = await c.env.MEDIA.list({ prefix: `${m.r2Key}/` })
    await Promise.all(listed.objects.map((o) => c.env.MEDIA.delete(o.key)))
    await deleteSiteMedia(db, m.id)
    await audit(c, 'site_media.delete', 'site_media', m.id, { name: m.name })
    return c.json({ ok: true })
  })
}

/** The website's media for everyone, cached for a year (each file's address never changes). */
export function registerPublicSiteMedia(app: Hono<AppEnv>) {
  app.get('/v1/public/site-media/:id/:file', async (c) => {
    const file = FILES[c.req.param('file')]
    const id = c.req.param('id')
    if (!file || !/^med_[A-Za-z0-9_-]{1,40}$/.test(id)) return apiError(c, 404, 'not_found', 'Not found.')
    const obj = await c.env.MEDIA.get(`site/${id}/${c.req.param('file')}`)
    if (!obj) return apiError(c, 404, 'not_found', 'Not found.')
    return new Response(obj.body, {
      headers: {
        'content-type': obj.httpMetadata?.contentType ?? file.type,
        'cache-control': 'public, max-age=31536000, immutable',
      },
    })
  })
}
