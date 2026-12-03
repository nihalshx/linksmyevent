import { ALBUM_BYTES, photoAlbumOf, type EventContent } from '@linksmyevent/content'
import { schema } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** The Pro photo album's storage (plan 2026-12-03-pro-album-faces, Task 2; board AlbumBuilder). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let anu: Client
let other: Client

const webp = () => {
  const bytes = new Uint8Array(64)
  bytes.set(new TextEncoder().encode('RIFF'), 0)
  bytes.set(new TextEncoder().encode('WEBP'), 8)
  return bytes
}
const jpeg = (length = 64) => {
  const bytes = new Uint8Array(length)
  bytes.set([0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 2, 0xff, 0xd9])
  return bytes
}
/** A JPEG that says where it was taken (see packages/content/test/photo-album.test.ts for the layout). */
function gpsJpeg() {
  const tiff = [
    ...[0x49, 0x49, 0x2a, 0, 8, 0, 0, 0],
    ...[1, 0, 0x25, 0x88, 4, 0, 1, 0, 0, 0, 26, 0, 0, 0, 0, 0, 0, 0], // IFD0: one entry, the GPS list at 26
    ...[1, 0, 1, 0, 2, 0, 2, 0, 0, 0, 0x4e, 0, 0, 0, 0, 0, 0, 0], // GPS: latitude ref "N"
  ]
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, body.length + 2, ...body, 0xff, 0xd9])
}
const form = (fn?: string, full: Uint8Array = jpeg()) => {
  const f = new FormData()
  f.set('width', '1600')
  f.set('height', '1200')
  if (fn) f.set('fn', fn)
  f.set('full', new File([full], 'IMG_1.jpg', { type: 'image/jpeg' }))
  for (const s of [600, 1600]) f.set(`w${s}`, new File([webp()], 'p.webp', { type: 'image/webp' }))
  return f
}
const UPLOAD_BYTES = 64 * 3
const upload = (id: string, fn?: string, who: Client = anu, full?: Uint8Array) =>
  who.form(`/v1/events/${id}/album/photos`, form(fn, full))

type Page = { id: string; content: EventContent }
let n = 0
async function page(mainDate = '2027-02-14') {
  const res = await anu.post('/v1/events', { occasion: 'wedding', primary: `Anu${++n}`, mainDate })
  const event = (await json(res)).event as Page
  // Two functions, so there are two sections.
  const content = structuredClone(event.content)
  const fn = (id: string, name: string) => ({
    id,
    name,
    startsAt: `${mainDate}T10:00:00+05:30`,
    venueName: 'Lakeside Hall',
    rsvpEnabled: true,
  })
  content.functions = [fn('fn_haldi00000000001', 'Haldi'), fn('fn_wedding000000001', 'Wedding')]
  const saved = await anu.put(`/v1/events/${event.id}/content`, { content })
  const body = await json(saved)
  expect(body.error).toBeUndefined()
  return body.event as Page
}
const overview = async (id: string, who: Client = anu) => json(await who.get(`/v1/events/${id}/album`))
const setPlan = async (planId: string, beta: boolean) => {
  await api.db.update(schema.workspaces).set({ planId })
  await api.db.update(schema.featureFlags).set({ enabled: beta })
}
const files = async (prefix: string) => (await api.env.MEDIA.list({ prefix })).objects.map((o) => o.key)
const settings = (id: string, photoAlbum: unknown, who: Client = anu) =>
  who.put(`/v1/events/${id}/settings`, { photoAlbum })

beforeAll(async () => {
  api = await testApi()
  anu = await api.signIn('anu@example.com')
  other = await api.signIn('someone@example.com')
})
beforeEach(() => setPlan('free', true))
afterAll(() => api.dispose())

