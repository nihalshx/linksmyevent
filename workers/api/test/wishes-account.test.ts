import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** The couple chooses which wishes show (plan 2026-12-02-guest-extras, Task 3; board WishesInbox). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let couple: Client
let other: Client
let viewer: Client
let pageId: string
let otherPageId: string

async function newPage(who: Client, names: [string, string]) {
  const created = await json(
    await who.post('/v1/events', {
      occasion: 'wedding',
      primary: names[0],
      secondary: names[1],
      mainDate: '2027-02-14',
    }),
  )
  const content = created.event.content
  content.functions = [
    {
      id: 'fn_wedding0001',
      name: 'Wedding',
      startsAt: '2027-02-14T10:30:00+05:30',
      venueName: 'Bolgatty Palace',
      rsvpEnabled: true,
    },
  ]
  await who.put(`/v1/events/${created.event.id}/content`, { content })
  expect((await who.post(`/v1/events/${created.event.id}/publish`)).status).toBe(200)
  return created.event.id as string
}

async function guestWish(eventId: string, name: string, message: string) {
  const res = await api.app.request(
    `http://api/v1/public/events/${eventId}/wishes`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
      body: JSON.stringify({ name, message }),
    },
    api.env,
  )
  expect(res.status).toBe(201)
}

async function helper(email: string, role: 'editor' | 'viewer') {
  await couple.post(`/v1/events/${pageId}/helpers`, { email, role })
  const mail = api.outbox.filter((m) => m.to === email && m.text.includes('/account/join?t=')).at(-1)!
  const token = mail.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)![1]
  const client = await api.signIn(email)
  expect((await client.post('/v1/invites/accept', { token })).status).toBe(200)
  return client
}

const snapshotOf = (id: string) => api.kv.get<PublishedSnapshot>(kvKeys.published(id), 'json')
const list = async (who: Client, id = pageId) => json(await who.get(`/v1/events/${id}/wishes`))
const setStatus = (who: Client, wishId: string, status: string, id = pageId) =>
  who.post(`/v1/events/${id}/wishes/${wishId}`, { status })

beforeAll(async () => {
  api = await testApi()
  couple = await api.signIn('anu@example.com')
  other = await api.signIn('meera@example.com')
  pageId = await newPage(couple, ['Anu', 'Rahul'])
  otherPageId = await newPage(other, ['Meera', 'Joel'])
  await guestWish(pageId, 'Lakshmi Aunty', 'Wishing you a lifetime of laughter!')
  await guestWish(pageId, 'Ravi', 'Congratulations, both!')
  await guestWish(otherPageId, 'Sana', 'Lovely day')
  // Lakshmi wrote first (a minute apart, so the newest-first order is certain).
  await api.d1
    .prepare("UPDATE wishes SET created_at = ? WHERE name = 'Lakshmi Aunty'")
    .bind(new Date(Date.now() - 60_000).toISOString())
    .run()
  viewer = await helper('amma@example.com', 'viewer')
})
afterAll(() => api.dispose())

