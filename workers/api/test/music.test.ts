import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

/** Our song: the couple's own MP3 and the library (plan 2026-12-02-guest-extras, Task 5). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any
const MB = 1024 * 1024

/** An MP3 that starts with an ID3 tag, or with a frame sync (0xFF 0xFB). */
const mp3 = (size = 4096, kind: 'id3' | 'frame' = 'id3') => {
  const b = new Uint8Array(size)
  if (kind === 'id3') b.set([0x49, 0x44, 0x33, 0x04], 0)
  else b.set([0xff, 0xfb, 0x90, 0x64], 0)
  b[size - 1] = 7
  return b
}
const png = () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const songForm = (bytes: Uint8Array, name = 'Our first dance.mp3') => {
  const f = new FormData()
  f.set('file', new File([bytes], name, { type: 'audio/mpeg' }))
  return f
}

let api: Api
let couple: Client
let pageId: string
let workspaceId: string

async function helper(email: string, role: 'editor' | 'viewer') {
  await couple.post(`/v1/events/${pageId}/helpers`, { email, role })
  const mail = api.outbox.filter((m) => m.to === email && m.text.includes('/account/join?t=')).at(-1)!
  const token = mail.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)![1]
  const client = await api.signIn(email)
  expect((await client.post('/v1/invites/accept', { token })).status).toBe(200)
  return client
}
const songKeys = async () =>
  (await api.r2.list({ prefix: `media/${workspaceId}/${pageId}/song/` })).objects.map((o) => o.key)
const draft = async () => (await json(await couple.get(`/v1/events/${pageId}`))).event.content

beforeAll(async () => {
  api = await testApi()
  couple = await api.signIn('anu@example.com')
  const created = await json(
    await couple.post('/v1/events', {
      occasion: 'wedding',
      primary: 'Anu',
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
  )
  pageId = created.event.id
  workspaceId = (await api.d1
    .prepare('SELECT workspace_id AS ws FROM events WHERE id = ?')
    .bind(pageId)
    .first<{ ws: string }>())!.ws
})
afterAll(() => api.dispose())

describe('the couple’s own song', () => {
  let firstKey = ''

  it('uploads an MP3 and makes it the page’s song', async () => {
    const res = await couple.form(`/v1/events/${pageId}/music`, songForm(mp3()))
    expect(res.status).toBe(200)
    const { song } = await json(res)
    expect(song).toEqual({ kind: 'own', id: expect.stringMatching(/^sng_/), title: 'Our first dance' })
    firstKey = `media/${workspaceId}/${pageId}/song/${song.id}.mp3`
    expect(await songKeys()).toEqual([firstKey])
    const obj = await api.r2.get(firstKey)
    expect(obj!.httpMetadata?.contentType).toBe('audio/mpeg')
    expect((await draft()).music).toEqual({ on: false, song })
  })

  it('a second upload replaces the first file', async () => {
    const res = await couple.form(
      `/v1/events/${pageId}/music`,
      songForm(mp3(2048, 'frame'), 'x'.repeat(80) + '.MP3'),
    )
    expect(res.status).toBe(200)
    const { song } = await json(res)
    expect(song.title).toBe('x'.repeat(60))
    expect(await songKeys()).toEqual([`media/${workspaceId}/${pageId}/song/${song.id}.mp3`])
    expect(await api.r2.get(firstKey)).toBeNull()
  })

  it('refuses what isn’t an MP3, and big files', async () => {
    const before = await songKeys()
    const notMp3 = await couple.form(`/v1/events/${pageId}/music`, songForm(png(), 'song.mp3'))
    expect(notMp3.status).toBe(400)
    expect((await json(notMp3)).error.message).toBe('Use an MP3 song.')
    const big = await couple.form(`/v1/events/${pageId}/music`, songForm(mp3(10 * MB + 1)))
    expect(big.status).toBe(400)
    expect((await json(big)).error.message).toBe('Songs must be 10 MB or smaller.')
    expect(await songKeys()).toEqual(before)
  })

  it('a helper who can only see replies can’t upload', async () => {
    const viewer = await helper('amma@example.com', 'viewer')
    const before = await songKeys()
    expect((await viewer.form(`/v1/events/${pageId}/music`, songForm(mp3()))).status).toBe(403)
    expect(await songKeys()).toEqual(before)
  })
})

describe('the library', () => {
  let admin: Awaited<ReturnType<typeof staffClient>>
  let songId = ''
  beforeAll(async () => {
    admin = await staffClient(api, 'admin@linksmyevent.com', 'super_admin')
  })

  it('admin adds a song without a width or height', async () => {
    const f = new FormData()
    f.set('kind', 'song')
    f.set('name', 'Gentle shehnai')
    f.set('file', new File([mp3()], 'shehnai.mp3'))
    const res = await admin.form('/v1/admin/site-media', f)
    expect(res.status).toBe(200)
    songId = (await json(res)).id
    expect((await api.r2.get(`site/${songId}/song.mp3`))!.httpMetadata?.contentType).toBe('audio/mpeg')

    const bad = new FormData()
    bad.set('kind', 'song')
    bad.set('name', 'Not a song')
    bad.set('file', new File([png()], 'x.mp3'))
    const refused = await admin.form('/v1/admin/site-media', bad)
    expect(refused.status).toBe(400)
    expect((await json(refused)).error.message).toBe('Use an MP3 song.')
  })

  it('lists only admin’s songs for couples', async () => {
    const sticker = new FormData()
    sticker.set('kind', 'sticker')
    sticker.set('name', 'Rose')
    sticker.set('width', '600')
    sticker.set('height', '600')
    const webp = new Uint8Array(64)
    webp.set(new TextEncoder().encode('RIFF'), 0)
    webp.set(new TextEncoder().encode('WEBP'), 8)
    sticker.set('file', new File([webp], 'rose.webp'))
    expect((await admin.form('/v1/admin/site-media', sticker)).status).toBe(200)

    const res = await couple.get('/v1/music/library')
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ songs: [{ id: songId, title: 'Gentle shehnai' }] })
  })

  it('won’t delete a song a page plays', async () => {
    const song = { kind: 'library', id: songId, title: 'Gentle shehnai' }
    expect((await couple.put(`/v1/events/${pageId}/settings`, { music: { on: true, song } })).status).toBe(
      200,
    )
    const res = await admin.del(`/v1/admin/site-media/${songId}`)
    expect(res.status).toBe(409)
    expect((await json(res)).error.message).toMatch(/1 couple’s page/)
    expect(await api.r2.get(`site/${songId}/song.mp3`)).not.toBeNull()
  })
})
