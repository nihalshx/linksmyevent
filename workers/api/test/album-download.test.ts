import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { handleExportBatch, type ExportMessage } from '../src/data/export'
import { cleanExports } from '../src/ops'
import { testApi } from './helpers'

/** Download the whole album (plan 2026-12-03-pro-album-faces, Task 5; board DownloadAll). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let anu: Client
let other: Client
let queued: ExportMessage[]
let eventId: string
let slug: string
let ws: string
const HALDI = 'fn_haldi00000000001'
const WEDDING = 'fn_wedding000000001'

/** Names inside a stored ZIP (central directory). */
function namesIn(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const end = zip.byteLength - 22
  let at = view.getUint32(end + 16, true)
  const names: string[] = []
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const len = view.getUint16(at + 28, true)
    names.push(new TextDecoder().decode(zip.subarray(at + 46, at + 46 + len)))
    at += 46 + len + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return names
}

/** Run the queue until nothing is waiting: each message may ask for the next part. */
async function runQueue() {
  let runs = 0
  while (queued.length) {
    const body = queued.shift()!
    const message = {
      id: `m${runs}`,
      timestamp: new Date(),
      body,
      attempts: 1,
      ack: () => {},
      retry: () => {},
    }
    await handleExportBatch(
      { queue: 'q', messages: [message] } as unknown as MessageBatch<ExportMessage>,
      api.env,
      { sendEmail: async (_e, m) => void api.outbox.push(m) },
    )
    runs++
  }
  return runs
}

async function addPhotos(n: number, fn: string | null, tag: string) {
  const at = new Date().toISOString()
  for (let i = 0; i < n; i++) {
    const id = `aph_${tag}${String(i).padStart(8, '0')}`
    const r2Key = `media/${ws}/${eventId}/album/${id}`
    await api.r2.put(`${r2Key}/full`, new Uint8Array([0xff, 0xd8, 0xff, i % 251]))
    await api.d1
      .prepare(
        "INSERT INTO album_photos (id, event_id, function_id, r2_key, width, height, bytes, full_bytes, full_mime, created_at) VALUES (?, ?, ?, ?, 1600, 1067, 12, 4, 'image/jpeg', ?)",
      )
      .bind(id, eventId, fn, r2Key, at)
      .run()
  }
}
const download = (who: Client = anu) => who.get(`/v1/events/${eventId}/album/download`)
const internal = (path: string) =>
  api.app.request(`https://api.internal/v1/internal/album/${path}`, {}, api.env)

beforeAll(async () => {
  api = await testApi()
  queued = []
  api.env.EXPORTS = {
    send: async (m: ExportMessage) => void queued.push(m),
  } as unknown as Queue<ExportMessage>
  anu = await api.signIn('anu@example.com')
  other = await api.signIn('someone@example.com')
  const created = await json(
    await anu.post('/v1/events', {
      occasion: 'wedding',
      primary: 'Anu',
      secondary: 'Rahul',
      mainDate: '2026-11-20',
    }),
  )
  eventId = created.event.id
  slug = created.event.slug
  const content = structuredClone(created.event.content)
  const fn = (id: string, name: string) => ({
    id,
    name,
    startsAt: '2026-11-20T10:00:00+05:30',
    venueName: 'Lakeside Hall',
    rsvpEnabled: true,
  })
  content.functions = [fn(HALDI, 'Haldi'), fn(WEDDING, 'Wedding')]
  expect((await anu.put(`/v1/events/${eventId}/content`, { content })).status).toBe(200)
  ws = (await api.d1
    .prepare('SELECT workspace_id AS w FROM events WHERE id = ?')
    .bind(eventId)
    .first<{ w: string }>())!.w
})
afterAll(() => api.dispose())

