import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { statsSql } from '../src/routes/stats'
import { testApi } from './helpers'

/** Page stats (plan 2026-12-02-page-features, Task 9). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

const asked: { url: string; auth: string | null; sql: string }[] = []
let api: Api
let couple: Client
let eventId: string

beforeAll(async () => {
  api = await testApi({
    statsFetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const sql = String(init?.body ?? '')
      asked.push({ url: String(input), auth: new Headers(init?.headers).get('authorization'), sql })
      const data = sql.includes('GROUP BY day')
        ? [
            { day: '2027-01-01 00:00:00', visits: '10', people: '4' },
            { day: '2027-01-02 00:00:00', visits: '5', people: '3' },
          ]
        : [
            { source: 'whatsapp', visits: '12' },
            { source: 'direct', visits: '3' },
          ]
      return Response.json({ meta: [], data, rows: data.length })
    }) as typeof fetch,
  })
  couple = await api.signIn('stats@example.com')
  const created = await json(
    await couple.post('/v1/events', {
      occasion: 'wedding',
      primary: 'Anu',
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
  )
  eventId = created.event.id
  // Two guests on the list; one has replied.
  await couple.post(`/v1/events/${eventId}/guests`, { name: 'Lakshmi', phone: '+919900000001' })
  await couple.post(`/v1/events/${eventId}/guests`, { name: 'Ravi', phone: '+919900000002' })
  await api.db.insert(schema.rsvps).values({
    id: 'rsv_stats00001',
    eventId,
    name: 'Lakshmi',
    phone: '+919900000001',
    attending: 'yes',
    guestCount: 1,
  })
  // Someone not on the list replied from the page (one link for everyone).
  await api.db.insert(schema.rsvps).values({
    id: 'rsv_stats00002',
    eventId,
    name: 'Meera',
    attending: 'yes',
    guestCount: 2,
  })
})
afterAll(() => api.dispose())

describe('GET /v1/events/:id/stats', () => {
  it('without the token, says so and still gives the reply rate', async () => {
    const res = await couple.get(`/v1/events/${eventId}/stats?days=7`)
    expect(res.status).toBe(200)
    const body = await json(res)
    expect(body).toMatchObject({ available: false, visits: 0, people: 0, perDay: [], sources: [] })
    expect(body.replied).toEqual({ replied: 1, invited: 2, fromPage: 1 })
    expect(asked).toHaveLength(0)
  })

  it('with the token, counts come from Analytics Engine', async () => {
    api.env.CF_ACCOUNT_ID = 'acc123'
    api.env.CF_ANALYTICS_TOKEN = 'token-xyz'
    api.env.VISITS_DATASET = 'lme_visits_dev'
    try {
      const body = await json(await couple.get(`/v1/events/${eventId}/stats?days=14`))
      expect(asked).toHaveLength(2)
      for (const a of asked) {
        expect(a.url).toBe('https://api.cloudflare.com/client/v4/accounts/acc123/analytics_engine/sql')
        expect(a.auth).toBe('Bearer token-xyz')
        expect(a.sql).toContain(`index1 = '${eventId}'`)
        expect(a.sql).toContain("INTERVAL '14' DAY")
        expect(a.sql).toContain('FROM lme_visits_dev')
      }
      expect(body).toMatchObject({
        available: true,
        visits: 15,
        people: 7,
        perDay: [
          { day: '2027-01-01', visits: 10 },
          { day: '2027-01-02', visits: 5 },
        ],
        sources: [
          { source: 'whatsapp', visits: 12 },
          { source: 'direct', visits: 3 },
        ],
      })
    } finally {
      delete api.env.CF_ACCOUNT_ID
      delete api.env.CF_ANALYTICS_TOKEN
      asked.length = 0
    }
  })

  it('"All time" is the last 90 days', async () => {
    api.env.CF_ACCOUNT_ID = 'acc123'
    api.env.CF_ANALYTICS_TOKEN = 'token-xyz'
    try {
      await couple.get(`/v1/events/${eventId}/stats?days=all`)
      expect(asked[0]!.sql).toContain("INTERVAL '90' DAY")
    } finally {
      delete api.env.CF_ACCOUNT_ID
      delete api.env.CF_ANALYTICS_TOKEN
      asked.length = 0
    }
  })

  it('another couple cannot see them', async () => {
    const other = await api.signIn('other@example.com')
    expect((await other.get(`/v1/events/${eventId}/stats`)).status).toBe(404)
  })
})

describe('statsSql', () => {
  it('refuses a strange event id or dataset', () => {
    expect(() => statsSql('lme_visits', "evt_x' OR 1=1 --", 7)).toThrow()
    expect(() => statsSql('lme visits; DROP', 'evt_abcdefgh', 7)).toThrow()
    expect(statsSql('lme_visits', 'evt_abcdefgh', 7).perDay).toContain('FORMAT JSON')
  })
})