describe('the album', () => {
  it('starts empty, with one section per function and More photos', async () => {
    const event = await page()
    const view = await overview(event.id)
    expect(view).toMatchObject({ allowed: true, bytes: 0, photos: 0, limit: ALBUM_BYTES, canPublish: false })
    expect(view.sections.map((s: any) => [s.name, s.photos])).toEqual([
      ['Haldi', 0],
      ['Wedding', 0],
      ['More photos', 0],
    ])
  })

  it('takes photos into a function and lists them', async () => {
    const event = await page()
    const a = await upload(event.id, 'fn_haldi00000000001')
    expect(a.status).toBe(201)
    const photo = (await json(a)).photo
    expect(photo).toMatchObject({ w: 1600, h: 1200, fn: 'fn_haldi00000000001' })
    expect(photo.id).toMatch(/^aph_/)
    expect((await upload(event.id, 'fn_haldi00000000001')).status).toBe(201)
    expect((await upload(event.id)).status).toBe(201)

    const view = await overview(event.id)
    expect(view.photos).toBe(3)
    expect(view.bytes).toBe(UPLOAD_BYTES * 3)
    expect(view.sections.map((s: any) => s.photos)).toEqual([2, 0, 1])
    expect(view.sections[0].cover).toBe(photo.id)

    const haldi = await json(await anu.get(`/v1/events/${event.id}/album/photos?section=fn_haldi00000000001`))
    expect(haldi.photos.map((p: any) => p.id)[0]).toBe(photo.id)
    expect(haldi.photos).toHaveLength(2)
    const rest = await json(await anu.get(`/v1/events/${event.id}/album/photos?section=none`))
    expect(rest.photos).toHaveLength(1)

    for (const file of ['600.webp', '1600.webp', 'full']) {
      const res = await anu.get(`/v1/events/${event.id}/album/photos/${photo.id}/${file}`)
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toBe(file === 'full' ? 'image/jpeg' : 'image/webp')
    }
    expect((await anu.get(`/v1/events/${event.id}/album/photos/${photo.id}/800.webp`)).status).toBe(404)
  })

  it('pages through a long section', async () => {
    const event = await page()
    const rows = Array.from({ length: 205 }, (_, i) => ({
      id: `aph_seed${String(i).padStart(12, '0')}`,
      eventId: event.id,
      functionId: 'fn_wedding000000001',
      r2Key: `media/x/${event.id}/album/aph_seed${i}`,
      width: 1600,
      height: 1200,
      bytes: 10,
      fullBytes: 5,
      fullMime: 'image/jpeg',
    }))
    for (let i = 0; i < rows.length; i += 10)
      await api.db.insert(schema.albumPhotos).values(rows.slice(i, i + 10))
    const path = `/v1/events/${event.id}/album/photos?section=fn_wedding000000001`
    const one = await json(await anu.get(path))
    expect(one.photos).toHaveLength(200)
    expect(one.next).toBe(one.photos.at(-1).id)
    const two = await json(await anu.get(`${path}&after=${one.next}`))
    expect(two.photos).toHaveLength(5)
    expect(two.next).toBeNull()
  })

  it('keeps photos of a function that was removed, under More photos', async () => {
    const event = await page()
    await upload(event.id, 'fn_wedding000000001')
    const content = structuredClone(event.content)
    content.functions = content.functions.slice(0, 1)
    expect((await anu.put(`/v1/events/${event.id}/content`, { content })).status).toBe(200)
    const view = await overview(event.id)
    expect(view.sections.map((s: any) => [s.name, s.photos])).toEqual([
      ['Haldi', 0],
      ['More photos', 1],
    ])
    const rest = await json(await anu.get(`/v1/events/${event.id}/album/photos?section=none`))
    expect(rest.photos).toHaveLength(1)
  })

  it('refuses a function that is not on the page, files that are not photos, and files too large', async () => {
    const event = await page()
    expect((await upload(event.id, 'fn_nothere000000001')).status).toBe(400)
    const text = new TextEncoder().encode('<html>not a photo, whatever the name says</html>')
    const notPhoto = await upload(event.id, undefined, anu, text)
    expect(notPhoto.status).toBe(415)
    const big = await upload(event.id, undefined, anu, jpeg(30 * 1024 * 1024 + 1))
    expect(big.status).toBe(413)
    expect((await overview(event.id)).photos).toBe(0)
    expect(await files(`media/`)).not.toContainEqual(expect.stringContaining(`${event.id}/album/`))
  })

  it('stores the full photo without its location', async () => {
    const event = await page()
    const res = await upload(event.id, undefined, anu, gpsJpeg())
    expect(res.status).toBe(201)
    const id = (await json(res)).photo.id
    const full = await anu.get(`/v1/events/${event.id}/album/photos/${id}/full`)
    const bytes = new Uint8Array(await full.arrayBuffer())
    const sent = gpsJpeg()
    expect(bytes.length).toBe(sent.length)
    // The GPS list (TIFF offset 26; the TIFF data starts at byte 12) holds nothing now.
    expect(Array.from(bytes.slice(12 + 26, 12 + 26 + 14)).every((b) => b === 0)).toBe(true)
    expect(Array.from(sent.slice(12 + 26, 12 + 26 + 14)).some((b) => b !== 0)).toBe(true)
  })

  it('stops at 10 GB and leaves nothing of a refused photo', async () => {
    const event = await page()
    await api.db.insert(schema.albumPhotos).values({
      id: 'aph_big0000000000001',
      eventId: event.id,
      r2Key: 'media/x/y/album/aph_big0000000000001',
      width: 1,
      height: 1,
      bytes: ALBUM_BYTES - UPLOAD_BYTES + 1,
      fullBytes: 1,
      fullMime: 'image/jpeg',
    })
    const res = await upload(event.id)
    expect(res.status).toBe(403)
    const body = await json(res)
    expect(body.error.code).toBe('limit_reached')
    expect(body.error.message).toContain('10 GB')
    expect((await overview(event.id)).photos).toBe(1)
    expect(await files(`media/`)).not.toContainEqual(expect.stringContaining(`${event.id}/album/`))
  })

  it('lets in only what fits when photos arrive together', async () => {
    const event = await page()
    await api.db.insert(schema.albumPhotos).values({
      id: 'aph_big0000000000002',
      eventId: event.id,
      r2Key: 'media/x/y/album/aph_big0000000000002',
      width: 1,
      height: 1,
      bytes: ALBUM_BYTES - UPLOAD_BYTES,
      fullBytes: 1,
      fullMime: 'image/jpeg',
    })
    const results = await Promise.all([1, 2, 3, 4].map(() => upload(event.id)))
    expect(results.map((r) => r.status).sort()).toEqual([201, 403, 403, 403])
    const view = await overview(event.id)
    expect(view.bytes).toBe(ALBUM_BYTES)
    expect(view.photos).toBe(2)
  })

  it('deletes photos and their files', async () => {
    const event = await page()
    const a = (await json(await upload(event.id))).photo.id
    const b = (await json(await upload(event.id))).photo.id
    expect((await files('media/')).filter((k) => k.includes(`/album/${a}/`))).toHaveLength(3)
    const res = await anu.post(`/v1/events/${event.id}/album/photos/delete`, { ids: [a] })
    expect(res.status).toBe(200)
    expect((await files('media/')).filter((k) => k.includes(`/album/${a}/`))).toHaveLength(0)
    expect((await files('media/')).filter((k) => k.includes(`/album/${b}/`))).toHaveLength(3)
    expect((await overview(event.id)).photos).toBe(1)
    expect((await anu.get(`/v1/events/${event.id}/album/photos/${a}/600.webp`)).status).toBe(404)
  })

  it('belongs to the page: another account cannot see or change it', async () => {
    const event = await page()
    const id = (await json(await upload(event.id))).photo.id
    expect((await other.get(`/v1/events/${event.id}/album`)).status).toBe(404)
    expect((await other.get(`/v1/events/${event.id}/album/photos?section=none`)).status).toBe(404)
    expect((await other.get(`/v1/events/${event.id}/album/photos/${id}/full`)).status).toBe(404)
    expect((await upload(event.id, undefined, other)).status).toBe(404)
    expect((await other.post(`/v1/events/${event.id}/album/photos/delete`, { ids: [id] })).status).toBe(404)
    expect((await overview(event.id)).photos).toBe(1)
  })
})

