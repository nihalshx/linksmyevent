import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** Copy a page (plan 2026-12-02-account-tools, Task 4; board CopyPage). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any
const WIDTHS = [400, 800, 1600]

let api: Api
let owner: Client
let fromId: string
let workspaceId: string

/** A photo with its three files in storage (or none, when `files` is false). */
async function photo(id: string, files = true) {
  const r2Key = `media/${workspaceId}/${fromId}/${id}`
  if (files)
    for (const w of WIDTHS)
      await api.r2.put(`${r2Key}/${w}.webp`, new Uint8Array([w % 251, 1, 2, 3]), {
        httpMetadata: { contentType: 'image/webp' },
      })
  await api.d1
    .prepare(
      "INSERT INTO media (id, workspace_id, event_id, r2_key, width, height, bytes, mime, created_at) VALUES (?, ?, ?, ?, 1600, 1067, 12, 'image/webp', ?)",
    )
    .bind(id, workspaceId, fromId, r2Key, new Date().toISOString())
    .run()
  return { id, w: 1600, h: 1067 }
}
const copy = (body: Record<string, unknown>, who: Client = owner, id = fromId) =>
  who.post(`/v1/events/${id}/copy`, {
    occasion: 'wedding',
    design: true,
    guests: true,
    photos: false,
    ...body,
  })

beforeAll(async () => {
  api = await testApi()
  owner = await api.signIn('anu@example.com')
  const created = await json(
    await owner.post('/v1/events', {
      occasion: 'engagement',
      primary: 'Anu',
      secondary: 'Rahul',
      mainDate: '2027-01-12',
    }),
  )
  fromId = created.event.id
  workspaceId = (await api.d1
    .prepare('SELECT workspace_id AS w FROM events WHERE id = ?')
    .bind(fromId)
    .first<{ w: string }>())!.w
  const content = created.event.content
  content.functions = [
    {
      id: 'fn_ring0000001',
      name: 'Ring ceremony',
      startsAt: '2027-01-12T18:00:00+05:30',
      venueName: 'Kochi',
      rsvpEnabled: true,
    },
  ]
  content.look = { templateId: 'deluxe', palette: 'night' }
  const [a, b, gone] = [
    await photo('med_copyphoto01'),
    await photo('med_copyphoto02'),
    await photo('med_copyphoto03', false),
  ]
  content.album = { ...content.album, photos: [a, b, gone] }
  content.cover = { ...content.cover, photo: a }
  expect((await owner.put(`/v1/events/${fromId}/content`, { content })).status).toBe(200)
  await owner.post(`/v1/events/${fromId}/guests`, {
    name: 'Lakshmi Iyer',
    phone: '+919900000001',
    group: 'Bride’s side',
  })
  await owner.post(`/v1/events/${fromId}/guests`, { name: 'Joel', partySize: 3 })
  expect((await owner.post(`/v1/events/${fromId}/publish`)).status).toBe(200)
  const res = await api.app.request(
    `http://api/v1/public/events/${fromId}/rsvp`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.5' },
      body: JSON.stringify({ name: 'Lakshmi Iyer', phone: '+919900000001', attending: 'yes' }),
    },
    api.env,
  )
  expect(res.status).toBe(200)
})
afterAll(() => api.dispose())

