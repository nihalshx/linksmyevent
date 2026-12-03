import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTestD1 } from '@linksmyevent/db/testing'
import {
  hashPagePassword,
  kvKeys,
  makePassCookie,
  passCookieName,
  writeSnapshot,
  type AlbumData,
  type PublishedSnapshot,
} from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import type { Env } from '../src/env'

/** The page link opens the photo album (plan 2026-12-03-pro-album-faces, Task 3). */

const root = join(import.meta.dirname, '..', '..', '..')
const wedding = JSON.parse(
  readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
)
const ID = 'evt_anurahul0001'
const PAGE = 'http://anu-rahul.localhost:8788'
const PHOTO = 'aph_h000000000000001'

let env: Env
let kv: Awaited<ReturnType<typeof createTestD1>>['kv']
let dispose: () => Promise<void>
let apiCalls: string[] = []
let apiStatus = 200
const app = createApp()

const album: AlbumData = {
  cover: { id: PHOTO, w: 1600, h: 1067 },
  total: 2,
  sections: [
    {
      id: wedding.functions[0].id,
      name: wedding.functions[0].name,
      photos: [
        { id: PHOTO, w: 1600, h: 1067 },
        { id: 'aph_h000000000000002', w: 1067, h: 1600 },
      ],
    },
  ],
  faces: [],
}

let stamp = 0
const snapshot = (over: Partial<PublishedSnapshot> = {}, content: Record<string, unknown> = {}) =>
  ({
    eventId: ID,
    workspaceId: 'wsp_test',
    slug: 'anu-rahul',
    status: 'live',
    content: {
      ...wedding,
      look: { ...wedding.look, templateId: 'starter', palette: 'light' },
      photoAlbum: { on: true, faces: false },
      ...content,
    },
    templateId: 'starter',
    templateVersion: '1.0.0',
    plan: 'pro',
    // A new moment each time, as a real change to the page has.
    publishedAt: new Date(Date.UTC(2027, 1, 20, 10, 0, stamp++)).toISOString(),
    ...over,
  }) as PublishedSnapshot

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
    MEDIA: {
      get: async (key: string) =>
        key.startsWith(`media/wsp_test/${ID}/album/${PHOTO}/`)
          ? {
              body: new Blob([key]).stream(),
              httpMetadata: { contentType: key.endsWith('full') ? 'image/jpeg' : 'image/webp' },
            }
          : null,
    } as unknown as R2Bucket,
    API: {
      fetch: async (input: RequestInfo | URL) => {
        apiCalls.push(String(input))
        if (apiStatus !== 200) return new Response('no', { status: apiStatus })
        return String(input).includes('/zip?')
          ? new Response('zip bytes', {
              headers: {
                'Content-Type': 'application/zip',
                'Content-Disposition': 'attachment; filename="anu-rahul-haldi.zip"',
              },
            })
          : Response.json(album)
      },
    } as unknown as Fetcher,
  }
})
beforeEach(() => {
  apiCalls = []
  apiStatus = 200
})
afterAll(() => dispose())

const get = (path: string, cookie?: string) =>
  app.request(`${PAGE}${path}`, { headers: cookie ? { cookie } : {} }, env)