describe('the album is part of Pro', () => {
  it('is closed on Free and Plus once limits apply, and open on Pro', async () => {
    const event = await page()
    const id = (await json(await upload(event.id))).photo.id
    for (const plan of ['free', 'plus']) {
      await setPlan(plan, false)
      const view = await overview(event.id)
      expect(view.allowed).toBe(false)
      const refused = await upload(event.id)
      expect(refused.status).toBe(403)
      expect((await json(refused)).error.code).toBe('plan')
      expect((await anu.get(`/v1/events/${event.id}/album/photos?section=none`)).status).toBe(403)
      expect((await anu.post(`/v1/events/${event.id}/album/photos/delete`, { ids: [id] })).status).toBe(403)
      expect((await settings(event.id, { on: false, faces: true })).status).toBe(403)
    }
    await setPlan('pro', false)
    expect((await overview(event.id)).allowed).toBe(true)
    expect((await upload(event.id)).status).toBe(201)
  })
})

describe('publishing the album', () => {
  const snapshot = (id: string) => api.kv.get<PublishedSnapshot>(kvKeys.published(id), 'json')

  it('waits for the day to pass', async () => {
    const event = await page('2027-02-14')
    await upload(event.id)
    const res = await settings(event.id, { on: true, faces: false })
    expect(res.status).toBe(409)
    const body = await json(res)
    expect(body.error.code).toBe('too_early')
    expect(body.error.message).toContain('14 February 2027')
  })

  it('needs a photo', async () => {
    const event = await page('2026-11-20')
    expect((await overview(event.id)).canPublish).toBe(true)
    const res = await settings(event.id, { on: true, faces: false })
    expect(res.status).toBe(400)
    expect((await json(res)).error.code).toBe('no_photos')
  })

  it('makes the live page link open the album, and switches back', async () => {
    const event = await page('2026-11-20')
    const id = (await json(await upload(event.id))).photo.id
    expect((await anu.post(`/v1/events/${event.id}/publish`)).status).toBe(200)
    const on = await settings(event.id, { on: true, faces: false, cover: id })
    expect(on.status).toBe(200)
    expect(photoAlbumOf((await json(on)).event.content)).toEqual({ on: true, faces: false, cover: id })
    expect(photoAlbumOf((await snapshot(event.id))!.content).on).toBe(true)

    const off = await settings(event.id, { on: false, faces: false, cover: id })
    expect(off.status).toBe(200)
    expect(photoAlbumOf((await snapshot(event.id))!.content).on).toBe(false)
  })

  it('takes only a photo of this album as the cover', async () => {
    const a = await page('2026-11-20')
    const b = await page('2026-11-20')
    const theirs = (await json(await upload(b.id))).photo.id
    await upload(a.id)
    const res = await settings(a.id, { on: false, faces: false, cover: theirs })
    expect(res.status).toBe(400)
  })

  it('cannot be switched on by saving the page', async () => {
    const event = await page('2026-11-20')
    const content = { ...event.content, photoAlbum: { on: true, faces: true } }
    const res = await anu.put(`/v1/events/${event.id}/content`, { content })
    expect(res.status).toBe(200)
    expect(photoAlbumOf((await json(res)).event.content)).toEqual({ on: false, faces: false })
  })

  it('is taken down when its last photo is deleted', async () => {
    const event = await page('2026-11-20')
    const id = (await json(await upload(event.id))).photo.id
    await anu.post(`/v1/events/${event.id}/publish`)
    expect((await settings(event.id, { on: true, faces: false })).status).toBe(200)
    await anu.post(`/v1/events/${event.id}/album/photos/delete`, { ids: [id] })
    expect(photoAlbumOf((await snapshot(event.id))!.content).on).toBe(false)
    const view = (await json(await anu.get(`/v1/events/${event.id}`))).event
    expect(photoAlbumOf(view.content).on).toBe(false)
  })

  it('keeps a page edit saved while photos were being deleted', async () => {
    const event = await page('2026-11-20')
    const id = (await json(await upload(event.id))).photo.id
    await anu.post(`/v1/events/${event.id}/publish`)
    expect((await settings(event.id, { on: true, faces: false })).status).toBe(200)
    // While the photo's files are being removed, the couple saves an edit from another screen.
    const media = api.env.MEDIA
    let edited = false
    api.env.MEDIA = new Proxy(media, {
      get(target, key) {
        if (key !== 'delete') return Reflect.get(target, key).bind?.(target) ?? Reflect.get(target, key)
        return async (keys: string | string[]) => {
          if (!edited) {
            edited = true
            const now = (await json(await anu.get(`/v1/events/${event.id}`))).event.content as EventContent
            const content = {
              ...now,
              functions: now.functions.map((f, i) => (i ? f : { ...f, name: 'Edited' })),
            }
            expect((await anu.put(`/v1/events/${event.id}/content`, { content })).status).toBe(200)
          }
          return target.delete(keys)
        }
      },
    })
    try {
      await anu.post(`/v1/events/${event.id}/album/photos/delete`, { ids: [id] })
    } finally {
      api.env.MEDIA = media
    }
    expect(edited).toBe(true)
    const view = (await json(await anu.get(`/v1/events/${event.id}`))).event
    expect(view.content.functions[0].name).toBe('Edited')
    expect(photoAlbumOf(view.content).on).toBe(false)
  })
})

