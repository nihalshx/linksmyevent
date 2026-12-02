import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import { hashPagePassword, kvKeys, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'
import { dailySalt, isRobot, visitSource, visitorHash } from '../src/visits'

/** Page stats: counting visits without cookies or names (plan 2026-12-02-page-features, Task 9). */

const PHONE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
const page = (url: string, headers: Record<string, string> = {}) =>
  visitSource(new URL(url), new Headers(headers))

describe('visitSource', () => {
  it('knows WhatsApp, Instagram, Facebook, other websites and direct visits', () => {
    expect(page('https://anu.linksmyevent.com/?s=wa')).toBe('whatsapp')
    expect(page('https://anu.linksmyevent.com/', { referer: 'android-app://com.whatsapp/' })).toBe('whatsapp')
    expect(page('https://anu.linksmyevent.com/', { 'user-agent': `${PHONE_UA} Instagram 300.0` })).toBe(
      'instagram',
    )
    expect(page('https://anu.linksmyevent.com/', { 'user-agent': `${PHONE_UA} [FBAN/FB4A;FBAV/450]` })).toBe(
      'facebook',
    )
    expect(page('https://anu.linksmyevent.com/', { referer: 'https://www.google.com/' })).toBe('other')
    expect(page('https://anu.linksmyevent.com/', { referer: 'https://anu.linksmyevent.com/' })).toBe('direct')
    expect(page('https://anu.linksmyevent.com/')).toBe('direct')
  })
})

describe('isRobot', () => {
  it('skips link previews and robots, not phones', () => {
    expect(isRobot('WhatsApp/2.23.20.0')).toBe(true)
    expect(isRobot('facebookexternalhit/1.1')).toBe(true)
    expect(isRobot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true)
    expect(isRobot('')).toBe(true)
    expect(isRobot(PHONE_UA)).toBe(false)
  })
})

describe('the daily salt', () => {
  it('is the same all day, new the next day, and thrown away after two days', async () => {
    const puts: { key: string; ttl?: number }[] = []
    const store = new Map<string, string>()
    const kv = {
      get: async (k: string) => store.get(k) ?? null,
      put: async (k: string, v: string, o?: { expirationTtl?: number }) => {
        store.set(k, v)
        puts.push({ key: k, ttl: o?.expirationTtl })
      },
    } as unknown as KVNamespace
    const a = await dailySalt(kv, '2027-01-01')
    expect(await dailySalt(kv, '2027-01-01')).toBe(a)
    expect(await dailySalt(kv, '2027-01-02')).not.toBe(a)
    expect(a).toMatch(/^[0-9a-f]{32}$/)
    expect(puts).toEqual([
      { key: 'stats:salt:2027-01-01', ttl: 172800 },
      { key: 'stats:salt:2027-01-02', ttl: 172800 },
    ])
    const h = await visitorHash(a, '203.0.113.7', PHONE_UA)
    expect(h).toMatch(/^[0-9a-f]{16}$/)
    expect(await visitorHash(a, '203.0.113.7', PHONE_UA)).toBe(h)
    expect(await visitorHash(a, '203.0.113.8', PHONE_UA)).not.toBe(h)
  })
})

describe('the daily salt costs one KV read per day, not one per visit', () => {
  it('remembers the salt in memory', async () => {
    let reads = 0
    const kv = {
      get: async () => {
        reads++
        return 'a'.repeat(32)
      },
      put: async () => {},
    } as unknown as KVNamespace
    await dailySalt(kv, '2027-03-01')
    await dailySalt(kv, '2027-03-01')
    await dailySalt(kv, '2027-03-01')
    expect(reads).toBe(1)
  })
})

describe('counting page views', () => {
  const root = join(import.meta.dirname, '..', '..', '..')
  const wedding = JSON.parse(
    readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
  )
  const points: { indexes?: string[]; blobs?: string[]; doubles?: number[] }[] = []
  let env: Env
  let dispose: () => Promise<void>
  const app = createApp()

  beforeAll(async () => {
    const t = await createTestD1()
    dispose = t.dispose
    await t.kv.put(
      kvKeys.template('starter', '1.0.0'),
      JSON.stringify(buildBundle(join(root, 'packages/template-kit/template'))),
    )
    const snapshot = (over: Partial<PublishedSnapshot>): PublishedSnapshot => ({
      eventId: 'evt_counted0001',
      workspaceId: 'wsp_test',
      slug: 'counted',
      status: 'live',
      content: { ...wedding, look: { ...wedding.look, templateId: 'starter', palette: 'light' } },
      templateId: 'starter',
      templateVersion: '1.0.0',
      plan: 'free',
      publishedAt: '2026-12-01T10:00:00.000Z',
      ...over,
    })
    await writeSnapshot(t.kv, snapshot({}))
    await writeSnapshot(
      t.kv,
      snapshot({
        eventId: 'evt_locked00001',
        slug: 'locked',
        passwordHash: await hashPagePassword('marigold'),
      }),
    )
    env = {
      ENVIRONMENT: 'dev',
      ROOT_DOMAIN: 'localhost',
      KV: t.kv,
      MEDIA: {} as R2Bucket,
      VISITS: { writeDataPoint: (p) => void points.push(p as (typeof points)[number]) },
    }
  })
  afterAll(() => dispose())
  beforeEach(() => {
    points.length = 0
  })

  const visit = (url: string, ua = PHONE_UA) =>
    app.request(url, { headers: { 'user-agent': ua, 'cf-connecting-ip': '203.0.113.7' } }, env)

  it('counts a page view once, by event, without the address', async () => {
    expect((await visit('http://counted.localhost:8788/?s=wa')).status).toBe(200)
    expect(points).toHaveLength(1)
    const [point] = points
    expect(point!.indexes).toEqual(['evt_counted0001'])
    expect(point!.blobs![0]).toBe('whatsapp')
    expect(point!.blobs![1]).toMatch(/^[0-9a-f]{16}$/)
    expect(JSON.stringify(point)).not.toContain('203.0.113.7')
    expect(point!.doubles).toEqual([1])
  })

  it('does not count robots, the password page or files', async () => {
    await visit('http://counted.localhost:8788/', 'WhatsApp/2.23.20.0')
    await visit('http://locked.localhost:8788/')
    await visit('http://counted.localhost:8788/_ics/evt_counted0001/fn_x.ics')
    expect(points).toHaveLength(0)
  })
})
