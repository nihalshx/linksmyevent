import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import { hashPagePassword, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

/** Wishes go through the page's own address to the API (plan 2026-12-02-guest-extras, Task 2). */

const root = join(import.meta.dirname, '..', '..', '..')
const wedding = JSON.parse(
  readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
)
const calls: { url: string; body: Record<string, unknown>; ip: string | null }[] = []
let env: Env
let dispose: () => Promise<void>
const app = createApp()

const snapshot = (
  eventId: string,
  slug: string,
  over: Partial<PublishedSnapshot> = {},
): PublishedSnapshot => ({
  eventId,
  workspaceId: 'wsp_test',
  slug,
  status: 'live',
  content: wedding,
  templateId: 'starter',
  templateVersion: '1.0.0',
  plan: 'free',
  publishedAt: '2026-12-01T10:00:00.000Z',
  ...over,
})

beforeAll(async () => {
  const t = await createTestD1()
  dispose = t.dispose
  await writeSnapshot(t.kv, snapshot('evt_priyarahul01', 'priya-rahul'))
  await writeSnapshot(
    t.kv,
    snapshot('evt_anurahul0001', 'anu-rahul', { passwordHash: await hashPagePassword('marigold') }),
  )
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
        return Response.json(
          { ok: true, message: 'Thank you! Priya and Rahul will see your wish first.' },
          { status: 201 },
        )
      },
    } as unknown as Fetcher,
  }
})
afterAll(() => dispose())

const send = (host: string, body: Record<string, unknown>, type = 'application/json') =>
  app.request(
    `http://${host}.localhost:8788/_wish`,
    {
      method: 'POST',
      headers: { 'content-type': type, 'cf-connecting-ip': '198.51.100.4' },
      body:
        type === 'application/json'
          ? JSON.stringify(body)
          : new URLSearchParams(body as Record<string, string>).toString(),
    },
    env,
  )

describe('POST /_wish', () => {
  it('passes the JSON on to the API for that event, with the guest’s IP', async () => {
    const res = await send('priya-rahul', {
      eventId: 'evt_priyarahul01',
      name: 'Lakshmi',
      message: 'Bless you both',
      turnstileToken: 'tok',
    })
    expect(res.status).toBe(201)
    expect(((await res.json()) as { message: string }).message).toContain('will see your wish first')
    expect(calls.at(-1)).toEqual({
      url: 'https://api.internal/v1/public/events/evt_priyarahul01/wishes',
      body: { name: 'Lakshmi', message: 'Bless you both', turnstileToken: 'tok' },
      ip: '198.51.100.4',
    })
  })

  it('refuses a page with a password the guest hasn’t typed', async () => {
    const before = calls.length
    const res = await send('anu-rahul', { eventId: 'evt_anurahul0001', name: 'Lakshmi', message: 'Hi' })
    expect(res.status).toBe(403)
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('password')
    expect(calls.length).toBe(before)
  })

  it('takes JSON only, and a real event id', async () => {
    const before = calls.length
    const form = await send(
      'priya-rahul',
      { eventId: 'evt_priyarahul01', name: 'L', message: 'Hi' },
      'application/x-www-form-urlencoded',
    )
    expect(form.status).toBe(415)
    const bad = await send('priya-rahul', { eventId: '../x', name: 'L', message: 'Hi' })
    expect(bad.status).toBe(404)
    expect(calls.length).toBe(before)
  })
})
