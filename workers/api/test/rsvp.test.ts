import { FREE_REPLY_LIMIT } from '@linksmyevent/content'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createEvent, ensurePersonalWorkspace, rsvpSummary, schema, type DB } from '@linksmyevent/db'
import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

const wedding = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../packages/content/samples/wedding-5-functions.json'),
    'utf8',
  ),
)

let env: Env
let db: DB
let dispose: () => Promise<void>
let eventId: string
let turnstileAnswer = true
let limiterAllows = true
const app = createApp({ verifyTurnstile: async (_s, token) => turnstileAnswer && token === 'good-token' })

beforeAll(async () => {
  const t = await createTestD1()
  db = t.db
  dispose = t.dispose
  await db.insert(schema.users).values({ id: 'usr_couple0001', email: 'priya@example.com', name: 'Priya' })
  const workspaceId = await ensurePersonalWorkspace(db, { id: 'usr_couple0001' })
  eventId = (await createEvent(db, { workspaceId, slug: 'priya-rahul', content: wedding })).id
  const snapshot: PublishedSnapshot = {
    eventId,
    workspaceId,
    slug: 'priya-rahul',
    status: 'live',
    content: wedding,
    templateId: 'deluxe',
    templateVersion: '1.0.0',
    plan: 'free',
    publishedAt: new Date().toISOString(),
  }
  await writeSnapshot(t.kv, snapshot)
  await db.insert(schema.featureFlags).values({ key: 'beta_unlimited', enabled: true })
  env = {
    ENVIRONMENT: 'dev',
    APP_ORIGIN: 'http://localhost:5173',
    API_ORIGIN: 'http://localhost:8787',
    ADMIN_ORIGIN: 'http://localhost:5174',
    RENDER_ORIGIN: 'http://localhost:8788',
    EVENT_URL: 'http://{slug}.localhost:8788/',
    COOKIE_DOMAIN: '',
    DB: t.d1,
    KV: t.kv,
    MEDIA: {} as R2Bucket,
    BETTER_AUTH_SECRET: 'x'.repeat(40),
    TURNSTILE_SECRET_KEY: 'secret',
    IP_HASH_SALT: 'salt',
    RSVP_LIMITER: { limit: async () => ({ success: limiterAllows }) },
  }
})
afterAll(() => dispose())
beforeEach(() => {
  turnstileAnswer = true
  limiterAllows = true
})

const reply = (body: Record<string, unknown>, id = eventId, host = 'http://api') =>
  app.request(
    `${host}/v1/public/events/${id}/rsvp`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'cf-connecting-ip': '203.0.113.7',
        origin: 'https://priya-rahul.linksmyevent.com',
      },
      body: JSON.stringify({ turnstileToken: 'good-token', ...body }),
    },
    env,
  )

