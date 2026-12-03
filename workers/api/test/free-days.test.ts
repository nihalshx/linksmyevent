import { freeUntil } from '@linksmyevent/content'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Email } from '../src/email'
import { syncFreePages } from '../src/free/days'
import { testApi } from './helpers'

/** Free is open to guests for 30 days (plan 2026-12-03-photo-spots-free-built, Task 3; board FreeEnding). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any
const DAY = 24 * 60 * 60 * 1000

let api: Api
let owner: Client
let eventId: string
let secondId: string
let workspaceId: string
const sent: Email[] = []

const snapshot = (id = eventId) => api.kv.get<PublishedSnapshot>(kvKeys.published(id), 'json')
const view = async (id = eventId) => (await json(await owner.get(`/v1/events/${id}`))).event
const run = (sql: string, ...values: unknown[]) =>
  api.d1
    .prepare(sql)
    .bind(...values)
    .run()
const workspace = async () =>
  (await api.d1
    .prepare(
      'SELECT plan_id AS planId, free_started_at AS freeStartedAt, free_reminded AS freeReminded FROM workspaces WHERE id = ?',
    )
    .bind(workspaceId)
    .first<{ planId: string; freeStartedAt: string | null; freeReminded: number }>())!
const betaSwitch = (enabled: boolean) =>
  run("UPDATE feature_flags SET enabled = ? WHERE key = 'beta_unlimited'", enabled ? 1 : 0)
const daysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString()
/** Pretend the 30 days started this many days ago. */
const startedDaysAgo = (days: number, freeReminded = 0) =>
  run(
    'UPDATE workspaces SET free_started_at = ?, free_reminded = ? WHERE id = ?',
    daysAgo(days),
    freeReminded,
    workspaceId,
  )
const plan = (id: string) => run('UPDATE workspaces SET plan_id = ? WHERE id = ?', id, workspaceId)
const sync = async () => {
  sent.length = 0
  return syncFreePages(api.env, { sendEmail: async (_e, mail) => void sent.push(mail) }, new Date())
}
const reply = (id = eventId) =>
  api.app.request(
    `https://api.internal/v1/public/events/${id}/rsvp`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Lakshmi', attending: 'yes', functions: ['fn_wedding0001'] }),
    },
    api.env,
  )
const wish = (id = eventId) =>
  api.app.request(
    `https://api.internal/v1/public/events/${id}/wishes`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Lakshmi', message: 'Bless you both' }),
    },
    api.env,
  )

