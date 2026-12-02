import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** Emails about replies (plan 2026-12-02-account-tools, Task 2; board ReplyEmails). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let owner: Client
let editor: Client
let viewer: Client
let eventId: string
let editorId: string

async function helper(email: string, role: 'editor' | 'viewer') {
  await owner.post(`/v1/events/${eventId}/helpers`, { email, role })
  const mail = api.outbox.filter((m) => m.to === email && m.text.includes('/account/join?t=')).at(-1)!
  const token = mail.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)![1]
  const client = await api.signIn(email)
  expect((await client.post('/v1/invites/accept', { token })).status).toBe(200)
  return client
}
const userId = async (email: string) =>
  (await api.d1.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>())!.id
const replies = async () =>
  (await api.d1
    .prepare('SELECT count(*) AS n FROM rsvps WHERE event_id = ?')
    .bind(eventId)
    .first<{ n: number }>())!.n

/** A guest replies on the page; returns the reply emails it sent. */
async function reply(body: Record<string, unknown>) {
  const before = api.outbox.length
  const res = await api.app.request(
    `http://api/v1/public/events/${eventId}/rsvp`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.5' },
      body: JSON.stringify(body),
    },
    api.env,
  )
  expect(res.status).toBe(200)
  return api.outbox.slice(before).filter((m) => m.subject.startsWith('New reply'))
}
const coming = { name: 'Lakshmi Iyer', attending: 'yes', guestCount: 3, message: 'Secret note for you' }

beforeAll(async () => {
  api = await testApi()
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
  const content = created.event.content
  content.functions = [
    {
      id: 'fn_wedding0001',
      name: 'Wedding',
      startsAt: '2027-02-14T10:30:00+05:30',
      venueName: 'Bolgatty',
      rsvpEnabled: true,
    },
  ]
  await owner.put(`/v1/events/${eventId}/content`, { content })
  expect((await owner.post(`/v1/events/${eventId}/publish`)).status).toBe(200)
  editor = await helper('ravi@example.com', 'editor')
  viewer = await helper('amma@example.com', 'viewer')
  editorId = await userId('ravi@example.com')
})
afterAll(() => api.dispose())

describe('emails about replies', () => {
  it('starts as once a day, to the owner, with the helpers to choose from', async () => {
    const res = await owner.get(`/v1/events/${eventId}/reply-emails`)
    expect(res.status).toBe(200)
    const body = await json(res)
    expect(body).toMatchObject({ mode: 'daily', alsoTo: [], to: 'anu@example.com' })
    expect(body.helpers.map((h: { email: string }) => h.email).sort()).toEqual([
      'amma@example.com',
      'ravi@example.com',
    ])
    expect(await reply(coming)).toEqual([])
  })

  it('is the owner’s choice only', async () => {
    for (const who of [editor, viewer]) {
      expect(
        (await who.put(`/v1/events/${eventId}/reply-emails`, { mode: 'every', alsoTo: [] })).status,
      ).toBe(403)
      expect((await who.get(`/v1/events/${eventId}/reply-emails`)).status).toBe(403)
    }
    expect((await json(await owner.get(`/v1/events/${eventId}/reply-emails`))).mode).toBe('daily')
    const other = await api.signIn('other@example.com')
    expect((await other.get(`/v1/events/${eventId}/reply-emails`)).status).toBe(404)
    expect(
      (await owner.put(`/v1/events/${eventId}/reply-emails`, { mode: 'hourly', alsoTo: [] })).status,
    ).toBe(400)
  })

  it('"Every reply" emails the owner and the chosen helper, with counts and no names', async () => {
    const res = await owner.put(`/v1/events/${eventId}/reply-emails`, {
      mode: 'every',
      alsoTo: [editorId, 'usr_nobody'],
    })
    expect(res.status).toBe(200)
    expect((await json(res)).alsoTo).toEqual([editorId])
    const sent = await reply({ ...coming, name: 'Lakshmi Menon' })
    expect(sent.map((m) => m.to).sort()).toEqual(['anu@example.com', 'ravi@example.com'])
    const text = sent[0]!.text
    expect(sent[0]!.subject).toBe('New reply: Anu & Rahul’s wedding')
    expect(text).toContain('Someone replied: coming (3 people).')
    expect(text).toContain('So far: 2 coming (6 people), 0 can’t come.')
    expect(text).toContain('Wedding: 6 coming')
    expect(text).toContain('/account/guests')
    expect(text).not.toMatch(/Lakshmi|Secret note/)
    expect(sent[0]!.html).not.toMatch(/Lakshmi|Secret note/)
  })

  it('stops after 20 a day; the reply is still saved', async () => {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
    await api.kv.put(`reply-mails:${eventId}:${day}`, '20')
    const before = await replies()
    expect(await reply({ ...coming, name: 'Joe' })).toEqual([])
    expect(await replies()).toBe(before + 1)
    await api.kv.delete(`reply-mails:${eventId}:${day}`)
  })

  it('a helper who was removed gets no more emails', async () => {
    expect((await owner.del(`/v1/events/${eventId}/helpers/${editorId}`)).status).toBe(200)
    const sent = await reply({ ...coming, name: 'Sana', attending: 'no' })
    expect(sent.map((m) => m.to)).toEqual(['anu@example.com'])
    expect(sent[0]!.text).toContain('Someone replied: can’t come.')
  })

  it('"No emails" sends nothing', async () => {
    await owner.put(`/v1/events/${eventId}/reply-emails`, { mode: 'off', alsoTo: [] })
    expect(await reply({ ...coming, name: 'Meera' })).toEqual([])
  })
})
