import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import {
  hashPagePassword,
  kvKeys,
  makePassCookie,
  passCookieName,
  writeSnapshot,
  type PublishedSnapshot,
} from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

/** The page password on the page server (plan 2026-12-02-page-features, Task 5). */

const root = join(import.meta.dirname, '..', '..', '..')
const wedding = JSON.parse(
  readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
)
const PAGE = 'http://anu-rahul.localhost:8788/'

let env: Env
let dispose: () => Promise<void>
let allow = true
const rsvpCalls: string[] = []
const app = createApp()

beforeAll(async () => {
  const t = await createTestD1()
  dispose = t.dispose
  await t.kv.put(
    kvKeys.template('starter', '1.0.0'),
    JSON.stringify(buildBundle(join(root, 'packages/template-kit/template'))),
  )
  const snapshot: PublishedSnapshot = {
    eventId: 'evt_anurahul0001',
    workspaceId: 'wsp_test',
    slug: 'anu-rahul',
    status: 'live',
    content: {
      ...wedding,
      look: { ...wedding.look, templateId: 'starter', palette: 'light' },
      settings: { ...wedding.settings, indexable: true },
    },
    templateId: 'starter',
    templateVersion: '1.0.0',
    plan: 'free',
    publishedAt: '2026-12-01T10:00:00.000Z',
    passwordHash: await hashPagePassword('marigold'),
  }
  await writeSnapshot(t.kv, snapshot)
  env = {
    ENVIRONMENT: 'dev',
    ROOT_DOMAIN: 'localhost',
    KV: t.kv,
    MEDIA: {
      get: async (key: string) => ({ body: new Blob([key]).stream(), httpMetadata: {} }),
      head: async () => null,
    } as unknown as R2Bucket,
    PASS_LIMITER: { limit: async () => ({ success: allow }) },
    API: {
      fetch: async (input: RequestInfo | URL) => {
        rsvpCalls.push(String(input))
        return Response.json({ ok: true, message: 'Thank you!' })
      },
    } as unknown as Fetcher,
  }
})
afterAll(() => dispose())
beforeEach(() => {
  allow = true
})

const get = (url: string, cookie?: string) => app.request(url, { headers: cookie ? { cookie } : {} }, env)
const tryPassword = (password: string, at = 'http://anu-rahul.localhost:8788/_pass', referer?: string) =>
  app.request(
    at,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'cf-connecting-ip': '198.51.100.9',
        ...(referer ? { referer } : {}),
      },
      body: new URLSearchParams({ e: 'evt_anurahul0001', password }).toString(),
    },
    env,
  )
const cookieFrom = (res: Response) => res.headers.get('set-cookie')?.split(';')[0] ?? ''

describe('a page with a password', () => {
  it('asks first, and shows nothing else of the page', async () => {
    const res = await get(PAGE)
    expect(res.status).toBe(401)
    const html = await res.text()
    expect(html).toContain('This page has a password')
    expect(html).not.toContain('Sangeet')
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('lets the guest in with the right password, and keeps them in', async () => {
    const res = await tryPassword(' Marigold ')
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe(`${PAGE}?pw=1`)
    const setCookie = res.headers.get('set-cookie') ?? ''
    expect(setCookie).toMatch(/^lme_pass_evt_anurahul0001=\d+\.[0-9a-f]{64}/)
    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('SameSite=Lax')
    expect(setCookie).toContain('Max-Age=15552000')
    // With the cookie kept, the address loses ?pw=1, so a forwarded link is clean.
    const clean = await get(`${PAGE}?pw=1`, cookieFrom(res))
    expect(clean.status).toBe(302)
    expect(clean.headers.get('location')).toBe(PAGE)
    const page = await get(PAGE, cookieFrom(res))
    expect(page.status).toBe(200)
    const html = await page.text()
    expect(html).toContain('Sangeet')
    expect(page.headers.get('cache-control')).toBe('private, max-age=60')
    // A password page stays out of search engines even when the couple let Google in.
    expect(page.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">')
  })

  it('a right password after a wrong one still goes back to the page', async () => {
    // After a wrong try the guest's browser is on /_pass, so that is the referrer.
    const res = await tryPassword('marigold', undefined, 'http://anu-rahul.localhost:8788/_pass')
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe(`${PAGE}?pw=1`)
  })

  it('a page at linksmyevent.com/<slug> goes back to that address', async () => {
    const res = await tryPassword('marigold', 'http://localhost:8788/_pass', 'http://localhost:8788/_pass')
    expect(res.headers.get('location')).toBe('http://localhost:8788/anu-rahul?pw=1')
  })

  it('says so when the password is wrong', async () => {
    const res = await tryPassword('jasmine')
    expect(res.status).toBe(401)
    expect(res.headers.get('set-cookie')).toBeNull()
    expect(await res.text()).toContain('That’s not the password.')
  })

  it('explains when the phone kept no cookie', async () => {
    const res = await get(`${PAGE}?pw=1`)
    expect(res.status).toBe(401)
    expect(await res.text()).toContain('Your phone didn’t keep the password.')
  })

  it('limits guessing', async () => {
    allow = false
    const res = await tryPassword('marigold')
    expect(res.status).toBe(429)
    expect(await res.text()).toContain('This page has a password')
  })

  it('needs the password for replies', async () => {
    const before = rsvpCalls.length
    const res = await app.request(
      'http://anu-rahul.localhost:8788/_rsvp',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ eventId: 'evt_anurahul0001', name: 'Lakshmi', attending: 'yes' }),
      },
      env,
    )
    expect(res.status).toBe(403)
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('password')
    expect(rsvpCalls.length).toBe(before)
  })
  it('needs the password for photos and the calendar file too', async () => {
    const fn = wedding.functions[0].id
    const paths = [`/_m/evt_anurahul0001/med_cover00000001/800.webp`, `/_ics/evt_anurahul0001/${fn}.ics`]
    for (const path of paths) expect((await get(`http://anu-rahul.localhost:8788${path}`)).status).toBe(404)
    const exp = Math.floor(Date.now() / 1000) + 3600
    const live = (await env.KV.get(kvKeys.published('evt_anurahul0001'), 'json')) as PublishedSnapshot
    const hash = live.passwordHash!
    const cookie = `${passCookieName('evt_anurahul0001')}=${await makePassCookie(hash, 'evt_anurahul0001', exp)}`
    for (const path of paths) {
      const res = await get(`http://anu-rahul.localhost:8788${path}`, cookie)
      expect(res.status).toBe(200)
      // Never kept by a shared cache: the next person there may not have the password.
      expect(res.headers.get('cache-control')).toMatch(/^private/)
    }
  })
})