describe('download the whole album', () => {
  it('has nothing to prepare while the album is empty', async () => {
    const body = await json(await download())
    expect(body).toMatchObject({ export: null, photos: 0 })
    expect((await anu.post(`/v1/events/${eventId}/album/download`)).status).toBe(400)
  })

  it(
    'makes 650 photos into three ZIP files and emails once, after the last',
    { timeout: 120_000 },
    async () => {
      await addPhotos(400, HALDI, 'h')
      await addPhotos(250, WEDDING, 'w')
      const sent = api.outbox.length
      const asked = await anu.post(`/v1/events/${eventId}/album/download`)
      expect(asked.status).toBe(202)
      expect(queued).toHaveLength(1)
      // Asking again while it is being prepared starts nothing new.
      expect((await anu.post(`/v1/events/${eventId}/album/download`)).status).toBe(202)
      expect(queued).toHaveLength(1)

      expect(await runQueue()).toBe(3)
      const mails = api.outbox.slice(sent)
      expect(mails).toHaveLength(1)
      expect(mails[0]!.subject).toBe('Your photo album is ready')
      expect(mails[0]!.text).toContain('3 ZIP files')
      expect(mails[0]!.text).toContain('/account/photos/album')

      const body = await json(await download())
      expect(body.photos).toBe(650)
      expect(body.export.status).toBe('ready')
      expect(body.export.parts.map((p: any) => [p.part, p.photos])).toEqual([
        [1, 300],
        [2, 300],
        [3, 50],
      ])
      for (const p of body.export.parts) expect(p.size).toBeGreaterThan(0)
      const expires = new Date(body.export.expiresAt).getTime() - Date.now()
      expect(Math.round(expires / 86_400_000)).toBe(7)
    },
  )

  it('downloads each part, named after the page, with photos in their function’s folder', async () => {
    const id = (await json(await download())).export.id
    const second = await anu.get(`/v1/me/exports/${id}/download?part=2`)
    expect(second.status).toBe(200)
    expect(second.headers.get('content-disposition')).toBe(`attachment; filename="${slug}-album-2-of-3.zip"`)
    const names = namesIn(new Uint8Array(await second.arrayBuffer()))
    expect(names).toHaveLength(300)
    expect(names[0]).toBe('Haldi/haldi-0301.jpg')
    expect(names[99]).toBe('Haldi/haldi-0400.jpg')
    expect(names[100]).toBe('Wedding/wedding-0001.jpg')
    expect((await anu.get(`/v1/me/exports/${id}/download?part=4`)).status).toBe(404)
    expect((await anu.get(`/v1/me/exports/${id}/download?part=x`)).status).toBe(404)
    expect((await other.get(`/v1/me/exports/${id}/download?part=1`)).status).toBe(404)
  })

  it('is for the couple and their editors only', async () => {
    expect((await download(other)).status).toBe(404)
    expect((await other.post(`/v1/events/${eventId}/album/download`)).status).toBe(404)
  })

  it('the nightly clean-up removes every part', async () => {
    const id = (await json(await download())).export.id
    const prefix = `exports/`
    const before = (await api.env.MEDIA.list({ prefix })).objects.filter((o) => o.key.includes(id))
    expect(before).toHaveLength(3)
    const removed = await cleanExports(api.env, new Date(Date.now() + 8 * 86_400_000))
    expect(removed).toBe(1)
    const after = (await api.env.MEDIA.list({ prefix })).objects.filter((o) => o.key.includes(id))
    expect(after).toHaveLength(0)
    expect((await json(await download())).export.status).toBe('expired')
  })
})

