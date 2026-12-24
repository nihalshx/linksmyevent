import { createTestD1 } from '@linksmyevent/db/testing'
import { kvKeys, type TemplateBundle } from '@linksmyevent/renderer'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

/** A design's opening film is kept in storage, not in the bundle, and phones ask for it in parts. */
const app = createApp({ capture: () => {} })
let t: Awaited<ReturnType<typeof createTestD1>>
let env: Env
const film = Uint8Array.from({ length: 100 }, (_, i) => i)
const key = 'tpl/filmy@1.0.0/assets/opening.mp4'

beforeAll(async () => {
  t = await createTestD1()
  const bundle: TemplateBundle = {
    manifest: { id: 'filmy', version: '1.0.0' } as TemplateBundle['manifest'],
    files: {},
    assets: {
      'assets/opening.mp4': { mime: 'video/mp4', base64: '', stored: { key, size: film.length } },
      'assets/lost.mp4': {
        mime: 'video/mp4',
        base64: '',
        stored: { key: 'tpl/filmy@1.0.0/assets/lost.mp4', size: 9 },
      },
    },
  }
  await t.kv.put(kvKeys.template('filmy', '1.0.0'), JSON.stringify(bundle))
  await t.r2.put(key, film)
  env = {
    ENVIRONMENT: 'production',
    ROOT_DOMAIN: 'linksmyevent.com',
    KV: t.kv,
    MEDIA: t.r2,
  } as unknown as Env
})

const get = (path: string, headers: Record<string, string> = {}) =>
  app.request(`https://linksmyevent.com${path}`, { headers }, env)

describe('a design film', () => {
  it('is sent whole when no part is asked for', async () => {
    const res = await get('/_t/filmy@1.0.0/assets/opening.mp4')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('video/mp4')
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('content-length')).toBe('100')
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(film)
  })

  it('is sent in parts when a phone asks', async () => {
    const res = await get('/_t/filmy@1.0.0/assets/opening.mp4', { range: 'bytes=10-19' })
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe('bytes 10-19/100')
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19])
  })

  it('answers 416 for a part past the end', async () => {
    const res = await get('/_t/filmy@1.0.0/assets/opening.mp4', { range: 'bytes=500-' })
    expect(res.status).toBe(416)
  })

  it('is not found when storage does not have it', async () => {
    expect((await get('/_t/filmy@1.0.0/assets/lost.mp4')).status).toBe(404)
  })
})