describe('the page link opens the album', () => {
  it('shows the album once it is published', async () => {
    await writeSnapshot(kv, snapshot())
    const res = await get('/')
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('View the photos')
    expect(html).toContain(`/_al/${ID}/p/${PHOTO}/600.webp`)
    expect(html).not.toContain('<form')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(res.headers.get('cache-control')).toBe('public, max-age=60')
    expect(apiCalls).toEqual([`https://api.internal/v1/internal/album/${ID}`])
  })

  it('takes the place of the thank-you page', async () => {
    await writeSnapshot(kv, snapshot({}, { thankYou: { on: true } }))
    const html = await (await get('/')).text()
    expect(html).toContain('View the photos')
    expect(html).not.toContain('Thank you for celebrating with us')
  })

  it('shows the invitation again when the couple switches back', async () => {
    await writeSnapshot(kv, snapshot({}, { photoAlbum: { on: false, faces: false } }))
    const html = await (await get('/')).text()
    expect(html).not.toContain('View the photos')
    expect(html).toContain(wedding.functions[0].venueName)
    expect(apiCalls).toEqual([])
    expect((await get(`/_al/${ID}/data.json`)).status).toBe(404)
    expect((await get(`/_al/${ID}/p/${PHOTO}/600.webp`)).status).toBe(404)
  })

  it('shows the page, not an error, when the album cannot be read', async () => {
    apiStatus = 404
    await writeSnapshot(kv, snapshot())
    const res = await get('/')
    expect(res.status).toBe(200)
    expect(await res.text()).toContain(wedding.functions[0].venueName)
    // Its photos are closed too (the account is no longer on Pro, or the album is empty).
    expect((await get(`/_al/${ID}/p/${PHOTO}/600.webp`)).status).toBe(404)
  })

  it('serves the list and the photos', async () => {
    await writeSnapshot(kv, snapshot())
    const data = await get(`/_al/${ID}/data.json`)
    expect(data.status).toBe(200)
    expect(((await data.json()) as AlbumData).total).toBe(2)
    for (const file of ['600.webp', '1600.webp']) {
      const res = await get(`/_al/${ID}/p/${PHOTO}/${file}`)
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toBe('image/webp')
      expect(res.headers.get('cache-control')).toContain('immutable')
    }
    expect((await get(`/_al/${ID}/p/${PHOTO}/800.webp`)).status).toBe(404)
    expect((await get(`/_al/${ID}/p/aph_nothere000000001/600.webp`)).status).toBe(404)
    expect((await get(`/_al/${ID}/p/..%2F..%2Fx/600.webp`)).status).toBe(404)
  })

  it('gives the full photo only when the couple allows downloads', async () => {
    await writeSnapshot(kv, snapshot())
    expect((await get(`/_al/${ID}/p/${PHOTO}/full`)).status).toBe(404)
    await writeSnapshot(kv, snapshot({}, { album: { ...wedding.album, allowDownload: true } }))
    const res = await get(`/_al/${ID}/p/${PHOTO}/full`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toMatch(
      /^attachment; filename="anu-rahul-[A-Za-z0-9]+\.jpg"$/,
    )
  })

  it('hands guests a function’s ZIP file only when downloads are allowed', async () => {
    const zip = `/_al/${ID}/zip?section=fn_haldi&part=2`
    await writeSnapshot(kv, snapshot())
    expect((await get(zip)).status).toBe(404)
    expect(apiCalls).toEqual([])
    await writeSnapshot(kv, snapshot({}, { album: { ...wedding.album, allowDownload: true } }))
    const res = await get(zip)
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('zip bytes')
    expect(res.headers.get('content-type')).toBe('application/zip')
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="anu-rahul-haldi.zip"')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(apiCalls).toEqual([`https://api.internal/v1/internal/album/${ID}/zip?section=fn_haldi&part=2`])
    // One network can ask for a few ZIP files a minute, not more (each is a lot of work).
    env.ZIP_LIMITER = { limit: async () => ({ success: false }) }
    const calls = apiCalls.length
    const busy = await get(zip)
    expect(busy.status).toBe(429)
    expect(await busy.text()).toContain('Please wait a minute')
    expect(apiCalls.length).toBe(calls)
    delete env.ZIP_LIMITER
    // Only a function's id (or "none") and a number ever reach the API.
    expect((await get(`/_al/${ID}/zip?section=../x&part=1`)).status).toBe(404)
    expect((await get(`/_al/${ID}/zip?section=fn_haldi&part=0`)).status).toBe(404)
    // Behind the page password like everything else.
    const passwordHash = await hashPagePassword('marigold')
    await writeSnapshot(kv, snapshot({ passwordHash }, { album: { ...wedding.album, allowDownload: true } }))
    expect((await get(zip)).status).toBe(404)
  })

  it('serves the small picture of a face guests may pick, and no other', async () => {
    const withFaces = { ...album, faces: [{ id: 'fce_anu00000000001', n: 2, photos: [PHOTO] }] }
    const api = env.API
    env.API = { fetch: async () => Response.json(withFaces) } as unknown as Fetcher
    const media = env.MEDIA
    env.MEDIA = {
      get: async (key: string) =>
        key.startsWith(`media/wsp_test/${ID}/album/faces/`) ? { body: new Blob([key]).stream() } : null,
    } as unknown as R2Bucket
    try {
      await writeSnapshot(kv, snapshot({}, { photoAlbum: { on: true, faces: true } }))
      const res = await get(`/_al/${ID}/f/fce_anu00000000001.webp`)
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toBe('image/webp')
      // Kept only by the guest's own phone, and briefly: a hidden face is gone within minutes.
      expect(res.headers.get('cache-control')).toBe('private, max-age=300')
      expect(await res.text()).toBe(`media/wsp_test/${ID}/album/faces/fce_anu00000000001.webp`)
      // A hidden person, or one in a single photo, is not in the list: their picture is not served.
      expect((await get(`/_al/${ID}/f/fce_hidden000000001.webp`)).status).toBe(404)
      expect((await get(`/_al/${ID}/f/..%2Fx.webp`)).status).toBe(404)
      // Faces turned off: none.
      await writeSnapshot(kv, snapshot())
      expect((await get(`/_al/${ID}/f/fce_anu00000000001.webp`)).status).toBe(404)
    } finally {
      env.API = api
      env.MEDIA = media
    }
  })

  it('keeps everything behind the page password', async () => {
    const passwordHash = await hashPagePassword('marigold')
    await writeSnapshot(kv, snapshot({ passwordHash }))
    const gate = await get('/')
    expect(gate.status).toBe(401)
    expect(await gate.text()).not.toContain('View the photos')
    for (const path of [
      `/_al/${ID}/data.json`,
      `/_al/${ID}/p/${PHOTO}/600.webp`,
      `/_al/${ID}/p/${PHOTO}/1600.webp`,
    ])
      expect((await get(path)).status).toBe(404)
    expect(apiCalls).toEqual([])

    const exp = Math.floor(Date.now() / 1000) + 3600
    const cookie = `${passCookieName(ID)}=${await makePassCookie(passwordHash, ID, exp)}`
    const page = await get('/', cookie)
    expect(page.status).toBe(200)
    expect(await page.text()).toContain('View the photos')
    expect(page.headers.get('cache-control')).toBe('private, max-age=60')
    const data = await get(`/_al/${ID}/data.json`, cookie)
    expect(data.status).toBe(200)
    expect(data.headers.get('cache-control')).toBe('private, no-store')
    const photo = await get(`/_al/${ID}/p/${PHOTO}/600.webp`, cookie)
    expect(photo.status).toBe(200)
    expect(photo.headers.get('cache-control')).toBe('private, max-age=86400')
  })

  it('shows nothing of a page that was taken down', async () => {
    await writeSnapshot(kv, snapshot({ status: 'taken_down' }))
    expect((await get('/')).status).toBe(410)
    expect((await get(`/_al/${ID}/data.json`)).status).toBe(404)
    expect((await get(`/_al/${ID}/p/${PHOTO}/600.webp`)).status).toBe(404)
  })
})
