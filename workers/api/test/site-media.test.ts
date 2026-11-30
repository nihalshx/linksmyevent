import { defaultSiteSettings } from '@linksmyevent/content'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

const json = async (res: Response) => (await res.json()) as any
type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<typeof staffClient>>

const webp = (size = 64) => {
  const b = new Uint8Array(size)
  b.set(new TextEncoder().encode('RIFF'), 0)
  b.set(new TextEncoder().encode('WEBP'), 8)
  return b
}
const mp4 = (size = 64) => {
  const b = new Uint8Array(size)
  b.set(new TextEncoder().encode('ftyp'), 4)
  return b
}
const png = () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])

function form(kind: string, fields: Record<string, string>, files: Record<string, Uint8Array>) {
  const f = new FormData()
  f.set('kind', kind)
  for (const [k, v] of Object.entries(fields)) f.set(k, v)
  for (const [k, v] of Object.entries(files)) f.set(k, new File([v], `${k}.bin`))
  return f
}
const sticker = (bytes: Uint8Array) =>
  form('sticker', { name: 'Rose bouquet', width: '600', height: '600' }, { file: bytes })

describe('website photos, videos and stickers (build roadmap Part 2)', () => {
  let api: Api
  let admin: Client
  let stickerId = ''
  beforeAll(async () => {
    api = await testApi()
    admin = await staffClient(api, 'admin@linksmyevent.com', 'super_admin')
  })
  afterAll(() => api.dispose())

  it('refuses files that are the wrong kind or too big', async () => {
    const cases: [FormData, RegExp][] = [
      [sticker(png()), /WebP/],
      [sticker(webp(301 * 1024)), /300 KB/],
      [
        form(
          'video',
          { name: 'Team', width: '720', height: '1280', seconds: '30' },
          { file: mp4(21 * 1024 * 1024) },
        ),
        /20 MB/,
      ],
      [
        form('video', { name: 'Team', width: '720', height: '1280', seconds: '61' }, { file: mp4() }),
        /60 seconds/,
      ],
      [form('video', { name: 'Team', width: '720', height: '1280', seconds: '30' }, { file: webp() }), /MP4/],
    ]
    for (const [f, message] of cases) {
      const res = await admin.form('/v1/admin/site-media', f)
      expect(res.status).toBe(400)
      expect((await json(res)).error.message).toMatch(message)
    }
  })

  it('stores a sticker and serves it to everyone with a long cache', async () => {
    const res = await admin.form('/v1/admin/site-media', sticker(webp(2048)))
    expect(res.status).toBe(200)
    stickerId = (await json(res)).id
    expect(stickerId).toMatch(/^med_/)
    const file = await api.app.request(`/v1/public/site-media/${stickerId}/sticker.webp`, {}, api.env)
    expect(file.status).toBe(200)
    expect(file.headers.get('content-type')).toBe('image/webp')
    expect(file.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    const list = (await json(await admin.get('/v1/admin/site-media'))).media
    expect(list.map((m: { id: string }) => m.id)).toContain(stickerId)
  })

  it('stores a photo in three sizes and a short video', async () => {
    const photo = form(
      'photo',
      { name: 'Haldi, Kochi', width: '1600', height: '1067' },
      { w400: webp(), w800: webp(), w1600: webp() },
    )
    expect((await admin.form('/v1/admin/site-media', photo)).status).toBe(200)
    const video = form(
      'video',
      { name: 'Team at work', width: '720', height: '1280', seconds: '38' },
      { file: mp4(4096) },
    )
    const res = await admin.form('/v1/admin/site-media', video)
    expect(res.status).toBe(200)
    const id = (await json(res)).id
    const file = await api.app.request(`/v1/public/site-media/${id}/video.mp4`, {}, api.env)
    expect(file.headers.get('content-type')).toBe('video/mp4')
  })

  it('refuses to delete a sticker the website uses, naming where', async () => {
    const s = defaultSiteSettings()
    s.home.sections[0]!.stickers = [stickerId]
    await admin.put('/v1/admin/site/draft', { settings: s, base: null })
    await admin.post('/v1/admin/site/publish', {})
    const res = await admin.del(`/v1/admin/site-media/${stickerId}`)
    expect(res.status).toBe(409)
    expect((await json(res)).error.usedIn).toEqual(['hero'])
  })

  it('deletes it once nothing uses it, file and all', async () => {
    const s = defaultSiteSettings()
    await admin.put('/v1/admin/site/draft', { settings: s, base: 1 })
    await admin.post('/v1/admin/site/publish', {})
    expect((await admin.del(`/v1/admin/site-media/${stickerId}`)).status).toBe(200)
    expect(await api.r2.get(`site/${stickerId}/sticker.webp`)).toBeNull()
    const file = await api.app.request(`/v1/public/site-media/${stickerId}/sticker.webp`, {}, api.env)
    expect(file.status).toBe(404)
  })
})
