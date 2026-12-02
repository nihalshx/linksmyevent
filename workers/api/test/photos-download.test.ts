import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { handleExportBatch, type ExportMessage } from '../src/data/export'
import { testApi } from './helpers'

/** Download all photos (plan 2026-12-02-account-tools, Task 6; board DownloadAll). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let owner: Client
let viewer: Client
let queued: ExportMessage[]
let eventId: string
let slug: string
let exportId: string

function batch(body: ExportMessage) {
  const msg = { id: 'm1', timestamp: new Date(), body, attempts: 1, acked: false }
  const message = { ...msg, ack: () => void (msg.acked = true), retry: () => {} }
  return { msg, batch: { queue: 'q', messages: [message] } as unknown as MessageBatch<ExportMessage> }
}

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

beforeAll(async () => {
  api = await testApi()
  queued = []
  api.env.EXPORTS = {
    send: async (m: ExportMessage) => void queued.push(m),
  } as unknown as Queue<ExportMessage>
  owner = await api.signIn('anu@example.com')
  const created = await json(
    await owner.post('/v1/events', {
      occasion: 'wedding',
      primary: 'Anu',
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
  )
  eventId = created.event.id
  slug = created.event.slug
  const ws = (await api.d1
    .prepare('SELECT workspace_id AS w FROM events WHERE id = ?')
    .bind(eventId)
    .first<{ w: string }>())!.w
  for (const [i, id] of ['med_dlphoto0001', 'med_dlphoto0002'].entries()) {
    const r2Key = `media/${ws}/${eventId}/${id}`
    for (const w of [400, 800, 1600]) await api.r2.put(`${r2Key}/${w}.webp`, new Uint8Array([w % 251, i]))
    await api.d1
      .prepare(
        "INSERT INTO media (id, workspace_id, event_id, r2_key, width, height, bytes, mime, created_at) VALUES (?, ?, ?, ?, 1600, 1067, 6, 'image/webp', ?)",
      )
      .bind(id, ws, eventId, r2Key, new Date(Date.now() + i).toISOString())
      .run()
  }
  await owner.post(`/v1/events/${eventId}/helpers`, { email: 'amma@example.com', role: 'viewer' })
  const mail = api.outbox.filter((m) => m.to === 'amma@example.com').at(-1)!
  const token = mail.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)![1]
  viewer = await api.signIn('amma@example.com')
  await viewer.post('/v1/invites/accept', { token })
})
afterAll(() => api.dispose())

describe('download all photos', () => {
  it('shows how many photos there are before anything is asked', async () => {
    const body = await json(await owner.get(`/v1/events/${eventId}/photos-download`))
    expect(body).toEqual({ export: null, photos: 2, email: 'anu@example.com' })
  })

  it('queues one job and answers that it is on its way', async () => {
    const res = await owner.post(`/v1/events/${eventId}/photos-download`)
    expect(res.status).toBe(202)
    const body = await json(res)
    expect(body.export.status).toBe('preparing')
    exportId = body.export.id
    expect(queued).toEqual([{ exportId }])
    expect((await owner.post(`/v1/events/${eventId}/photos-download`)).status).toBe(202)
    expect(queued).toHaveLength(1)
  })

  it('makes one ZIP of the full-size photos and emails a link to Photos', async () => {
    const { msg, batch: b } = batch({ exportId })
    const before = api.outbox.length
    await handleExportBatch(b, api.env, { sendEmail: async (_e, m) => void api.outbox.push(m) })
    expect(msg.acked).toBe(true)
    const body = await json(await owner.get(`/v1/events/${eventId}/photos-download`))
    expect(body.export).toMatchObject({ id: exportId, status: 'ready', size: expect.any(Number) })
    const mail = api.outbox.slice(before)
    expect(mail.map((m) => [m.to, m.subject])).toEqual([['anu@example.com', 'Your photos are ready']])
    expect(mail[0]!.text).toContain('/account/photos')

    const res = await owner.get(`/v1/me/exports/${exportId}/download`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toBe(`attachment; filename="${slug}-photos.zip"`)
    const zip = new Uint8Array(await res.arrayBuffer())
    expect(namesIn(zip)).toEqual([`${slug}-001.webp`, `${slug}-002.webp`])
  })

  it('stays out of Your data, and stays private', async () => {
    expect((await json(await owner.get('/v1/me/exports'))).export).toBeNull()
    expect((await viewer.post(`/v1/events/${eventId}/photos-download`)).status).toBe(404)
    expect((await viewer.get(`/v1/events/${eventId}/photos-download`)).status).toBe(404)
    expect((await viewer.get(`/v1/me/exports/${exportId}/download`)).status).toBe(404)
  })

  it('never blocks deleting the account, and takes a helper’s photo ZIP of the page with it', async () => {
    await owner.post(`/v1/events/${eventId}/helpers`, { email: 'ravi@example.com', role: 'editor' })
    const mail = api.outbox.filter((m) => m.to === 'ravi@example.com').at(-1)!
    const token = mail.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)![1]
    const ravi = await api.signIn('ravi@example.com')
    await ravi.post('/v1/invites/accept', { token })
    const asked = await json(await ravi.post(`/v1/events/${eventId}/photos-download`))
    const { batch: b } = batch({ exportId: asked.export.id })
    await handleExportBatch(b, api.env, { sendEmail: async () => {} })
    const helperZip = (await api.d1
      .prepare('SELECT r2_key AS k FROM exports WHERE id = ?')
      .bind(asked.export.id)
      .first<{ k: string }>())!.k
    expect(await api.r2.head(helperZip)).not.toBeNull()

    // Removed as a helper: the ZIP they asked for is no longer theirs to download; invited back, it is.
    expect((await ravi.get(`/v1/me/exports/${asked.export.id}/download`)).status).toBe(200)
    const raviId = (await api.d1
      .prepare('SELECT id FROM users WHERE email = ?')
      .bind('ravi@example.com')
      .first<{ id: string }>())!.id
    expect((await owner.del(`/v1/events/${eventId}/helpers/${raviId}`)).status).toBe(200)
    expect((await ravi.get(`/v1/me/exports/${asked.export.id}/download`)).status).toBe(404)

    const res = await owner.post('/v1/me/delete', { confirm: 'delete' })
    expect(res.status).toBe(200)
    expect(
      (await api.d1
        .prepare('SELECT count(*) AS n FROM exports WHERE id = ?')
        .bind(exportId)
        .first<{ n: number }>())!.n,
    ).toBe(0)
    expect(await api.r2.head(helperZip)).toBeNull()
  })
})
