import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

/** The page's song, played from the page's own address (plan 2026-12-02-guest-extras, Task 5). */

const root = join(import.meta.dirname, '..', '..', '..')
const wedding = JSON.parse(
  readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
)
const SIZE = 5000
const bytes = Uint8Array.from({ length: SIZE }, (_, i) => i % 251)
let env: Env
let dispose: () => Promise<void>
const app = createApp()

const own = { kind: 'own', id: 'sng_ownsong00001', title: 'Our song' }
const snapshot = (
  eventId: string,
  over: Partial<PublishedSnapshot> = {},
  music: unknown = { on: true, song: own },
) =>
  ({
    eventId,
    workspaceId: 'wsp_test0001',
    slug: eventId.slice(4),
    status: 'live',
    content: { ...wedding, music },
    templateId: 'starter',
    templateVersion: '1.0.0',
    plan: 'free',
    publishedAt: '2026-12-01T10:00:00.000Z',
    ...over,
  }) as PublishedSnapshot

beforeAll(async () => {
  const t = await createTestD1()
  dispose = t.dispose
  await t.r2.put('media/wsp_test0001/evt_songpage001/song/sng_ownsong00001.mp3', bytes, {
    httpMetadata: { contentType: 'audio/mpeg' },
  })
  await t.r2.put('site/med_library0001/song.mp3', bytes.slice(0, 1000), {
    httpMetadata: { contentType: 'audio/mpeg' },
  })
  await t.kv.put(
    kvKeys.template('starter', '1.0.0'),
    JSON.stringify(buildBundle(join(root, 'packages/template-kit/template'))),
  )
  await writeSnapshot(t.kv, snapshot('evt_songpage001'))
  await writeSnapshot(t.kv, snapshot('evt_quietpage01', {}, { on: false, song: own }))
  await writeSnapshot(t.kv, snapshot('evt_downpage001', { status: 'taken_down' }))
  await writeSnapshot(
    t.kv,
    snapshot(
      'evt_librarypg01',
      {},
      { on: true, song: { kind: 'library', id: 'med_library0001', title: 'Shehnai' } },
    ),
  )
  env = { ENVIRONMENT: 'dev', ROOT_DOMAIN: 'localhost', KV: t.kv, MEDIA: t.r2 }
})
afterAll(() => dispose())

const get = (eventId: string, range?: string) =>
  app.request(`http://x.localhost:8788/_a/${eventId}/song.mp3`, { headers: range ? { range } : {} }, env)

describe('GET /_a/<eventId>/song.mp3', () => {
  it('sends the whole song, and says it can send parts', async () => {
    const res = await get('evt_songpage001')
    expect(res.status).toBe(200)
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('content-type')).toBe('audio/mpeg')
    expect(res.headers.get('content-length')).toBe(String(SIZE))
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes)
  })

  it('sends the part a phone asks for', async () => {
    const res = await get('evt_songpage001', 'bytes=100-199')
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe(`bytes 100-199/${SIZE}`)
    expect(res.headers.get('content-length')).toBe('100')
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes.slice(100, 200))
  })

  it('sends the last bytes for a suffix range, and the rest for an open one', async () => {
    const tail = await get('evt_songpage001', 'bytes=-500')
    expect(tail.status).toBe(206)
    expect(tail.headers.get('content-range')).toBe(`bytes ${SIZE - 500}-${SIZE - 1}/${SIZE}`)
    expect(new Uint8Array(await tail.arrayBuffer())).toEqual(bytes.slice(SIZE - 500))
    const rest = await get('evt_songpage001', 'bytes=4900-')
    expect(rest.status).toBe(206)
    expect(rest.headers.get('content-range')).toBe(`bytes 4900-${SIZE - 1}/${SIZE}`)
  })

  it('answers 416 for a part past the end', async () => {
    const res = await get('evt_songpage001', `bytes=${SIZE}-`)
    expect(res.status).toBe(416)
    expect(res.headers.get('content-range')).toBe(`bytes */${SIZE}`)
  })

  it('has no song when music is off, the page is taken down, or the page is unknown', async () => {
    for (const id of ['evt_quietpage01', 'evt_downpage001', 'evt_nosuchpage1', '..%2Fx'])
      expect((await get(id)).status).toBe(404)
  })

  it('plays a library song from the website’s files', async () => {
    const res = await get('evt_librarypg01')
    expect(res.status).toBe(200)
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes.slice(0, 1000))
  })
})

describe('the page’s song address', () => {
  it('names the song, so a new song is never played from an old copy', async () => {
    const res = await app.request('http://songpage001.localhost:8788/', {}, env)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('src="/_a/evt_songpage001/song.mp3?v=sng_ownsong00001"')
  })
})
