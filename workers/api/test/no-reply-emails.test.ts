import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { jobsDue } from '../src/schedule'
import { testApi } from './helpers'

/**
 * No emails about replies (owner, 28 Dec 2026): couples see their replies in the account, never by email. The
 * choice, its screen and the 8 pm summary are gone.
 */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let owner: Client
let eventId: string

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
})
afterAll(() => api.dispose())

describe('no emails about replies', () => {
  it('saves a guest’s reply and emails nobody', async () => {
    const before = api.outbox.length
    const res = await api.app.request(
      `http://api/v1/public/events/${eventId}/rsvp`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.5' },
        body: JSON.stringify({ name: 'Lakshmi Iyer', attending: 'yes', guestCount: 3 }),
      },
      api.env,
    )
    expect(res.status).toBe(200)
    expect(api.outbox.length).toBe(before)
    const saved = await api.d1
      .prepare('SELECT count(*) AS n FROM rsvps WHERE event_id = ?')
      .bind(eventId)
      .first<{ n: number }>()
    expect(saved!.n).toBe(1)
  })

  it('has no choice to read or save', async () => {
    expect((await owner.get(`/v1/events/${eventId}/reply-emails`)).status).toBe(404)
    expect(
      (await owner.put(`/v1/events/${eventId}/reply-emails`, { mode: 'every', alsoTo: [] })).status,
    ).toBe(404)
  })

  it('keeps nothing about it in the database', async () => {
    const table = await api.d1
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reply_emails'")
      .first()
    expect(table).toBeNull()
  })

  it('runs no summary at 8 pm: that tick only looks after Free’s days', () => {
    expect(jobsDue(Date.parse('2026-12-03T14:30:00Z'))).toEqual(['free'])
  })
})
