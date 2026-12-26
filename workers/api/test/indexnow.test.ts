import { existsSync, readFileSync } from 'node:fs'
import { defaultSiteSettings } from '@linksmyevent/content'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

/**
 * Telling search engines at once that a website page changed (IndexNow: Bing, and the engines and assistants
 * Bing feeds; roadmap Part 10, the SEO launch list). Only production has the key, so staging and local
 * builds tell no one. A refused or failed request never gets in the way of the staff member's change.
 */

type Api = Awaited<ReturnType<typeof testApi>>
const json = async (res: Response) => (await res.json()) as any

const KEY = '5c1e9a7f3b2d48e6a0f4c8b1d7e2a9f3'
const SITE = 'https://linksmyevent.com'
let sent: { url: string; method?: string; type?: string | null; body: any }[] = []
let answer: () => Response = () => new Response(null, { status: 202 })
const searchFetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
  sent.push({
    url: String(url),
    method: init?.method,
    type: new Headers(init?.headers).get('content-type'),
    body: JSON.parse(String(init?.body)),
  })
  return answer()
}) as typeof fetch
const urls = () => sent.map((s) => s.body.urlList)

let api: Api
let admin: Awaited<ReturnType<typeof staffClient>>

beforeAll(async () => {
  api = await testApi({ searchFetch })
  api.env.SITE_ORIGIN = SITE
  api.env.INDEXNOW_KEY = KEY
  admin = await staffClient(api, 'owner@linksmyevent.com', 'super_admin')
})
beforeEach(() => {
  sent = []
  answer = () => new Response(null, { status: 202 })
  api.env.INDEXNOW_KEY = KEY
})
afterAll(() => api.dispose())

const article = (slug: string) => ({
  title: 'How to get your relatives to actually reply',
  slug,
  topic: 'guests',
  body: 'Most couples send the invitation and wait.',
  seoTitle: 'How to get your relatives to reply',
  seoDescription: 'Midnight Lace ways to get faster replies.',
  coverMediaId: null,
})

describe('articles', () => {
  let id: string

  it('a draft tells no one', async () => {
    const res = await admin.post('/v1/admin/articles', article('get-replies'))
    id = (await json(res)).article.id
    await admin.put(`/v1/admin/articles/${id}`, article('get-replies'))
    expect(sent).toEqual([])
  })

  it('publishing tells search engines about the article and the Ideas list, with our key', async () => {
    expect((await admin.post(`/v1/admin/articles/${id}/publish`)).status).toBe(200)
    expect(sent).toEqual([
      {
        url: 'https://api.indexnow.org/indexnow',
        method: 'POST',
        type: 'application/json; charset=utf-8',
        body: {
          host: 'linksmyevent.com',
          key: KEY,
          keyLocation: `${SITE}/${KEY}.txt`,
          urlList: [`${SITE}/ideas/get-replies`, `${SITE}/ideas`],
        },
      },
    ])
  })

  it('a published article given a new link: the old and the new link', async () => {
    await admin.put(`/v1/admin/articles/${id}`, article('faster-replies'))
    expect(urls()).toEqual([[`${SITE}/ideas/get-replies`, `${SITE}/ideas/faster-replies`, `${SITE}/ideas`]])
  })

  it('unpublishing tells them too, so the page drops out; deleting the draft after tells no one', async () => {
    await admin.post(`/v1/admin/articles/${id}/unpublish`)
    await admin.del(`/v1/admin/articles/${id}`)
    expect(urls()).toEqual([[`${SITE}/ideas/faster-replies`, `${SITE}/ideas`]])
  })

  it('deleting a published article tells them', async () => {
    const other = (await json(await admin.post('/v1/admin/articles', article('save-the-date')))).article.id
    await admin.post(`/v1/admin/articles/${other}/publish`)
    sent = []
    await admin.del(`/v1/admin/articles/${other}`)
    expect(urls()).toEqual([[`${SITE}/ideas/save-the-date`, `${SITE}/ideas`]])
  })
})

describe('the website settings', () => {
  it('publishing, or going back to a version, tells them about the pages that show it', async () => {
    await admin.put('/v1/admin/site/draft', { settings: defaultSiteSettings(), base: null })
    expect(sent).toEqual([])
    expect((await admin.post('/v1/admin/site/publish', {})).status).toBe(200)
    expect((await admin.post('/v1/admin/site/versions/1/republish', {})).status).toBe(200)
    expect(urls()).toEqual([
      [`${SITE}/`, `${SITE}/pricing`, `${SITE}/reviews`],
      [`${SITE}/`, `${SITE}/pricing`, `${SITE}/reviews`],
    ])
  })
})

describe('designs', () => {
  const both = (slug: string) => [`${SITE}/templates/${slug}`, `${SITE}/templates`]

  it('a design going live, changing name or tier, or retired: its page and the designs list', async () => {
    expect((await admin.post('/v1/admin/templates/deluxe/publish', { version: '1.0.0' })).status).toBe(200)
    expect((await admin.patch('/v1/admin/templates/deluxe', { name: 'Deluxe gold' })).status).toBe(200)
    expect((await admin.post('/v1/admin/templates/deluxe/tier', { tier: 'free' })).status).toBe(200)
    expect((await admin.post('/v1/admin/templates/deluxe/retire', {})).status).toBe(200)
    expect(urls()).toEqual([both('deluxe'), both('deluxe'), both('deluxe'), both('deluxe')])
  })

  it('only the New badge’s day: nothing to tell', async () => {
    await admin.patch('/v1/admin/templates/midnight-lace', { newUntil: null })
    expect(sent).toEqual([])
  })
})

describe('when not to tell, and when it fails', () => {
  /** A website change staff can make again and again: going back to the first version. */
  const goBack = () => admin.post('/v1/admin/site/versions/1/republish', {})

  it('no key (staging and local builds): nothing is sent', async () => {
    api.env.INDEXNOW_KEY = undefined
    expect((await goBack()).status).toBe(200)
    expect(sent).toEqual([])
  })

  it('a key that is not a real IndexNow key is never sent', async () => {
    api.env.INDEXNOW_KEY = 'not a key!'
    expect((await goBack()).status).toBe(200)
    expect(sent).toEqual([])
  })

  it('a refused or failed request does not stop the change', async () => {
    answer = () => new Response('no', { status: 422 })
    expect((await goBack()).status).toBe(200)
    answer = () => {
      throw new Error('network down')
    }
    expect((await goBack()).status).toBe(200)
    expect(sent).toHaveLength(2)
  })
})

describe('the key', () => {
  const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8')
  const keyIn = (env: string) =>
    toml
      .split(`[env.${env}.vars]`)[1]!
      .split(/^\[/m)[0]!
      .match(/^INDEXNOW_KEY = "([^"]*)"/m)?.[1]

  it('is set for production only', () => {
    expect(keyIn('production')).toMatch(/^[a-f0-9]{32}$/)
    expect(keyIn('staging')).toBeUndefined()
    expect(toml.split('[env.')[0]).not.toMatch(/INDEXNOW_KEY/)
  })

  it('is the file the website serves at /<key>.txt, holding only the key', () => {
    const key = keyIn('production')!
    const file = new URL(`../../../apps/site/public/${key}.txt`, import.meta.url)
    expect(existsSync(file)).toBe(true)
    expect(readFileSync(file, 'utf8')).toBe(key)
  })
})
