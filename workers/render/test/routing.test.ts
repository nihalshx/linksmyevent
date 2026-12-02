import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'
import { belongsToAnotherWorker } from '../src/resolve'

const root = join(import.meta.dirname, '..', '..', '..')
const wedding = JSON.parse(
  readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
)
const app = createApp({ capture: () => {} })
let t: Awaited<ReturnType<typeof createTestD1>>
let base: Env

beforeAll(async () => {
  t = await createTestD1()
  await t.kv.put(
    kvKeys.template('starter', '1.0.0'),
    JSON.stringify(buildBundle(join(root, 'packages/template-kit/template'))),
  )
  const snapshot: PublishedSnapshot = {
    eventId: 'evt_priyarahul01',
    workspaceId: 'wsp_test',
    slug: 'priya-rahul',
    status: 'live',
    content: { ...wedding, look: { ...wedding.look, templateId: 'starter', palette: 'light' } },
    templateId: 'starter',
    templateVersion: '1.0.0',
    plan: 'free',
    publishedAt: '2026-11-26T10:00:00.000Z',
  }
  await writeSnapshot(t.kv, snapshot)
  base = { ENVIRONMENT: 'production', ROOT_DOMAIN: 'linksmyevent.com', KV: t.kv, MEDIA: t.r2 }
})
afterAll(() => t.dispose())
afterEach(() => vi.unstubAllGlobals())

describe('which addresses are event pages', () => {
  const elsewhere = (u: string) => belongsToAnotherWorker(new URL(u), 'linksmyevent.com')
  it('hands the app, API, admin, www and every staging address to their own Workers', () => {
    for (const u of [
      'https://app.linksmyevent.com/',
      'https://api.linksmyevent.com/v1/me',
      'https://admin.linksmyevent.com/people',
      'https://www.linksmyevent.com/',
      'https://staging.linksmyevent.com/priya-rahul',
      'https://api.staging.linksmyevent.com/v1/me',
      'https://priya-rahul.staging.linksmyevent.com/',
    ]) {
      expect([u, elsewhere(u)]).toEqual([u, true])
    }
  })
  it('keeps event pages, the status check and the main domain', () => {
    for (const u of [
      'https://priya-rahul.linksmyevent.com/',
      'https://status.linksmyevent.com/__health',
      'https://linksmyevent.com/priya-rahul',
    ]) {
      expect([u, elsewhere(u)]).toEqual([u, false])
    }
  })
})

describe('the event page worker in production', () => {
  it('passes requests for other Workers on unchanged (method, body, cookies)', async () => {
    const seen: Request[] = []
    vi.stubGlobal(
      'fetch',
      async (req: Request) => (seen.push(req), new Response('from the API', { status: 201 })),
    )
    const res = await app.request(
      'https://api.linksmyevent.com/v1/feedback',
      {
        method: 'POST',
        body: '{"rating":5}',
        headers: { cookie: 'session=abc', 'content-type': 'application/json' },
      },
      base,
    )
    expect(res.status).toBe(201)
    expect(await res.text()).toBe('from the API')
    expect(seen[0]!.url).toBe('https://api.linksmyevent.com/v1/feedback')
    expect(seen[0]!.method).toBe('POST')
    expect(seen[0]!.headers.get('cookie')).toBe('session=abc')
    expect(await seen[0]!.text()).toBe('{"rating":5}')
  })

  it('still serves event pages itself', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const res = await app.request('https://priya-rahul.linksmyevent.com/', {}, base)
    expect(res.status).toBe(200)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(await res.text()).toContain('"https://priya-rahul.linksmyevent.com/"')
  })
})

describe('staging: pages at staging.linksmyevent.com/<slug>', () => {
  const staging = () => ({
    ...base,
    ENVIRONMENT: 'staging' as const,
    ROOT_DOMAIN: 'staging.linksmyevent.com',
    EVENT_URL: 'https://staging.linksmyevent.com/{slug}',
  })
  it('serves the page and links to its own address, not a subdomain without a certificate', async () => {
    const res = await app.request('https://staging.linksmyevent.com/priya-rahul', {}, staging())
    expect(res.status).toBe(200)
    const page = await res.text()
    expect(page).toContain('https://staging.linksmyevent.com/priya-rahul')
    expect(page).not.toContain('priya-rahul.staging.linksmyevent.com')
  })
  it('puts the same address in calendar files', async () => {
    const fn = wedding.functions[0].id
    const res = await app.request(
      `https://staging.linksmyevent.com/_ics/evt_priyarahul01/${fn}.ics`,
      {},
      staging(),
    )
    expect(await res.text()).toContain('https://staging.linksmyevent.com/priya-rahul')
  })
})

describe('own domains on the zone route (plan 2026-12-02-sharing-and-team, Task 5)', () => {
  const zone = () => ({ ...base, ZONE_ROUTE: 'true' })

  it('hands the website’s own address to the website', async () => {
    const seen: Request[] = []
    vi.stubGlobal('fetch', async (req: Request) => (seen.push(req), new Response('the website')))
    const res = await app.request('https://linksmyevent.com/pricing', {}, zone())
    expect(await res.text()).toBe('the website')
    expect(seen[0]!.url).toBe('https://linksmyevent.com/pricing')
  })

  it('serves an event page the website sent on', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const res = await app.request(
      'https://linksmyevent.com/priya-rahul',
      { headers: { 'x-lme-site': '1' } },
      zone(),
    )
    expect(res.status).toBe(200)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('serves a couple’s own address from KV host:', async () => {
    await t.kv.put(kvKeys.host('www.priyaandrahul.in'), 'evt_priyarahul01')
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const res = await app.request('https://www.priyaandrahul.in/', {}, zone())
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('Priya')
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe("a design's own files", () => {
  it('are served so that they can never run script on our address', async () => {
    const bundle = buildBundle(join(root, 'packages/template-kit/template'))
    bundle.assets['evil.svg'] = {
      mime: 'image/svg+xml',
      base64: btoa('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
    }
    await t.kv.put(kvKeys.template('starter', '9.9.9'), JSON.stringify(bundle))
    const res = await app.request('https://priya-rahul.linksmyevent.com/_t/starter@9.9.9/evil.svg', {}, base)
    expect(res.status).toBe(200)
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('Content-Security-Policy')).toContain('sandbox')
    expect(res.headers.get('Content-Security-Policy')).toContain("default-src 'none'")
  })
})
