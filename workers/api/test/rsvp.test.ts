import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addGuest, createEvent, ensurePersonalWorkspace, rsvpSummary, schema, type DB } from '@linksmyevent/db'
import { createTestD1 } from '@linksmyevent/db/testing'
import { writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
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

const reply = (body: Record<string, unknown>, id = eventId) =>
  app.request(
    `http://api/v1/public/events/${id}/rsvp`,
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

  it('does not take replies for pages that are not live', async () => {
    expect((await reply({ name: 'A', attending: 'yes' }, 'evt_doesnotexist')).status).toBe(404)
  })

  it('enforces the free plan’s 100 replies when the beta flag is off', async () => {
    await db.update(schema.featureFlags).set({ enabled: false })
    const rows = Array.from({ length: 100 }, (_, i) => ({
      id: `rsv_fill${String(i).padStart(4, '0')}`,
      eventId,
      name: `Guest ${i}`,
      attending: 'yes' as const,
      guestCount: 1,
    }))
    for (let i = 0; i < rows.length; i += 10) await db.insert(schema.rsvps).values(rows.slice(i, i + 10))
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
})

describe('a guest’s own link', () => {
  let token: string
  let guestId: string
  let otherToken: string
  let otherEventId: string
  const CHANGED = 'This link has changed. Ask the couple for their new link.'
  const lookup = (body: Record<string, unknown>, id = eventId) =>
    app.request(
      `http://api/v1/public/events/${id}/guest`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
        body: JSON.stringify(body),
      },
      env,
    )
  beforeAll(async () => {
    const g = await addGuest(db, eventId, { name: 'Anjali Nair', phone: '+919895012345' })
    token = g.token
    guestId = g.id
    await db.insert(schema.users).values({ id: 'usr_other0001', email: 'other@example.com', name: 'Other' })
    const ws = await ensurePersonalWorkspace(db, { id: 'usr_other0001' })
    otherEventId = (await createEvent(db, { workspaceId: ws, slug: 'other-couple', content: wedding })).id
    otherToken = (await addGuest(db, otherEventId, { name: 'Someone Else' })).token
  })

  it('greets the guest with only their name and earlier choices', async () => {
    await reply({
      name: 'Anjali',
      phone: '98950 12345',
      attending: 'yes',
      functions: ['fn_wedding001'],
      guestCount: 2,
      message: 'Can’t wait to see you both!',
    })
    const res = await lookup({ token, device: 'device-abc-1' })
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const text = await res.text()
    expect(text).not.toContain('9895012345')
    expect(text).not.toContain('Can’t wait')
    const body = JSON.parse(text)
    expect(Object.keys(body).sort()).toEqual(['name', 'reply'])
    expect(body.name).toBe('Anjali Nair')
    expect(Object.keys(body.reply).sort()).toEqual(['attending', 'food', 'functions', 'guestCount'])
    expect(body.reply).toMatchObject({ attending: 'yes', guestCount: 2 })
    expect(body.reply.functions).toContainEqual({ functionId: 'fn_wedding001', attending: true })
  })

  it('turns away unknown tokens, other events’ tokens and pages that are not live', async () => {
    for (const res of [
      await lookup({ token: 'unknown12345' }),
      await lookup({ token: otherToken }),
      await lookup({ token: otherToken }, otherEventId),
      await lookup({ token: '../../etc' }),
    ]) {
      expect(res.status).toBe(404)
      expect(await res.json()).toEqual({ error: { code: 'not_found', message: CHANGED } })
    }
  })

  it('updates the guest’s reply from their link and links it', async () => {
    const before = (await rsvpSummary(db, eventId)).replies
    const res = await reply({ name: 'Anjali Nair', attending: 'no', guestToken: token })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ updated: true })
    expect((await rsvpSummary(db, eventId)).replies).toBe(before)
    const row = (await db.select().from(schema.rsvps)).find((r) => r.guestId === guestId)
    expect(row).toMatchObject({ attending: 'no', phone: '+919895012345', name: 'Anjali Nair' })
  })

  it('saves a reply with an unknown token as a plain reply', async () => {
    const res = await reply({ name: 'Plain Paul', attending: 'no', guestToken: 'unknown12345' })
    expect(res.status).toBe(200)
    const row = (await db.select().from(schema.rsvps)).find((r) => r.name === 'Plain Paul')
    expect(row?.guestId).toBeNull()
  })

  it('lets a guest change their reply from their link when the free replies are full', async () => {
    await db.update(schema.featureFlags).set({ enabled: false })
    try {
      expect((await rsvpSummary(db, eventId)).replies).toBeGreaterThanOrEqual(100)
      const res = await reply({ name: 'Anjali Nair', attending: 'yes', functions: ['fn_wedding001'], guestToken: token })
      expect(res.status).toBe(200)
    } finally {
      await db.update(schema.featureFlags).set({ enabled: true })
    }
  })

  it('rate limits guest lookups', async () => {
    limiterAllows = false
    expect((await lookup({ token })).status).toBe(429)
  })
})
