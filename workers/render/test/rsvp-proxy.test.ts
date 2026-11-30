import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

const calls: { url: string; body: Record<string, unknown>; ip: string | null }[] = []
let env: Env
let dispose: () => Promise<void>
const app = createApp()

beforeAll(async () => {
  const t = await createTestD1()
  dispose = t.dispose
  await t.kv.put(kvKeys.slug('priya-rahul'), 'evt_priyarahul01')
  env = {
    ENVIRONMENT: 'dev',
    ROOT_DOMAIN: 'localhost',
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
        return Response.json({ ok: true, updated: false, message: 'Thank you, Lakshmi! <3' })
      },
    } as unknown as Fetcher,
  }
})
afterAll(() => dispose())

describe('POST /_rsvp', () => {
  it('passes the page script’s JSON to the API for that event, with the guest’s IP', async () => {
    const res = await app.request(
      'http://priya-rahul.localhost:8788/_rsvp',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.4' },
        body: JSON.stringify({
          eventId: 'evt_priyarahul01',
          name: 'Lakshmi',
          attending: 'yes',
          functions: ['fn_a'],
        }),
      },
      env,
    )
    expect(res.status).toBe(200)
    expect(calls.at(-1)).toEqual({
      url: 'https://api.internal/v1/public/events/evt_priyarahul01/rsvp',
      body: { name: 'Lakshmi', attending: 'yes', functions: ['fn_a'] },
      ip: '198.51.100.4',
    })
  })

  it('accepts a plain form post (no JavaScript) and finds the event from the page address', async () => {
    const form = new URLSearchParams({ name: 'Lakshmi', attending: 'yes', guestCount: '2' })
    form.append('functions', 'fn_a')
    form.append('functions', 'fn_b')
    const res = await app.request(
      'http://localhost:8788/_rsvp',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          referer: 'http://localhost:8788/priya-rahul',
        },
        body: form,
      },
      env,
    )
    expect(res.status).toBe(200)
    const page = await res.text()
    expect(page).toContain('Thank you, Lakshmi! &#60;3')
    expect(page).toContain('href="http://localhost:8788/priya-rahul"')
    expect(calls.at(-1)?.url).toContain('/events/evt_priyarahul01/rsvp')
    expect(calls.at(-1)?.body).toMatchObject({ functions: ['fn_a', 'fn_b'], guestCount: '2' })
  })

  it('refuses posts it cannot tie to an event', async () => {
    const res = await app.request(
      'http://localhost:8788/_rsvp',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ eventId: '../admin', name: 'x' }),
      },
      env,
    )
    expect(res.status).toBe(404)
  })
})

describe('POST /_guest', () => {
  it('passes the token and device to the API for that event, with the guest’s IP', async () => {
    const res = await app.request(
      'http://priya-rahul.localhost:8788/_guest',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.4' },
        body: JSON.stringify({ eventId: 'evt_priyarahul01', token: 'k3f9x2ab7qmd', device: 'device-abc-1' }),
      },
      env,
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(calls.at(-1)).toEqual({
      url: 'https://api.internal/v1/public/events/evt_priyarahul01/guest',
      body: { token: 'k3f9x2ab7qmd', device: 'device-abc-1' },
      ip: '198.51.100.4',
    })
  })

  it('turns away a made-up event id without asking the API', async () => {
    const before = calls.length
    const res = await app.request(
      'http://priya-rahul.localhost:8788/_guest',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ eventId: '../admin', token: 'k3f9x2ab7qmd' }),
      },
      env,
    )
    expect(res.status).toBe(404)
    expect(calls.length).toBe(before)
  })
})
