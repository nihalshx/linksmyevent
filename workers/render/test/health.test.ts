import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { bundleByKey, createApp, type Capture } from '../src/app'
import type { Env } from '../src/env'
import { checkPages, PAGES_CHECK_KEY, PagesFailing, recordPagesCheck, type PagesCheck } from '../src/health'

const root = join(import.meta.dirname, '..', '..', '..')
type T = Awaited<ReturnType<typeof createTestD1>>
let t: T
let env: Env
const captured: { error: Error; tags: Record<string, string>; context?: Record<string, unknown> }[] = []
const capture: Capture = (error, tags, context) => void captured.push({ error, tags, context })
const app = createApp({ capture })

beforeAll(async () => {
  t = await createTestD1()
  env = { ENVIRONMENT: 'dev', ROOT_DOMAIN: 'localhost', KV: t.kv, MEDIA: t.r2 }
  await t.kv.put(
    kvKeys.template('starter', '1.0.0'),
    JSON.stringify(buildBundle(join(root, 'packages/template-kit/template'))),
  )
})
afterAll(() => t.dispose())

describe('event page check (uptime)', () => {
  it('builds a sample page from a real design', async () => {
    const res = await app.request('http://status.localhost/__health?deep=1', {}, env)
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, service: 'render' })
    // the quick check stays quick
    expect(await (await app.request('http://x.localhost/__health', {}, env)).json()).toEqual({
      ok: true,
      service: 'render',
      env: 'dev',
    })
  })

  it('fails loudly when photos storage is down', async () => {
    const broken = {
      ...env,
      MEDIA: {
        head: async () => {
          throw new Error('R2 unavailable')
        },
      } as unknown as R2Bucket,
    }
    const res = await app.request('http://status.localhost/__health?deep=1', {}, broken)
    expect(res.status).toBe(503)
    expect(await res.json()).toMatchObject({ ok: false, error: 'R2 unavailable' })
  })

  it('saves results sparingly, and remembers when failures began', async () => {
    const load = (key: string) => bundleByKey(env, key)
    const at = (min: number) => new Date(Date.parse('2026-11-27T10:00:00Z') + min * 60_000)
    const saved = async () => t.kv.get<PagesCheck>(PAGES_CHECK_KEY, 'json')

    await recordPagesCheck(env, await checkPages(env, load, at(0)))
    expect(await saved()).toMatchObject({ ok: true, at: at(0).toISOString() })
    await recordPagesCheck(env, await checkPages(env, load, at(10)))
    expect((await saved())!.at).toBe(at(0).toISOString()) // healthy again 10 min later: no write
    await recordPagesCheck(env, await checkPages(env, load, at(60)))
    expect((await saved())!.at).toBe(at(60).toISOString()) // but at least hourly

    const fail = (min: number): PagesCheck => ({ ok: false, at: at(min).toISOString(), ms: 1, error: 'boom' })
    await recordPagesCheck(env, fail(70))
    await recordPagesCheck(env, fail(80))
    expect(await saved()).toMatchObject({
      ok: false,
      at: at(80).toISOString(),
      failingSince: at(70).toISOString(),
    })
  })
})

describe('errors from guests’ phones (POST /_err)', () => {
  const send = (body: string, e: Env = env) =>
    app.request(
      'http://priya-rahul.localhost/_err',
      { method: 'POST', body, headers: { 'cf-connecting-ip': '198.51.100.1' } },
      e,
    )

  it('passes them to Sentry without emails or phone numbers', async () => {
    const res = await send(
      JSON.stringify({
        m: 'RSVP failed for lakshmi@example.com 9876543210',
        s: 'at submit (/_lme/page.js:1:200)',
        t: 'royal',
      }),
    )
    expect(res.status).toBe(204)
    const last = captured.at(-1)!
    expect(last.error.name).toBe('EventPageError')
    expect(last.error.message).toBe('RSVP failed for [email] [number]')
    expect(last.tags).toEqual({ service: 'page', template: 'royal' })
    expect(last.context).toEqual({ stack: 'at submit (/_lme/page.js:1:200)' })
  })

  it('ignores junk and respects the rate limit', async () => {
    const before = captured.length
    expect((await send('not json')).status).toBe(400)
    const limited = { ...env, ERRORS_LIMITER: { limit: async () => ({ success: false }) } }
    expect((await send(JSON.stringify({ m: 'x' }), limited)).status).toBe(204)
    expect(captured.length).toBe(before)
  })
})

describe('when the worker itself breaks', () => {
  it('shows guests a calm page and reports the error', async () => {
    const before = captured.length
    // A KV namespace that throws: the page route fails inside the worker.
    const broken = {
      ...env,
      KV: {
        get: async () => {
          throw new Error('KV exploded')
        },
      } as unknown as KVNamespace,
    }
    const res = await app.request('http://priya-rahul.localhost/', {}, broken)
    expect(res.status).toBe(500)
    expect(await res.text()).toContain('This page didn’t load')
    expect(captured.length).toBe(before + 1)
    expect(captured.at(-1)!.error.message).toBe('KV exploded')
  })
})

describe('the alert when pages fail', () => {
  it('has a name Sentry can show as the title', () => {
    const error = new PagesFailing('No designs are in KV, so no page can be built.')
    expect(error).toBeInstanceOf(Error)
    // Sentry titles an error "<name>: <message>"; a plain message was titled by a stack frame.
    expect(error.name).toBe('EventPagesFailing')
    expect(error.message).toBe('Event pages are failing: No designs are in KV, so no page can be built.')
  })
})
