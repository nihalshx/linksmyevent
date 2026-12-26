import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createEvent, ensurePersonalWorkspace, schema, type DB } from '@linksmyevent/db'
import { createTestD1 } from '@linksmyevent/db/testing'
import { writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

/** Guests leave wishes (plan 2026-12-02-guest-extras, Task 2). */

const wedding = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../packages/content/samples/wedding-5-functions.json'),
    'utf8',
  ),
)

let env: Env
let db: DB
let d1: D1Database
let kv: KVNamespace
let dispose: () => Promise<void>
let workspaceId: string
let eventId: string
let turnstileAnswer = true
let limiterAllows = true
const app = createApp({ verifyTurnstile: async (_s, token) => turnstileAnswer && token === 'good-token' })

const snapshotFor = (id: string, slug: string, over: Partial<PublishedSnapshot> = {}): PublishedSnapshot => ({
  eventId: id,
  workspaceId,
  slug,
  status: 'live',
  content: wedding,
  templateId: 'midnight-lace',
  templateVersion: '1.0.0',
  plan: 'free',
  publishedAt: new Date().toISOString(),
  ...over,
})

beforeAll(async () => {
  const t = await createTestD1()
  db = t.db
  d1 = t.d1
  kv = t.kv
  dispose = t.dispose
  await db.insert(schema.users).values({ id: 'usr_couple0001', email: 'priya@example.com', name: 'Priya' })
  workspaceId = await ensurePersonalWorkspace(db, { id: 'usr_couple0001' })
  eventId = (await createEvent(db, { workspaceId, slug: 'priya-rahul', content: wedding })).id
  await writeSnapshot(kv, snapshotFor(eventId, 'priya-rahul'))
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
    WISH_LIMITER: { limit: async () => ({ success: limiterAllows }) },
  }
})
afterAll(() => dispose())
beforeEach(() => {
  turnstileAnswer = true
  limiterAllows = true
})

const wish = (body: Record<string, unknown>, id = eventId, host = 'http://api') =>
  app.request(
    `${host}/v1/public/events/${id}/wishes`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7' },
      body: JSON.stringify({ turnstileToken: 'good-token', ...body }),
    },
    env,
  )
const json = async (res: Response) => (await res.json()) as any
const wishesOf = async (id = eventId) =>
  (await d1.prepare('SELECT * FROM wishes WHERE event_id = ?').bind(id).all<Record<string, unknown>>())
    .results

describe('a guest leaves a wish', () => {
  const logged: string[] = []
  afterEach(() => vi.restoreAllMocks())

  it('is stored as new, and the answer names the couple', async () => {
    for (const k of ['log', 'info', 'warn', 'error', 'debug'] as const)
      vi.spyOn(console, k).mockImplementation((...a: unknown[]) => void logged.push(a.map(String).join(' ')))
    const res = await wish({ name: ' Lakshmi Aunty ', message: 'Wishing you a lifetime of laughter!' })
    expect(res.status).toBe(201)
    expect(await json(res)).toEqual({
      ok: true,
      message: 'Thank you! Priya and Rahul will see your wish first.',
    })
    const rows = await wishesOf()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      name: 'Lakshmi Aunty',
      message: 'Wishing you a lifetime of laughter!',
      status: 'new',
    })
    expect(String(rows[0]!.id)).toMatch(/^wsh_/)
    expect(rows[0]!.ip_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(logged.join('\n')).not.toMatch(/Lakshmi|laughter/)
  })

  it('names just the one person when there is no second name', async () => {
    const solo = (await createEvent(db, { workspaceId, slug: 'asha-70', content: wedding })).id
    const people = { ...wedding.people, primary: 'Asha', secondary: undefined }
    await writeSnapshot(kv, snapshotFor(solo, 'asha-70', { content: { ...wedding, people } }))
    const res = await wish({ name: 'Ravi', message: 'Happy birthday!' }, solo)
    expect(res.status).toBe(201)
    expect((await json(res)).message).toBe('Thank you! Asha will see your wish first.')
  })

  it('keeps markup and emoji as text', async () => {
    const res = await wish({ name: 'Joe', message: '<script>alert(1)</script> 🎉' })
    expect(res.status).toBe(201)
    expect((await wishesOf()).at(-1)!.message).toBe('<script>alert(1)</script> 🎉')
  })

  it('says what to fix in plain words', async () => {
    const before = (await wishesOf()).length
    const blank = await wish({ name: '   ', message: 'Hi' })
    expect(blank.status).toBe(400)
    expect((await json(blank)).error.message).toBe('Please add your name.')
    const long = await wish({ name: 'Joe', message: 'x'.repeat(301) })
    expect(long.status).toBe(400)
    expect((await json(long)).error.message).toBe('Please keep your wish under 300 letters.')
    expect((await wishesOf()).length).toBe(before)
  })

  it('needs the person check when Turnstile is on', async () => {
    const res = await wish({ name: 'Joe', message: 'Hi', turnstileToken: undefined })
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('turnstile_failed')
  })

  it('slows down a sixth wish in a minute', async () => {
    limiterAllows = false
    const res = await wish({ name: 'Joe', message: 'Hi' })
    expect(res.status).toBe(429)
    expect((await json(res)).error.message).toBe(
      'Too many wishes from this connection. Please wait a minute.',
    )
  })
})