describe('copy a page', () => {
  it('makes a new draft for the wedding with the words, functions, design and guests, but no replies', async () => {
    const res = await copy({})
    expect(res.status).toBe(201)
    const { event } = await json(res)
    expect(event.id).not.toBe(fromId)
    expect(event.status).toBe('draft')
    expect(event.slug).not.toBe((await json(await owner.get(`/v1/events/${fromId}`))).event.slug)
    expect(event.title).toBe('Anu & Rahul’s wedding')
    expect(event.content.occasion).toBe('wedding')
    expect(event.content.look).toEqual({ templateId: 'deluxe', palette: 'night' })
    expect(event.content.functions.map((f: { name: string }) => f.name)).toEqual(['Ring ceremony'])
    expect(event.content.functions[0].id).not.toBe('fn_ring0000001')
    expect(event.content.album.photos).toEqual([])
    expect(event.content.cover.photo).toBeUndefined()

    const guests = await json(await owner.get(`/v1/events/${event.id}/guests`))
    expect(guests.guests.map((g: { name: string }) => g.name).sort()).toEqual(['Joel', 'Lakshmi Iyer'])
    expect(guests.groups).toEqual(['Bride’s side'])
    expect(guests.summary.replies).toBe(0)
    expect(guests.fromPage).toEqual([])
  })

  it('copies the photos’ files to the new page, leaving out one that is missing', async () => {
    const { event } = await json(await copy({ photos: true }))
    const ids = event.content.album.photos.map((p: { id: string }) => p.id)
    expect(ids).toHaveLength(2)
    for (const id of ids) {
      expect(id).toMatch(/^med_/)
      expect(['med_copyphoto01', 'med_copyphoto02']).not.toContain(id)
      for (const w of WIDTHS)
        expect(await api.r2.head(`media/${workspaceId}/${event.id}/${id}/${w}.webp`)).not.toBeNull()
    }
    expect(event.content.cover.photo.id).toBe(ids[0])
    const rows = (await api.d1.prepare('SELECT id FROM media WHERE event_id = ?').bind(event.id).all())
      .results
    expect(rows.map((r) => r.id).sort()).toEqual([...ids].sort())
  })

  it('on the free plan, a copy with too many photos is refused and leaves nothing behind', async () => {
    await api.d1.prepare("UPDATE feature_flags SET enabled = 0 WHERE key = 'beta_unlimited'").run()
    const now = new Date().toISOString()
    await api.d1
      .prepare(
        `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 99)
         INSERT INTO media (id, workspace_id, r2_key, width, height, bytes, mime, created_at)
         SELECT printf('med_filler%06d', i), ?, 'x', 1, 1, 1, 'image/webp', ? FROM n`,
      )
      .bind(workspaceId, now)
      .run()
    const count = async () =>
      (await api.d1.prepare('SELECT count(*) AS n FROM events').first<{ n: number }>())!.n
    const before = await count()
    const res = await copy({ photos: true })
    expect(res.status).toBe(403)
    expect((await json(res)).error.message).toBe('The free plan holds 100 photos. Copy without photos.')
    expect(await count()).toBe(before)
    await api.d1.prepare("DELETE FROM media WHERE id LIKE 'med_filler%'").run()
    await api.d1.prepare("UPDATE feature_flags SET enabled = 1 WHERE key = 'beta_unlimited'").run()
  })

  it('starts with the occasion’s design when asked', async () => {
    const { event } = await json(await copy({ design: false, guests: false }))
    expect(event.content.look.templateId).toBe('starter')
    expect((await json(await owner.get(`/v1/events/${event.id}/guests`))).guests).toEqual([])
  })

  it('is the owner’s alone', async () => {
    await owner.post(`/v1/events/${fromId}/helpers`, { email: 'ravi@example.com', role: 'editor' })
    const mail = api.outbox.filter((m) => m.to === 'ravi@example.com').at(-1)!
    const token = mail.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)![1]
    const ravi = await api.signIn('ravi@example.com')
    await ravi.post('/v1/invites/accept', { token })
    const before = (await api.d1.prepare('SELECT count(*) AS n FROM events').first<{ n: number }>())!.n
    expect((await copy({}, ravi)).status).toBe(403)
    expect((await copy({}, await api.signIn('meera@example.com'))).status).toBe(404)
    expect((await copy({ occasion: 'reception' })).status).toBe(400)
    expect((await api.d1.prepare('SELECT count(*) AS n FROM events').first<{ n: number }>())!.n).toBe(before)
  })
})