describe('public RSVP', () => {
  it('saves a reply per function and thanks the guest', async () => {
    const res = await reply({
      name: 'Lakshmi Iyer',
      phone: '98765 43210',
      attending: 'yes',
      functions: ['fn_sangeet001', 'fn_wedding001'],
      guestCount: 4,
      food: 'Vegetarian',
      message: 'So happy for you!',
    })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      ok: true,
      updated: false,
      message: 'Thank you, Lakshmi! Priya and Rahul can’t wait to see you.',
    })
    const s = await rsvpSummary(db, eventId)
    expect(s.coming).toBe(4)
    expect(s.perFunction.fn_sangeet001).toEqual({ coming: 4, notComing: 0 })
    expect(s.perFunction.fn_haldi0001).toEqual({ coming: 0, notComing: 1 })
    expect(s.food).toEqual({ Vegetarian: 4 })
  })

  it('stores the phone in E.164 and never the raw IP', async () => {
    const rows = await db.select().from(schema.rsvps).all()
    expect(rows[0]?.phone).toBe('+919876543210')
    expect(rows[0]?.ipHash).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(rows)).not.toContain('203.0.113.7')
  })

  it('updates the same guest’s reply instead of adding a second one', async () => {
    const res = await reply({ name: 'Lakshmi', phone: '+91 98765 43210', attending: 'no' })
    const body = (await res.json()) as { updated: boolean; message: string }
    expect(body.updated).toBe(true)
    expect(body.message).toBe('Your reply is updated. Thank you for letting Priya and Rahul know, Lakshmi.')
    const s = await rsvpSummary(db, eventId)
    expect(s.replies).toBe(1)
    expect(s.coming).toBe(0)
  })

  it('explains what is wrong in plain words', async () => {
    const res = await reply({ name: '', attending: 'yes' })
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'invalid', message: 'Please add your name.' } })
  })

  it('only accepts functions, guest counts and food from the page', async () => {
    expect((await reply({ name: 'A', attending: 'yes', functions: ['fn_other'] })).status).toBe(400)
    const tooMany = await reply({ name: 'A', attending: 'yes', functions: ['fn_wedding001'], guestCount: 9 })
    expect(await tooMany.json()).toMatchObject({
      error: { message: 'Up to 6 people per reply. Ask others to reply themselves.' },
    })
    const food = await reply({ name: 'A', attending: 'yes', functions: ['fn_wedding001'], food: 'Pizza' })
    expect(food.status).toBe(400)
    const none = await reply({ name: 'A', attending: 'yes', functions: [] })
    expect(await none.json()).toMatchObject({
      error: { message: 'Please choose at least one function you’re coming to.' },
    })
  })

  it('rejects spam without a valid Turnstile token', async () => {
    turnstileAnswer = false
    const res = await reply({ name: 'Bot', attending: 'yes', functions: ['fn_wedding001'] })
    expect(res.status).toBe(403)
    const noToken = await reply({
      name: 'Bot',
      attending: 'yes',
      functions: ['fn_wedding001'],
      turnstileToken: undefined,
    })
    expect(noToken.status).toBe(403)
  })

  it('rate limits by IP and event', async () => {
    limiterAllows = false
    expect((await reply({ name: 'Fast', attending: 'yes', functions: ['fn_wedding001'] })).status).toBe(429)
  })

  it('replies wait for the full invitation while the page is a save-the-date', async () => {
    const live = (await env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json'))!
    await writeSnapshot(env.KV, {
      ...live,
      content: {
        ...live.content,
        saveTheDate: { on: true, scratch: true, photoStrip: true, countdown: true },
      },
    })
    try {
      const res = await reply({ name: 'Lakshmi', attending: 'yes', functions: [] })
      expect(res.status).toBe(409)
      const body = (await res.json()) as { error: { code: string; message: string } }
      expect(body.error).toEqual({ code: 'not_open', message: 'Replies open with the full invitation.' })
    } finally {
      await writeSnapshot(env.KV, live)
    }
  })

  it('does not take replies for pages that are not live', async () => {
    expect((await reply({ name: 'A', attending: 'yes' }, 'evt_doesnotexist')).status).toBe(404)
  })

  it('takes the 50th reply on a Free page and refuses the 51st when the beta flag is off', async () => {
    await db.update(schema.featureFlags).set({ enabled: false })
    const already = (await db.select().from(schema.rsvps).all()).filter((r) => r.eventId === eventId).length
    const rows = Array.from({ length: FREE_REPLY_LIMIT - 1 - already }, (_, i) => ({
      id: `rsv_fill${String(i).padStart(4, '0')}`,
      eventId,
      name: `Guest ${i}`,
      attending: 'yes' as const,
      guestCount: 1,
    }))
    for (let i = 0; i < rows.length; i += 10) await db.insert(schema.rsvps).values(rows.slice(i, i + 10))
    expect(FREE_REPLY_LIMIT).toBe(50)
    const fiftieth = await reply({ name: 'Fiftieth', attending: 'yes', functions: ['fn_wedding001'] })
    expect(fiftieth.status).toBe(200)
    const res = await reply({ name: 'Late', attending: 'yes', functions: ['fn_wedding001'] })
    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({ error: { code: 'limit_reached' } })
    // a guest changing an existing reply is still fine
    expect(
      (await reply({ name: 'Lakshmi', phone: '9876543210', attending: 'yes', functions: ['fn_wedding001'] }))
        .status,
    ).toBe(200)
    await db.update(schema.featureFlags).set({ enabled: true })
  })

  it('takes only one of two replies that reach the last free place at the same moment', async () => {
    await db.update(schema.featureFlags).set({ enabled: false })
    await env.DB.prepare(`delete from rsvps where id = 'rsv_fill0000'`).run()
    const count = async () =>
      (await db.select().from(schema.rsvps).all()).filter((r) => r.eventId === eventId).length
    expect(await count()).toBe(FREE_REPLY_LIMIT - 1)
    const both = await Promise.all([
      reply({ name: 'Twin One', attending: 'yes', functions: ['fn_wedding001'] }),
      reply({ name: 'Twin Two', attending: 'yes', functions: ['fn_wedding001'] }),
    ])
    expect(both.map((r) => r.status).sort()).toEqual([200, 403])
    expect(await count()).toBe(FREE_REPLY_LIMIT)
    const answers = await env.DB.prepare(
      `select count(*) as n from rsvp_function_answers where rsvp_id not in (select id from rsvps)`,
    ).first<{ n: number }>()
    expect(answers?.n).toBe(0)
    await db.update(schema.featureFlags).set({ enabled: true })
  })
})

describe('after the day', () => {
  const setPage = (content: Record<string, unknown>) =>
    writeSnapshot(env.KV, {
      eventId,
      workspaceId: 'wsp_x',
      slug: 'priya-rahul',
      status: 'live',
      content: content as PublishedSnapshot['content'],
      templateId: 'deluxe',
      templateVersion: '1.0.0',
      plan: 'free',
      publishedAt: new Date().toISOString(),
    })
  const no = { name: 'Lakshmi Iyer', attending: 'no' }
  const std = { on: true, scratch: true, photoStrip: true, countdown: true }

  it('closes replies while the thank-you page is on, even with the save-the-date on too', async () => {
    const before = (await rsvpSummary(db, eventId)).replies
    await setPage({ ...wedding, thankYou: { on: true } })
    const res = await reply(no)
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({
      error: { code: 'closed', message: 'Replies are closed now. Thank you!' },
    })
    await setPage({ ...wedding, thankYou: { on: true }, saveTheDate: std })
    expect(((await (await reply(no)).json()) as any).error.code).toBe('closed')
    expect((await rsvpSummary(db, eventId)).replies).toEqual(before)
  })

  it('takes replies again after switching back', async () => {
    await setPage({ ...wedding, thankYou: { on: false } })
    expect((await reply(no)).status).toBe(200)
    await setPage(wedding)
  })
  it('takes replies for a password page only through the page, which checks the password', async () => {
    const snap = (await env.KV.get(kvKeys.published(eventId), 'json')) as PublishedSnapshot
    await writeSnapshot(env.KV, { ...snap, passwordHash: 'pbkdf2$x$y' })
    const direct = await reply(no)
    expect(direct.status).toBe(403)
    expect(((await direct.json()) as any).error.code).toBe('password')
    expect((await reply(no, eventId, 'https://api.internal')).status).toBe(200)
    await writeSnapshot(env.KV, snap)
  })
})
