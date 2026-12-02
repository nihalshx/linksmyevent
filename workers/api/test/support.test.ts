import { schema } from '@linksmyevent/db'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { APP, testApi } from './helpers'

/** Support messages from the website and the account (plan 2026-12-02-admin-support-and-data, Task 3). */

type Api = Awaited<ReturnType<typeof testApi>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
const SITE = 'http://localhost:4321'

const post = (body: unknown, headers: Record<string, string> = {}) =>
  api.app.request(
    'http://localhost:8787/v1/public/support',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7', ...headers },
      body: JSON.stringify(body),
    },
    api.env,
  )
const message = {
  name: 'Lakshmi N.',
  email: 'lakshmi@example.com',
  topic: 'help',
  message: 'The map for haldi opens the wrong place.',
  turnstileToken: 'ok',
}

beforeAll(async () => {
  api = await testApi({ verifyTurnstile: async (_s, token) => token === 'ok' })
  api.env.SITE_ORIGIN = SITE
})
afterAll(() => api.dispose())
afterEach(() => {
  delete api.env.TURNSTILE_SECRET_KEY
  delete api.env.SUPPORT_LIMITER
  vi.restoreAllMocks()
})

describe('the contact form on the website', () => {
  it('needs Turnstile when it is switched on', async () => {
    api.env.TURNSTILE_SECRET_KEY = 'secret'
    expect((await post({ ...message, turnstileToken: 'bad' })).status).toBe(403)
    expect((await post(message)).status).toBe(201)
  })

  it('stores the message for the support inbox', async () => {
    const res = await post({ ...message, email: ' Lakshmi@Example.com ' })
    expect(res.status).toBe(201)
    expect(await json(res)).toEqual({ ok: true, message: 'Thanks. We’ll reply within one working day.' })
    const rows = await api.db.select().from(schema.supportMessages).all()
    expect(rows.at(-1)).toMatchObject({
      name: 'Lakshmi N.',
      email: 'lakshmi@example.com',
      topic: 'help',
      status: 'open',
      source: 'website',
      userId: null,
    })
    expect(rows.at(-1)!.ipHash).not.toContain('203.0.113.7')
  })

  it('allows five a minute from one connection', async () => {
    let n = 0
    api.env.SUPPORT_LIMITER = { limit: async () => ({ success: ++n <= 5 }) }
    for (let i = 0; i < 5; i++) expect((await post(message)).status).toBe(201)
    const sixth = await post(message)
    expect(sixth.status).toBe(429)
    expect((await json(sixth)).error.code).toBe('too_many')
  })

  it('explains what is missing in plain words', async () => {
    const empty = await post({ ...message, message: '  ' })
    expect(empty.status).toBe(400)
    expect((await json(empty)).error.message).toBe('Please write your message.')
    expect((await post({ ...message, message: 'x'.repeat(4001) })).status).toBe(400)
    const email = await post({ ...message, email: 'not an email' })
    expect((await json(email)).error.message).toBe('Please check your email address.')
  })

  it('never logs the message, the name or the email', async () => {
    const log = vi.spyOn(console, 'log')
    const err = vi.spyOn(console, 'error')
    await post({ ...message, message: 'SECRET-WORDS-123' })
    await post({ ...message, email: 'bad' })
    const all = [...log.mock.calls, ...err.mock.calls].flat().map(String).join(' ')
    expect(all).not.toContain('SECRET-WORDS-123')
    expect(all).not.toContain('lakshmi@example.com')
    expect(all).not.toContain('Lakshmi N.')
  })
})

describe('the help form in the account', () => {
  it('sends with the account’s email and page, no Turnstile needed', async () => {
    const couple = await api.signIn('anu@example.com')
    const created = await json(
      await couple.post('/v1/events', { occasion: 'wedding', primary: 'Anu', mainDate: '2027-02-14' }),
    )
    // Turnstile on for the website's form; the signed-in form doesn't need it.
    api.env.TURNSTILE_SECRET_KEY = 'secret'
    const res = await couple.post('/v1/support', {
      topic: 'help',
      message: 'How do I add my brother as a helper?',
      eventId: created.event.id,
    })
    expect(res.status).toBe(201)
    const row = (await api.db.select().from(schema.supportMessages).all()).at(-1)!
    expect(row).toMatchObject({ email: 'anu@example.com', source: 'account', eventId: created.event.id })
    expect(row.userId).toMatch(/^usr_|^[A-Za-z0-9]/)
  })

  it('doesn’t attach someone else’s page', async () => {
    const other = await api.signIn('other@example.com')
    const anu = await api.signIn('anu@example.com')
    const mine = await json(
      await anu.post('/v1/events', { occasion: 'wedding', primary: 'Anu', mainDate: '2027-02-14' }),
    )
    await other.post('/v1/support', { topic: 'help', message: 'Hello', eventId: mine.event.id })
    expect((await api.db.select().from(schema.supportMessages).all()).at(-1)!.eventId).toBeNull()
  })

  it('needs to be signed in, from the account', async () => {
    const res = await api.app.request(
      'http://localhost:8787/v1/support',
      { method: 'POST', headers: { origin: APP, 'content-type': 'application/json' }, body: '{}' },
      api.env,
    )
    expect(res.status).toBe(401)
  })
})

describe('the contact form without JavaScript (Task 5)', () => {
  const form = (fields: Record<string, string>) =>
    api.app.request(
      'http://localhost:8787/v1/public/support',
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': '203.0.113.9' },
        body: new URLSearchParams(fields).toString(),
      },
      api.env,
    )
  it('goes back to the contact page, saying it was sent', async () => {
    const res = await form({
      name: 'Ravi',
      email: 'ravi@example.com',
      topic: 'other',
      message: 'Hello there',
    })
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe(`${SITE}/contact?sent=1`)
  })
  // A short code, never words: the page must not show text someone put in a link.
  it('or with what to fix, as a short code', async () => {
    const res = await form({ name: 'Ravi', email: 'ravi@example.com', topic: 'other', message: '' })
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe(`${SITE}/contact?error=form`)
  })
  it('says when the person check failed', async () => {
    api.env.TURNSTILE_SECRET_KEY = 'secret'
    const res = await form({ name: 'Ravi', email: 'ravi@example.com', topic: 'other', message: 'Hi' })
    api.env.TURNSTILE_SECRET_KEY = ''
    expect(res.headers.get('location')).toBe(`${SITE}/contact?error=check`)
  })
})

describe('the contact page’s script (another origin)', () => {
  const preflight = (origin: string) =>
    api.app.request(
      'http://localhost:8787/v1/public/support',
      {
        method: 'OPTIONS',
        headers: {
          origin,
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'content-type',
        },
      },
      api.env,
    )
  it('may post from the website', async () => {
    const res = await preflight(SITE)
    expect(res.headers.get('access-control-allow-origin')).toBe(SITE)
    expect(res.headers.get('access-control-allow-credentials')).toBeNull()
  })
  it('but not from anywhere else', async () => {
    const res = await preflight('https://evil.example')
    expect(res.headers.get('access-control-allow-origin')).toBeNull()
  })
})
