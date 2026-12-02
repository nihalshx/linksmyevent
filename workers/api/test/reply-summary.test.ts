import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Email } from '../src/email'
import { REPLY_SUMMARY_CRON, sendReplySummaries } from '../src/replies/summary'
import { testApi } from './helpers'

/** The 8 pm summary of replies (plan 2026-12-02-account-tools, Task 3). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any
const DAY = 24 * 60 * 60 * 1000

let api: Api
const pages: Record<string, { id: string; owner: string }> = {}

async function livePage(who: Client, owner: string, key: string) {
  const created = await json(
    await who.post('/v1/events', {
      occasion: 'wedding',
      primary: key,
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
  )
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
  await who.put(`/v1/events/${created.event.id}/content`, { content })
  expect((await who.post(`/v1/events/${created.event.id}/publish`)).status).toBe(200)
  pages[key] = { id: created.event.id, owner }
  return created.event.id as string
}

async function reply(eventId: string, name: string, attending: 'yes' | 'no', guestCount = 1) {
  const res = await api.app.request(
    `http://api/v1/public/events/${eventId}/rsvp`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.5' },
      body: JSON.stringify({ name, attending, guestCount }),
    },
    api.env,
  )
  expect(res.status).toBe(200)
}

beforeAll(async () => {
  api = await testApi()
  const anu = await api.signIn('anu@example.com')
  const meera = await api.signIn('meera@example.com')
  const a = await livePage(anu, 'anu@example.com', 'Anu')
  for (const [name, n] of [
    ['A1', 3],
    ['A2', 2],
    ['A3', 2],
    ['A4', 2],
    ['A5', 2],
  ] as const)
    await reply(a, name, 'yes', n)
  await reply(a, 'A6', 'no')
  // A reply from two days ago counts in the totals but isn't new today.
  await reply(a, 'A7', 'yes', 2)
  await api.d1
    .prepare("UPDATE rsvps SET updated_at = ? WHERE event_id = ? AND name = 'A7'")
    .bind(new Date(Date.now() - 2 * DAY).toISOString(), a)
    .run()

  await livePage(meera, 'meera@example.com', 'Quiet') // no replies at all
  const every = await livePage(meera, 'meera@example.com', 'Every')
  await meera.put(`/v1/events/${every}/reply-emails`, { mode: 'every', alsoTo: [] })
  const off = await livePage(meera, 'meera@example.com', 'Off')
  await meera.put(`/v1/events/${off}/reply-emails`, { mode: 'off', alsoTo: [] })
  const gone = await livePage(meera, 'meera@example.com', 'Gone')
  for (const id of [every, off, gone]) await reply(id, 'Guest', 'yes')
  await meera.post(`/v1/events/${gone}/unpublish`)
})
afterAll(() => api.dispose())

describe('the 8 pm summary', () => {
  it('runs at 8 pm India time', () => {
    expect(REPLY_SUMMARY_CRON).toBe('30 14 * * *')
  })

  it('goes only to pages with new replies today that chose "Once a day"', async () => {
    const sent: Email[] = []
    await sendReplySummaries(api.env, { sendEmail: async (_e, m) => void sent.push(m) })
    expect(sent.map((m) => [m.to, m.subject])).toEqual([['anu@example.com', '6 new replies today']])
    const text = sent[0]!.text
    expect(text).toContain('5 coming (11 people), 1 can’t come.')
    expect(text).toContain('Wedding: 13 coming')
    expect(text).toContain('/account/guests')
    expect(text).not.toMatch(/\bA[1-7]\b/)
  })
})
