import { createTestD1 } from '@linksmyevent/db/testing'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { cookiePrefix } from '../src/auth'
import type { Email } from '../src/email'
import type { Env } from '../src/env'

const APP = 'http://localhost:5173'
let env: Env
let dispose: () => Promise<void>
const outbox: Email[] = []
const app = createApp({ sendEmail: async (_env, email) => void outbox.push(email) })

beforeAll(async () => {
  const t = await createTestD1()
  dispose = t.dispose
  env = {
    ENVIRONMENT: 'dev',
    APP_ORIGIN: APP,
    API_ORIGIN: 'http://localhost:8787',
    ADMIN_ORIGIN: 'http://localhost:5174',
    RENDER_ORIGIN: 'http://localhost:8788',
    EVENT_URL: 'http://{slug}.localhost:8788/',
    COOKIE_DOMAIN: '',
    DB: t.d1,
    KV: t.kv,
    MEDIA: {} as R2Bucket,
    BETTER_AUTH_SECRET: 'test-secret-that-is-long-enough-for-better-auth',
  }
})
afterAll(() => dispose())

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(
    `http://localhost:8787${path}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: APP, ...headers },
      body: JSON.stringify(body),
    },
    env,
  )
const get = (path: string, cookie?: string) =>
  app.request(
    `http://localhost:8787${path}`,
    { headers: { origin: APP, ...(cookie ? { cookie } : {}) } },
    env,
  )

function cookieFrom(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
}
const lastCode = () =>
  outbox
    .at(-1)
    ?.text.match(/(\d{3}) (\d{3})/)
    ?.slice(1)
    .join('') ?? ''

describe('email code sign-in', () => {
  let cookie = ''

  it('emails a 6-digit code', async () => {
    const res = await post('/v1/auth/email-otp/send-verification-otp', {
      email: 'priya@example.com',
      type: 'sign-in',
    })
    expect(res.status).toBe(200)
    expect(outbox).toHaveLength(1)
    expect(outbox[0]?.to).toBe('priya@example.com')
    expect(lastCode()).toMatch(/^\d{6}$/)
    expect(outbox[0]?.text).toContain('10 minutes')
  })

  it('signs in with the code, creates the user and a personal workspace', async () => {
    const res = await post('/v1/auth/sign-in/email-otp', { email: 'priya@example.com', otp: lastCode() })
    expect(res.status).toBe(200)
    cookie = cookieFrom(res)
    expect(cookie).toContain('lme.session_token=')
    const setCookie = res.headers.getSetCookie().join('\n')
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=Lax/i)

    const me = await get('/v1/me', cookie)
    expect(me.status).toBe(200)
    const body = (await me.json()) as {
      user: { id: string; email: string }
      workspaces: { kind: string; role: string }[]
    }
    expect(body.user.email).toBe('priya@example.com')
    expect(body.user.id).toMatch(/^usr_/)
    expect(body.workspaces).toMatchObject([{ kind: 'personal', role: 'owner' }])
  })

  it('keeps the session across requests (a page refresh)', async () => {
    expect((await get('/v1/me', cookie)).status).toBe(200)
    expect((await get('/v1/me', cookie)).status).toBe(200)
  })

  it('does not create a second workspace on the next sign-in', async () => {
    await post('/v1/auth/email-otp/send-verification-otp', { email: 'priya@example.com', type: 'sign-in' })
    const res = await post('/v1/auth/sign-in/email-otp', { email: 'priya@example.com', otp: lastCode() })
    const me = (await (await get('/v1/me', cookieFrom(res))).json()) as { workspaces: unknown[] }
    expect(me.workspaces).toHaveLength(1)
  })

  it('signs out', async () => {
    const res = await post('/v1/auth/sign-out', {}, { cookie })
    expect(res.status).toBe(200)
    const me = await get('/v1/me', cookie)
    expect(me.status).toBe(401)
    expect(await me.json()).toEqual({ error: { code: 'signed_out', message: 'Please sign in again.' } })
  })

  it('stops accepting a code after 5 wrong tries', async () => {
    await post('/v1/auth/email-otp/send-verification-otp', { email: 'rahul@example.com', type: 'sign-in' })
    const right = lastCode()
    const wrong = right === '000000' ? '111111' : '000000'
    for (let i = 0; i < 5; i++) {
      const res = await post('/v1/auth/sign-in/email-otp', { email: 'rahul@example.com', otp: wrong })
      expect(res.status).toBeGreaterThanOrEqual(400)
    }
    const res = await post('/v1/auth/sign-in/email-otp', { email: 'rahul@example.com', otp: right })
    expect(res.status).toBeGreaterThanOrEqual(400)
  })

  it('refuses a code request without Turnstile when Turnstile is set up', async () => {
    const withTurnstile = { ...env, TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA' }
    const res = await app.request(
      'http://localhost:8787/v1/auth/email-otp/send-verification-otp',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: APP },
        body: JSON.stringify({ email: 'spam@example.com', type: 'sign-in' }),
      },
      withTurnstile,
    )
    expect(res.status).toBeGreaterThanOrEqual(400)
    expect(outbox.some((e) => e.to === 'spam@example.com')).toBe(false)
  })

  it('answers CORS preflight for the couple app only', async () => {
    const ok = await app.request(
      'http://localhost:8787/v1/me',
      { method: 'OPTIONS', headers: { origin: APP, 'access-control-request-method': 'GET' } },
      env,
    )
    expect(ok.headers.get('access-control-allow-origin')).toBe(APP)
    expect(ok.headers.get('access-control-allow-credentials')).toBe('true')
    const bad = await app.request(
      'http://localhost:8787/v1/me',
      {
        method: 'OPTIONS',
        headers: { origin: 'https://evil.example', 'access-control-request-method': 'GET' },
      },
      env,
    )
    expect(bad.headers.get('access-control-allow-origin')).not.toBe('https://evil.example')
  })
})

describe('the session cookie has its own name on staging', () => {
  // Production's cookie is set for .linksmyevent.com, so a browser sends it to api.staging too. With one
  // shared name the old production cookie hid the fresh staging one and sign-in looped (4 Dec 2026).
  it('keeps the name on production and on a developer machine', () => {
    expect(cookiePrefix('production')).toBe('lme')
    expect(cookiePrefix('dev')).toBe('lme')
  })
  it('uses a different name on staging', () => {
    expect(cookiePrefix('staging')).toBe('lme-stg')
  })
})