async function makePage(primary: string) {
  const created = await json(
    await owner.post('/v1/events', {
      occasion: 'wedding',
      primary,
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
  await owner.put(`/v1/events/${created.event.id}/content`, { content })
  return created.event.id as string
}
const publish = async (id = eventId) =>
  expect((await owner.post(`/v1/events/${id}/publish`)).status).toBe(200)

beforeAll(async () => {
  api = await testApi()
  owner = await api.signIn('anu@example.com')
  eventId = await makePage('Anu')
  secondId = await makePage('Asha')
  workspaceId = (await api.d1
    .prepare('SELECT workspace_id AS w FROM events WHERE id = ?')
    .bind(eventId)
    .first<{ w: string }>())!.w
})
afterAll(() => api.dispose())

describe('while every limit is off (the beta switch)', () => {
  it('a Free page has no end date', async () => {
    await publish()
    expect((await snapshot())!.freeUntil).toBeUndefined()
    expect((await workspace()).freeStartedAt).toBeNull()
    expect((await view()).free).toBeNull()
    expect(await sync()).toEqual({ paused: 0, reminded: 0 })
    expect((await snapshot())!.freeUntil).toBeUndefined()
    await owner.post(`/v1/events/${eventId}/unpublish`)
  })
})

describe('Free is open to guests for 30 days', () => {
  let until: string

  it('counts from the day the page first went live', async () => {
    await betaSwitch(false)
    const before = Date.now()
    await publish()
    const started = (await workspace()).freeStartedAt!
    expect(new Date(started).getTime()).toBeGreaterThanOrEqual(before)
    until = freeUntil(started)
    expect((await snapshot())!.freeUntil).toBe(until)
    expect((await view()).free).toEqual({ until, daysLeft: 30, paused: false })
  })

  it('does not start again when the page is published again, or for a second page', async () => {
    await startedDaysAgo(10)
    until = freeUntil((await workspace()).freeStartedAt!)
    await owner.post(`/v1/events/${eventId}/unpublish`)
    await publish()
    expect((await snapshot())!.freeUntil).toBe(until)
    await owner.post(`/v1/events/${eventId}/unpublish`)
    await publish(secondId)
    expect((await snapshot(secondId))!.freeUntil).toBe(until)
    expect((await view(secondId)).free.daysLeft).toBe(20)
    await owner.post(`/v1/events/${secondId}/unpublish`)
    await publish()
  })

  it('keeps the end date when a setting changes the live page', async () => {
    // (A password would do the same, but the password page comes with Plus and Pro.)
    expect((await owner.put(`/v1/events/${eventId}/settings`, { easyMode: true })).status).toBe(200)
    expect((await snapshot())!.content.settings.easyMode).toBe(true)
    expect((await snapshot())!.freeUntil).toBe(until)
  })

  it('emails the owner once 5 days before and once 1 day before, and says nothing guests typed', async () => {
    await startedDaysAgo(25.5)
    expect(await sync()).toEqual({ paused: 0, reminded: 1 })
    expect(sent).toHaveLength(1)
    expect(sent[0]!.to).toBe('anu@example.com')
    expect(sent[0]!.subject).toBe('Your page is open to guests for 5 more days')
    expect(sent[0]!.text).toContain('/pricing')
    expect(await sync()).toEqual({ paused: 0, reminded: 0 })
    expect(sent).toHaveLength(0)

    await run('UPDATE workspaces SET free_started_at = ? WHERE id = ?', daysAgo(29.5), workspaceId)
    expect(await sync()).toEqual({ paused: 0, reminded: 1 })
    expect(sent[0]!.subject).toBe('Your page is open to guests for 1 more day')
    expect(await sync()).toEqual({ paused: 0, reminded: 0 })
  })

  it('sends only the 1-day email when the 5-day one was missed', async () => {
    await startedDaysAgo(29.5)
    expect(await sync()).toEqual({ paused: 0, reminded: 1 })
    expect(sent[0]!.subject).toBe('Your page is open to guests for 1 more day')
  })

  it('is paused on day 31: guests’ replies and wishes are refused, the couple still sees their page', async () => {
    await startedDaysAgo(31, 1)
    expect(await sync()).toEqual({ paused: 1, reminded: 0 })
    expect(new Date((await snapshot())!.freeUntil!).getTime()).toBeLessThan(Date.now())
    const free = (await view()).free
    expect(free.paused).toBe(true)
    expect(free.daysLeft).toBe(0)
    for (const res of [await reply(), await wish()]) {
      expect(res.status).toBe(403)
      expect((await json(res)).error).toEqual({ code: 'paused', message: 'This invitation is paused.' })
    }
    expect((await owner.get(`/v1/events/${eventId}`)).status).toBe(200)
    expect((await api.d1.prepare('SELECT count(*) AS n FROM rsvps').first<{ n: number }>())!.n).toBe(0)
  })

  it('opens again at the next check once the account is on Plus', async () => {
    await plan('plus')
    expect((await view()).free).toBeNull()
    expect(await sync()).toEqual({ paused: 0, reminded: 0 })
    const snap = (await snapshot())!
    expect(snap.freeUntil).toBeUndefined()
    expect(snap.plan).toBe('plus')
    expect((await reply()).status).toBe(200)
  })

  it('pauses again when the account is back on Free, and opens when every limit is switched off', async () => {
    await plan('free')
    expect(await sync()).toEqual({ paused: 1, reminded: 0 })
    expect((await snapshot())!.plan).toBe('free')
    expect((await reply()).status).toBe(403)
    await betaSwitch(true)
    expect(await sync()).toEqual({ paused: 0, reminded: 0 })
    expect((await snapshot())!.freeUntil).toBeUndefined()
    expect((await view()).free).toBeNull()
  })

  it('starts the count at the check for a page that went live while every limit was off', async () => {
    await run('UPDATE workspaces SET free_started_at = NULL, free_reminded = 0 WHERE id = ?', workspaceId)
    await betaSwitch(false)
    expect(await sync()).toEqual({ paused: 0, reminded: 0 })
    const started = (await workspace()).freeStartedAt!
    expect(started).toBeTruthy()
    expect((await snapshot())!.freeUntil).toBe(freeUntil(started))
  })
})
