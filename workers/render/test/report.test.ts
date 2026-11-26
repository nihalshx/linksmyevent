import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

const content = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../packages/content/samples/wedding-5-functions.json'),
    'utf8',
  ),
)
const calls: { url: string; body: Record<string, unknown>; ip: string | null }[] = []
let answer: { status: number; body: unknown } = {
  status: 200,
  body: { ok: true, message: 'Thank you. Our team will look at this page soon.' },
}
let env: Env
let dispose: () => Promise<void>
const app = createApp()

const snapshot = (status: PublishedSnapshot['status'], eventId = 'evt_priyarahul01'): PublishedSnapshot => ({
  eventId,
  workspaceId: 'wsp_1',
  slug: 'priya-rahul',
  status,
  content: { ...content, title: 'Priya & Rahul <3' },
  templateId: 'royal',
  templateVersion: '1.0.0',
  plan: 'free',
  publishedAt: new Date().toISOString(),
})

beforeAll(async () => {
  const t = await createTestD1()
  dispose = t.dispose
  await t.kv.put(kvKeys.published('evt_priyarahul01'), JSON.stringify(snapshot('live')))
  await t.kv.put(
    kvKeys.published('evt_removed0001'),
    JSON.stringify(snapshot('taken_down', 'evt_removed0001')),
  )
  env = {
    ENVIRONMENT: 'dev',
    ROOT_DOMAIN: 'localhost',
    TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    KV: t.kv,
    MEDIA: {} as R2Bucket,
    API: {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = new Request(input, init)
        calls.push({
          url: req.url,
          body: (await req.json()) as Record<string, unknown>,
          ip: req.headers.get('cf-connecting-ip'),
        })
        return Response.json(answer.body, { status: answer.status })
      },
    } as unknown as Fetcher,
  }
})
afterAll(() => dispose())

const post = (fields: Record<string, string>) =>
  app.request(
    'http://priya-rahul.localhost:8788/_report',
    { method: 'POST', headers: { 'cf-connecting-ip': '198.51.100.4' }, body: new URLSearchParams(fields) },
    env,
  )

describe('Report this page', () => {
  it('shows a form naming the page, with Turnstile and a strict CSP', async () => {
    const res = await app.request('http://priya-rahul.localhost:8788/_report?e=evt_priyarahul01', {}, env)
    expect(res.status).toBe(200)
    const page = await res.text()
    expect(page).toContain('“Priya &#38; Rahul &#60;3”')
    expect(page).toContain('value="scam"')
    expect(page).toContain('class="ts cf-turnstile" data-sitekey="1x00000000000000000000AA"')
    expect(res.headers.get('content-security-policy')).toContain(
      'script-src https://challenges.cloudflare.com',
    )
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('has nothing for unknown or removed pages', async () => {
    expect((await app.request('http://x.localhost/_report?e=evt_nothere', {}, env)).status).toBe(404)
    expect((await app.request('http://x.localhost/_report?e=evt_removed0001', {}, env)).status).toBe(404)
    expect((await app.request('http://x.localhost/_report?e=<script>', {}, env)).status).toBe(404)
  })

  it('passes the report to the API with the guest’s IP and thanks them', async () => {
    const res = await post({
      e: 'evt_priyarahul01',
      reason: 'scam',
      details: ' Asks for UPI ',
      'cf-turnstile-response': 'tok',
    })
    expect(res.status).toBe(200)
    expect(calls.at(-1)).toEqual({
      url: 'https://api.internal/v1/public/events/evt_priyarahul01/report',
      body: { reason: 'scam', details: 'Asks for UPI', turnstileToken: 'tok' },
      ip: '198.51.100.4',
    })
    const page = await res.text()
    expect(page).toContain('Thank you. Our team will look at this page soon.')
    expect(page).toContain('href="http://priya-rahul.localhost:8788/"')
  })

  it('asks again, keeping what was typed, when no reason is chosen or the API says no', async () => {
    const before = calls.length
    const missing = await post({ e: 'evt_priyarahul01', details: 'hello' })
    expect(missing.status).toBe(400)
    expect(await missing.text()).toMatch(/Please choose what is wrong[\s\S]*>hello<\/textarea>/)
    expect(calls.length).toBe(before)

    answer = {
      status: 429,
      body: { error: { code: 'rate_limited', message: 'You have sent a few reports already.' } },
    }
    const limited = await post({ e: 'evt_priyarahul01', reason: 'spam' })
    expect(limited.status).toBe(429)
    const page = await limited.text()
    expect(page).toContain('You have sent a few reports already.')
    expect(page).toContain('value="spam" checked')
  })
})
