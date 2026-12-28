import { defaultSiteSettings, type SiteMediaMap, type SiteSettings } from '@linksmyevent/content'
import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

const json = async (res: Response) => (await res.json()) as any
type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<typeof staffClient>>

const text = (s: string) => new TextEncoder().encode(s)

/** A WebP file's first bytes (the "VP8X" kind), saying it is `w` × `h`; padded to `size` bytes. */
function webp(w: number, h: number, size = 64) {
  const b = new Uint8Array(Math.max(size, 30))
  b.set(text('RIFF'), 0)
  b.set(text('WEBP'), 8)
  b.set(text('VP8X'), 12)
  b[16] = 10
  const put = (at: number, n: number) => b.set([n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff], at)
  put(24, w - 1)
  put(27, h - 1)
  return b
}
/** A PNG file's first bytes, saying it is `w` × `h`; padded to `size` bytes. */
function png(w: number, h: number, size = 64) {
  const b = new Uint8Array(Math.max(size, 24))
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 0)
  b.set(text('IHDR'), 12)
  new DataView(b.buffer).setUint32(16, w)
  new DataView(b.buffer).setUint32(20, h)
  return b
}
const svg = () => text('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')

function form(kind: string, name: string, file: Uint8Array, fields: Record<string, string> = {}) {
  const f = new FormData()
  f.set('kind', kind)
  f.set('name', name)
  for (const [k, v] of Object.entries(fields)) f.set(k, v)
  f.set('file', new File([file], 'file.bin'))
  return f
}

