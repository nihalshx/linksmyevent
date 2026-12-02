import { describe, expect, it } from 'vitest'
import { ideasSitemap, loadArticle, loadArticles } from './blog'
import type { SiteKv } from './settings'

/** Ideas on the website (plan 2026-12-02-website-pages-and-blog, Task 5). */

const card = {
  slug: 'get-replies',
  title: 'How to get your relatives to actually reply',
  topic: 'guests',
  seoTitle: '',
  seoDescription: '',
  coverMediaId: null,
  minutes: 5,
  publishedAt: '2026-11-30T10:00:00.000Z',
  updatedAt: '2026-11-30T10:00:00.000Z',
}

function fakeKv(data: Record<string, unknown>, opts: { broken?: boolean } = {}) {
  const asked: string[] = []
  const kv = {
    asked,
    async get(key: string) {
      asked.push(key)
      if (opts.broken) throw new Error('KV down')
      return data[key] ?? null
    },
  }
  return kv as unknown as SiteKv & { asked: string[] }
}

describe('loadArticles', () => {
  it('is empty without KV, with a broken KV, or with nothing published', async () => {
    expect(await loadArticles(undefined)).toEqual([])
    expect(await loadArticles(fakeKv({}, { broken: true }))).toEqual([])
    expect(await loadArticles(fakeKv({}))).toEqual([])
  })
  it('keeps well-formed cards and drops the rest', async () => {
    const kv = fakeKv({
      'blog:index': [card, { slug: 'x' }, null, { ...card, slug: 'Bad Slug' }, { ...card, topic: 'news' }],
    })
    expect((await loadArticles(kv)).map((a) => a.slug)).toEqual(['get-replies'])
  })
})

describe('loadArticle', () => {
  it('reads one article', async () => {
    const kv = fakeKv({ 'blog:post:get-replies': { ...card, body: 'Hello' } })
    expect((await loadArticle(kv, 'get-replies'))?.body).toBe('Hello')
  })
  it('never reads KV for an odd link, and is null when missing or broken', async () => {
    const kv = fakeKv({})
    expect(await loadArticle(kv, '../site:published')).toBeNull()
    expect(await loadArticle(kv, 'UPPER')).toBeNull()
    expect(kv.asked).toEqual([])
    expect(await loadArticle(kv, 'missing')).toBeNull()
    expect(await loadArticle(fakeKv({}, { broken: true }), 'get-replies')).toBeNull()
    expect(await loadArticle(fakeKv({ 'blog:post:x-y': { slug: 'x-y' } }), 'x-y')).toBeNull()
  })
})

describe('ideasSitemap', () => {
  const site = new URL('https://linksmyevent.com')
  it('lists /ideas and every article once there are articles', () => {
    const xml = ideasSitemap([{ ...card, topic: 'guests' } as never], site)
    expect(xml).toContain('<loc>https://linksmyevent.com/ideas</loc>')
    expect(xml).toContain(
      '<loc>https://linksmyevent.com/ideas/get-replies</loc><lastmod>2026-11-30</lastmod>',
    )
  })
  it('lists nothing while /ideas is empty (and noindex)', () => {
    const xml = ideasSitemap([], site)
    expect(xml).not.toContain('<url>')
    expect(xml).toContain('<urlset')
  })
})