describe('guests download a function’s photos', () => {
  it('lists the ZIP files and streams one, only while downloads are allowed', async () => {
    await anu.post(`/v1/events/${eventId}/publish`)
    expect(
      (await anu.put(`/v1/events/${eventId}/settings`, { photoAlbum: { on: true, faces: false } })).status,
    ).toBe(200)
    // Downloads are off: nothing is listed and nothing is served.
    await anu.put(`/v1/events/${eventId}/settings`, { allowDownload: false })
    expect((await json(await internal(eventId))).zips).toBeUndefined()
    expect((await internal(`${eventId}/zip?section=${HALDI}&part=1`)).status).toBe(404)

    await anu.put(`/v1/events/${eventId}/settings`, { allowDownload: true })
    const data = await json(await internal(eventId))
    expect(data.zips.map((z: any) => [z.section, z.name, z.part, z.of, z.photos])).toEqual([
      [HALDI, 'Haldi', 1, 2, 300],
      [HALDI, 'Haldi', 2, 2, 100],
      [WEDDING, 'Wedding', 1, 1, 250],
    ])
    const res = await internal(`${eventId}/zip?section=${HALDI}&part=2`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toBe(`attachment; filename="${slug}-haldi-2-of-2.zip"`)
    const names = namesIn(new Uint8Array(await res.arrayBuffer()))
    expect(names).toHaveLength(100)
    expect(names[0]).toBe('haldi-0301.jpg')
    expect((await internal(`${eventId}/zip?section=${HALDI}&part=3`)).status).toBe(404)
    expect((await internal(`${eventId}/zip?section=fn_nothere&part=1`)).status).toBe(404)
    // Never from the internet.
    const outside = await api.app.request(
      `https://api.linksmyevent.com/v1/internal/album/${eventId}/zip?section=${HALDI}&part=1`,
      {},
      api.env,
    )
    expect(outside.status).toBe(404)
  })
})

describe('nothing is left behind', () => {
  const exportFilesOf = async (id: string) =>
    (await api.env.MEDIA.list({ prefix: 'exports/' })).objects.map((o) => o.key).filter((k) => k.includes(id))

  it(
    'keeps to the photos it started with when the album changes while the files are made',
    { timeout: 120_000 },
    async () => {
      expect((await anu.post(`/v1/events/${eventId}/album/download`)).status).toBe(202)
      const first = queued.shift()!
      queued.push(first)
      // Only the first ZIP file is made, then ten photos already in it are deleted.
      const rest: ExportMessage[] = []
      const send = api.env.EXPORTS!.send
      api.env.EXPORTS!.send = (async (m: ExportMessage) => void rest.push(m)) as unknown as typeof send
      await runQueue()
      api.env.EXPORTS!.send = send
      const ids = Array.from({ length: 10 }, (_, i) => `aph_h${String(i).padStart(8, '0')}`)
      expect((await anu.post(`/v1/events/${eventId}/album/photos/delete`, { ids })).status).toBe(200)
      queued.push(...rest)
      await runQueue()
      const body = await json(await download())
      expect(body.export.status).toBe('ready')
      const names = new Set<string>()
      for (const p of body.export.parts) {
        const zip = await anu.get(`/v1/me/exports/${body.export.id}/download?part=${p.part}`)
        for (const n of namesIn(new Uint8Array(await zip.arrayBuffer()))) names.add(n)
      }
      // Every photo that was there when it was asked for is in one of the files.
      expect(names.size).toBe(650)
      // The list the files were cut from is not kept.
      const left = (await api.env.MEDIA.list({ prefix: 'exports/' })).objects.map((o) => o.key)
      expect(left.filter((k) => k.includes(body.export.id) && !k.endsWith('.zip'))).toEqual([])
    },
  )

  it('removes the files of a download that stopped half way', async () => {
    const user = (await api.d1.prepare("SELECT id FROM users WHERE email = 'anu@example.com'").first<{
      id: string
    }>())!.id
    const id = 'exp_stale000000000001'
    const old = new Date(Date.now() - 7 * 3_600_000).toISOString()
    await api.d1
      .prepare(
        "INSERT INTO exports (id, user_id, status, kind, event_id, created_at) VALUES (?, ?, 'preparing', 'album', ?, ?)",
      )
      .bind(id, user, eventId, old)
      .run()
    await api.env.MEDIA.put(`exports/${user}/${id}-1.zip`, 'x')
    await api.env.MEDIA.put(`exports/${user}/${id}-plan.json`, '[]')
    await cleanExports(api.env)
    expect(await exportFilesOf(id)).toEqual([])
    const row = await api.d1.prepare('SELECT status FROM exports WHERE id = ?').bind(id).first<{
      status: string
    }>()
    expect(row!.status).toBe('failed')
  })

  it(
    'removes the first files when the page is deleted before the last is made',
    { timeout: 120_000 },
    async () => {
      await api.d1.prepare("DELETE FROM exports WHERE kind = 'album'").run()
      expect((await anu.post(`/v1/events/${eventId}/album/download`)).status).toBe(202)
      const id = queued[0]!.exportId
      const rest: ExportMessage[] = []
      const send = api.env.EXPORTS!.send
      api.env.EXPORTS!.send = (async (m: ExportMessage) => void rest.push(m)) as unknown as typeof send
      await runQueue()
      api.env.EXPORTS!.send = send
      expect((await exportFilesOf(id)).length).toBeGreaterThan(0)
      // The page goes, and its download's row with it.
      await api.d1.prepare('DELETE FROM events WHERE id = ?').bind(eventId).run()
      queued.push(...rest)
      await runQueue()
      expect(await exportFilesOf(id)).toEqual([])
    },
  )
})