describe('what the page server is told', () => {
  const internal = (id: string, host = 'https://api.internal') =>
    api.app.request(`${host}/v1/internal/album/${id}`, {}, api.env)

  it('gets a published album by section, with the chosen cover', async () => {
    const event = await page('2026-11-20')
    const a = (await json(await upload(event.id, 'fn_haldi00000000001'))).photo.id
    const b = (await json(await upload(event.id, 'fn_wedding000000001'))).photo.id
    const c = (await json(await upload(event.id))).photo.id
    await anu.post(`/v1/events/${event.id}/publish`)
    expect((await internal(event.id)).status).toBe(404) // not published yet
    expect((await settings(event.id, { on: true, faces: false, cover: b })).status).toBe(200)

    const res = await internal(event.id)
    expect(res.status).toBe(200)
    const data = await json(res)
    expect(data.total).toBe(3)
    expect(data.cover.id).toBe(b)
    expect(data.sections.map((s: any) => [s.name, s.photos.map((p: any) => p.id)])).toEqual([
      ['Haldi', [a]],
      ['Wedding', [b]],
      ['More photos', [c]],
    ])
    expect(JSON.stringify(data)).not.toContain('r2Key')
  })

  it('answers the page server only', async () => {
    const event = await page('2026-11-20')
    await upload(event.id)
    await anu.post(`/v1/events/${event.id}/publish`)
    await settings(event.id, { on: true, faces: false })
    expect((await internal(event.id)).status).toBe(200)
    expect((await internal(event.id, 'http://localhost:8787')).status).toBe(404)
    expect((await internal(event.id, 'https://api.linksmyevent.com')).status).toBe(404)
    expect((await anu.get(`/v1/internal/album/${event.id}`)).status).toBe(404)
  })

  it('stops when the account is no longer on Pro', async () => {
    const event = await page('2026-11-20')
    await upload(event.id)
    await anu.post(`/v1/events/${event.id}/publish`)
    await settings(event.id, { on: true, faces: false })
    await setPlan('plus', false)
    expect((await internal(event.id)).status).toBe(404)
    // The couple can still switch it off themselves, and nothing else.
    expect((await settings(event.id, { cover: undefined, faces: true })).status).toBe(403)
    expect((await settings(event.id, { on: true })).status).toBe(403)
    expect((await settings(event.id, { on: false, faces: false })).status).toBe(200)
    const now = (await json(await anu.get(`/v1/events/${event.id}`))).event.content.photoAlbum
    expect(now.on).toBe(false)
  })
})