describe('the wishes inbox', () => {
  it('lists the page’s wishes, newest first, with counts', async () => {
    const body = await list(couple)
    expect(body.counts).toEqual({ new: 2, shown: 0, hidden: 0 })
    expect(body.wishes.map((w: { name: string }) => w.name)).toEqual(['Ravi', 'Lakshmi Aunty'])
    expect(body.wishes[0]).toEqual({
      id: expect.stringMatching(/^wsh_/),
      name: 'Ravi',
      message: 'Congratulations, both!',
      status: 'new',
      createdAt: expect.any(String),
    })
  })

  it('"Show it" puts the wish on the live page; "Hide" takes it off', async () => {
    const [ravi, lakshmi] = (await list(couple)).wishes
    const before = (await snapshotOf(pageId))!.publishedAt
    const res = await setStatus(couple, lakshmi.id, 'shown')
    expect(res.status).toBe(200)
    expect((await json(res)).counts).toEqual({ new: 1, shown: 1, hidden: 0 })
    const snap = (await snapshotOf(pageId))!
    expect(snap.wishes).toEqual([{ name: 'Lakshmi Aunty', message: 'Wishing you a lifetime of laughter!' }])
    expect(snap.publishedAt).not.toBe(before)

    await setStatus(couple, ravi.id, 'shown')
    expect((await snapshotOf(pageId))!.wishes!.map((w) => w.name)).toEqual(['Ravi', 'Lakshmi Aunty'])
    await setStatus(couple, ravi.id, 'hidden')
    expect((await snapshotOf(pageId))!.wishes).toEqual([
      { name: 'Lakshmi Aunty', message: 'Wishing you a lifetime of laughter!' },
    ])
    expect((await list(couple)).counts).toEqual({ new: 0, shown: 1, hidden: 1 })
  })

  it('publishing again keeps the shown wishes on the page', async () => {
    expect((await couple.post(`/v1/events/${pageId}/publish`)).status).toBe(200)
    expect((await snapshotOf(pageId))!.wishes).toEqual([
      { name: 'Lakshmi Aunty', message: 'Wishing you a lifetime of laughter!' },
    ])
  })

  it('only takes "shown" or "hidden"', async () => {
    const [w] = (await list(couple)).wishes
    expect((await setStatus(couple, w.id, 'new')).status).toBe(400)
  })
})

describe('who can change wishes', () => {
  it('a viewer sees the list but can’t change it', async () => {
    const body = await list(viewer)
    expect(body.wishes).toHaveLength(2)
    const res = await setStatus(viewer, body.wishes[0].id, 'shown')
    expect(res.status).toBe(403)
    expect((await list(couple)).counts).toEqual({ new: 0, shown: 1, hidden: 1 })
  })

  it('another couple’s wish gives 404, and nothing changes', async () => {
    const theirs = (await list(other, otherPageId)).wishes[0]
    expect((await setStatus(couple, theirs.id, 'shown')).status).toBe(404)
    expect((await setStatus(couple, theirs.id, 'shown', otherPageId)).status).toBe(404)
    expect((await couple.get(`/v1/events/${otherPageId}/wishes`)).status).toBe(404)
    expect((await list(other, otherPageId)).counts).toEqual({ new: 1, shown: 0, hidden: 0 })
    expect((await snapshotOf(otherPageId))!.wishes ?? []).toEqual([])
  })
})

// A guest can ask for their wish to be removed (privacy page, "For guests"): the couple deletes it for good.
describe('deleting a wish', () => {
  it('takes it off the page and out of the list for good', async () => {
    const lakshmi = (await list(couple)).wishes.find((w: { name: string }) => w.name === 'Lakshmi Aunty')
    expect((await snapshotOf(pageId))!.wishes!.map((w) => w.name)).toContain('Lakshmi Aunty')
    const res = await couple.del(`/v1/events/${pageId}/wishes/${lakshmi.id}`)
    expect(res.status).toBe(200)
    expect((await json(res)).counts).toEqual({ new: 0, shown: 0, hidden: 1 })
    expect((await list(couple)).wishes.map((w: { name: string }) => w.name)).toEqual(['Ravi'])
    expect((await snapshotOf(pageId))!.wishes).toEqual([])
    const left = await api.d1.prepare("SELECT count(*) AS n FROM wishes WHERE name = 'Lakshmi Aunty'").first()
    expect(left).toEqual({ n: 0 })
  })

  it('a viewer can’t delete, and another couple’s wish gives 404', async () => {
    const [ravi] = (await list(couple)).wishes
    expect((await viewer.del(`/v1/events/${pageId}/wishes/${ravi.id}`)).status).toBe(403)
    const theirs = (await list(other, otherPageId)).wishes[0]
    expect((await couple.del(`/v1/events/${pageId}/wishes/${theirs.id}`)).status).toBe(404)
    expect((await couple.del(`/v1/events/${otherPageId}/wishes/${theirs.id}`)).status).toBe(404)
    expect((await list(other, otherPageId)).wishes).toHaveLength(1)
    expect((await list(couple)).wishes).toHaveLength(1)
  })
})
