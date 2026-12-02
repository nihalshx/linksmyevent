import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

/** A Free page after its 30 days (plan 2026-12-03-photo-spots-free-built, Task 3; board GuestPaused). */

const root = join(import.meta.dirname, '..', '..', '..')
const wedding = JSON.parse(
  readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
)
const DAY = 24 * 60 * 60 * 1000
const ID = 'evt_anurahul0001'
const PAGE = 'http://anu-rahul.localhost:8788'

let env: Env
let kv: Awaited<ReturnType<typeof createTestD1>>['kv']
let dispose: () => Promise<void>
const apiCalls: string[] = []
const app = createApp()

const snapshot = (over: Partial<PublishedSnapshot> = {}): PublishedSnapshot => ({
  eventId: ID,
  workspaceId: 'wsp_test',
  slug: 'anu-rahul',
  status: 'live',
  content: { ...wedding, look: { ...wedding.look, templateId: 'starter', palette: 'light' } },
  templateId: 'starter',
  templateVersion: '1.0.0',
  plan: 'free',
  publishedAt: '2026-11-01T10:00:00.000Z',
  ...over,
})

beforeAll(async () => {
  const t = await createTestD1()
  dispose = t.dispose
  kv = t.kv
  await t.kv.put(
    kvKeys.template('starter', '1.0.0'),
    JSON.stringify(buildBundle(join(root, 'packages/template-kit/template'))),
  )
  env = {
    ENVIRONMENT: 'dev',
    ROOT_DOMAIN: 'localhost',
    KV: t.kv,
    MEDIA: { get: async () => null } as unknown as R2Bucket,
    API: {
      fetch: async (input: RequestInfo | URL) => {
        apiCalls.push(String(input))
        return Response.json({ ok: true, message: 'Thank you!' })
      },
    } as unknown as Fetcher,
  }
})
afterAll(() => dispose())

const get = (path: string) => app.request(`${PAGE}${path}`, {}, env)
const post = (path: string, body: Record<string, string>) =>
  app.request(
    `${PAGE}${path}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: PAGE },
      body: JSON.stringify(body),
    },
    env,
  )
const firstFunction = wedding.functions[0].id

describe('a Free page whose 30 days are over', () => {
  it('is whole while its days last', async () => {
    await writeSnapshot(kv, snapshot({ freeUntil: new Date(Date.now() + DAY).toISOString() }))
    const res = await get('/')
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).not.toContain('This invitation is paused')
    expect(html).toContain(wedding.functions[0].venueName)
  })

  it('shows guests the names and "paused", with no details, never cached or indexed', async () => {
    await writeSnapshot(kv, snapshot({ freeUntil: new Date(Date.now() - DAY).toISOString() }))
    const res = await get('/')
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    const html = await res.text()
    expect(html).toContain('This invitation is paused')
    expect(html).toContain('Priya')
    expect(html).not.toContain(wedding.functions[0].venueName)
    expect(html).not.toContain('<form')
  })

  it('closes its photos, song and calendar files too', async () => {
    expect((await get(`/_m/${ID}/med_sample0001/800.webp`)).status).toBe(404)
    expect((await get(`/_a/${ID}/song.mp3`)).status).toBe(404)
    expect((await get(`/_ics/${ID}/${firstFunction}.ics`)).status).toBe(404)
  })

  it('takes no replies and no wishes, and does not pass them on', async () => {
    apiCalls.length = 0
    const reply = await post('/_rsvp', { eventId: ID, name: 'Lakshmi', attending: 'yes' })
    expect(reply.status).toBe(403)
    expect(await reply.json()).toEqual({ error: { code: 'paused', message: 'This invitation is paused.' } })
    const wish = await post('/_wish', { eventId: ID, name: 'Lakshmi', message: 'Bless you both' })
    expect(wish.status).toBe(403)
    expect(((await wish.json()) as { error: { code: string } }).error.code).toBe('paused')
    expect(apiCalls).toEqual([])
  })

  it('opens again at once on Plus, or when the end date is gone', async () => {
    const past = new Date(Date.now() - DAY).toISOString()
    await writeSnapshot(kv, snapshot({ freeUntil: past, plan: 'plus' }))
    expect(await (await get('/')).text()).not.toContain('This invitation is paused')
    await writeSnapshot(kv, snapshot({ publishedAt: '2026-11-02T10:00:00.000Z' }))
    expect(await (await get('/')).text()).not.toContain('This invitation is paused')
  })
})