describe('pages that aren’t taking wishes', () => {
  it('refuses a taken-down page, wishes turned off, or an unknown page; nothing is stored', async () => {
    const down = (await createEvent(db, { workspaceId, slug: 'down-page', content: wedding })).id
    await writeSnapshot(kv, snapshotFor(down, 'down-page', { status: 'taken_down' }))
    const off = (await createEvent(db, { workspaceId, slug: 'quiet-page', content: wedding })).id
    const quiet = { ...wedding, settings: { ...wedding.settings, wishes: false } }
    await writeSnapshot(kv, snapshotFor(off, 'quiet-page', { content: quiet }))
    for (const id of [down, off, 'evt_nosuchpage01']) {
      const res = await wish({ name: 'Joe', message: 'Hi' }, id)
      expect(res.status).toBe(404)
      expect((await json(res)).error.message).toBe('This page isn’t taking wishes.')
      expect(await wishesOf(id)).toHaveLength(0)
    }
  })

  it('takes at most 1000 wishes for a page', async () => {
    const full = (await createEvent(db, { workspaceId, slug: 'full-page', content: wedding })).id
    await writeSnapshot(kv, snapshotFor(full, 'full-page'))
    // One statement makes the thousand wishes (a batch of 1000 is slow in the test database).
    await d1
      .prepare(
        `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1000)
         INSERT INTO wishes (id, event_id, name, message, status, created_at)
         SELECT printf('wsh_fill%08d', i), ?, 'A', 'B', 'new', ? FROM n`,
      )
      .bind(full, new Date().toISOString())
      .run()
    const res = await wish({ name: 'Joe', message: 'Hi' }, full)
    expect(res.status).toBe(409)
    expect((await json(res)).error.message).toBe('This page has all the wishes it can take.')
    expect(await wishesOf(full)).toHaveLength(1000)
  })
})

describe('a page with a password', () => {
  it('takes wishes only through the page, which checks the password', async () => {
    const id = (await createEvent(db, { workspaceId, slug: 'locked-page', content: wedding })).id
    await writeSnapshot(kv, snapshotFor(id, 'locked-page', { passwordHash: 'pbkdf2$x$y' }))
    const body = { name: 'Lakshmi', message: 'Wishing you both every happiness.' }
    const direct = await wish(body, id)
    expect(direct.status).toBe(403)
    expect((await json(direct)).error.code).toBe('password')
    expect((await wish(body, id, 'https://api.internal')).status).toBe(201)
  })
})