describe('the website’s own logo and small icon', () => {
  let api: Api
  let admin: Client
  let logoId = ''
  let iconId = ''
  let stickerId = ''
  beforeAll(async () => {
    api = await testApi()
    admin = await staffClient(api, 'admin@linksmyevent.com', 'super_admin')
  })
  afterAll(() => api.dispose())

  it('refuses a logo that is not a small WebP picture of a sensible shape', async () => {
    const cases: [Uint8Array, RegExp][] = [
      [svg(), /WebP/],
      [png(600, 150), /WebP/],
      [webp(600, 150, 101 * 1024), /100 KB/],
      [webp(1200, 300), /800/],
      [webp(600, 300), /240/],
      [webp(100, 200), /wider than it is tall|wide/i],
      [webp(800, 40), /wide/i],
      // "RIFF….WEBP" with nothing readable after it.
      [webp(600, 150).fill(0, 12), /WebP/],
    ]
    for (const [file, message] of cases) {
      const res = await admin.form('/v1/admin/site-media', form('logo', 'Logo', file))
      expect(res.status).toBe(400)
      expect((await json(res)).error.message).toMatch(message)
    }
  })

  it('refuses a small icon that is not a small square PNG', async () => {
    const cases: [Uint8Array, RegExp][] = [
      [svg(), /PNG/],
      [webp(192, 192), /PNG/],
      [png(192, 180), /square/],
      [png(32, 32), /48/],
      [png(1024, 1024), /512/],
      [png(192, 192, 61 * 1024), /60 KB/],
    ]
    for (const [file, message] of cases) {
      const res = await admin.form('/v1/admin/site-media', form('favicon', 'Icon', file))
      expect(res.status).toBe(400)
      expect((await json(res)).error.message).toMatch(message)
    }
  })

  it('stores a logo with the size read from the file itself, and serves it as a picture only', async () => {
    // The form's own numbers are not trusted.
    const res = await admin.form(
      '/v1/admin/site-media',
      form('logo', 'Our logo', webp(640, 160, 4096), { width: '5', height: '5' }),
    )
    expect(res.status).toBe(200)
    logoId = (await json(res)).id
    const row = (await api.db.select().from(schema.siteMedia).all()).find((m) => m.id === logoId)!
    expect([row.kind, row.width, row.height]).toEqual(['logo', 640, 160])
    const file = await api.app.request(`/v1/public/site-media/${logoId}/logo.webp`, {}, api.env)
    expect(file.status).toBe(200)
    expect(file.headers.get('content-type')).toBe('image/webp')
    expect(file.headers.get('x-content-type-options')).toBe('nosniff')
    expect(file.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
  })

  it('stores a small icon as a PNG', async () => {
    const res = await admin.form('/v1/admin/site-media', form('favicon', 'Our icon', png(192, 192, 2048)))
    expect(res.status).toBe(200)
    iconId = (await json(res)).id
    const file = await api.app.request(`/v1/public/site-media/${iconId}/favicon.png`, {}, api.env)
    expect(file.status).toBe(200)
    expect(file.headers.get('content-type')).toBe('image/png')
    expect(file.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('saves only a real logo as the logo and a real small icon as the icon', async () => {
    const sticker = new FormData()
    sticker.set('kind', 'sticker')
    sticker.set('name', 'Rose')
    sticker.set('width', '300')
    sticker.set('height', '300')
    sticker.set('file', new File([webp(300, 300)], 'sticker.webp'))
    stickerId = (await json(await admin.form('/v1/admin/site-media', sticker))).id
    const brand = (logo: string | null, favicon: string | null): SiteSettings => ({
      ...defaultSiteSettings(),
      brand: { colour: '#C2410C', badge: 'simple', logo, favicon },
    })
    for (const s of [brand(stickerId, null), brand('med_nothing', null), brand(null, logoId)]) {
      const res = await admin.put('/v1/admin/site/draft', { settings: s, base: null })
      expect(res.status).toBe(400)
      expect((await json(res)).error.message).toMatch(/Media/)
    }
    const ok = await admin.put('/v1/admin/site/draft', { settings: brand(logoId, iconId), base: null })
    expect(ok.status).toBe(200)
  })

  it('publishes them with their shapes, so the website can draw them without a jump', async () => {
    expect((await admin.post('/v1/admin/site/publish', {})).status).toBe(200)
    const kv = await api.kv.get<{ settings: SiteSettings; media: SiteMediaMap }>('site:published', 'json')
    expect(kv!.settings.brand).toEqual({ colour: '#C2410C', badge: 'simple', logo: logoId, favicon: iconId })
    expect(kv!.media[logoId]).toEqual({ name: 'Our logo', kind: 'logo', width: 640, height: 160 })
    expect(kv!.media[iconId]).toEqual({ name: 'Our icon', kind: 'favicon', width: 192, height: 192 })
  })

  it('refuses to delete a logo or icon the website uses, naming where', async () => {
    const logo = await admin.del(`/v1/admin/site-media/${logoId}`)
    expect(logo.status).toBe(409)
    expect((await json(logo)).error.usedIn).toEqual(['Logo'])
    const icon = await admin.del(`/v1/admin/site-media/${iconId}`)
    expect((await json(icon)).error.usedIn).toEqual(['Small icon in the browser tab'])
  })
})

describe('designs on the home page and the line at the top, saved by admin', () => {
  let api: Api
  let admin: Client
  beforeAll(async () => {
    api = await testApi()
    admin = await staffClient(api, 'admin@linksmyevent.com', 'super_admin')
  })
  afterAll(() => api.dispose())

  const save = (over: Partial<SiteSettings>) =>
    admin.put('/v1/admin/site/draft', { settings: { ...defaultSiteSettings(), ...over }, base: null })
  const line = (over: Partial<SiteSettings['announcement']>) => ({
    announcement: { ...defaultSiteSettings().announcement, enabled: true, text: 'New designs', ...over },
  })

  it('refuses a script link, a plain http link and an end before the start', async () => {
    for (const over of [
      { link: 'javascript:alert(1)' },
      { link: 'http://example.com' },
      { link: '//evil.example' },
      { startsAt: '2026-12-12T00:00:00.000Z', endsAt: '2026-12-10T00:00:00.000Z' },
      { startsAt: '10 December' },
    ]) {
      const res = await save(line(over))
      expect(res.status).toBe(400)
      expect((await json(res)).error.code).toBe('invalid')
    }
  })

  it('refuses the same design twice and ids that are not designs', async () => {
    expect((await save({ featuredDesigns: ['celeste', 'celeste'] })).status).toBe(400)
    expect((await save({ featuredDesigns: ['../x'] })).status).toBe(400)
  })

  it('saves and publishes the designs in order and the line with its dates', async () => {
    const over = {
      featuredDesigns: ['midnight-lace', 'celeste'],
      ...line({
        link: '/templates',
        startsAt: '2026-12-10T00:00:00.000Z',
        endsAt: '2026-12-12T00:00:00.000Z',
      }),
    }
    expect((await save(over)).status).toBe(200)
    expect((await admin.post('/v1/admin/site/publish', {})).status).toBe(200)
    const kv = await api.kv.get<{ settings: SiteSettings }>('site:published', 'json')
    expect(kv!.settings.featuredDesigns).toEqual(['midnight-lace', 'celeste'])
    expect(kv!.settings.announcement).toEqual(over.announcement)
    const pub = await json(await api.app.request('/v1/public/site', {}, api.env))
    expect(pub.settings.announcement.link).toBe('/templates')
  })

  it('still reads a version published before these existed', async () => {
    const { brand: _b, featuredDesigns: _f, announcement: _a, ...old } = defaultSiteSettings()
    await api.kv.put('site:published', JSON.stringify({ version: 9, settings: { ...old, brand: {} } }))
    const pub = await json(await api.app.request('/v1/public/site', {}, api.env))
    expect(pub.settings.brand).toEqual({ colour: '#C2410C', badge: 'simple', logo: null, favicon: null })
    expect(pub.settings.featuredDesigns).toEqual([])
    expect(pub.settings.announcement.enabled).toBe(false)
  })
})
