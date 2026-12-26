import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { APP, staffClient, testApi } from './helpers'

/** Blog articles for admin (plan 2026-12-02-website-pages-and-blog, Task 3). */

type Api = Awaited<ReturnType<typeof testApi>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let admin: Awaited<ReturnType<typeof staffClient>>
const article = {
  title: 'How to get your relatives to actually reply',
  slug: 'get-replies',
  topic: 'guests',
  body: 'Most couples send the invitation and wait.\n\n## Ask one small question\n\nA yes or no.',
  seoTitle: 'How to get your relatives to reply',
  seoDescription: 'Midnight Lace ways to get faster replies.',
  coverMediaId: null,
}
const kvJson = async (key: string) => {
  const raw = await api.kv.get(key)
  return raw ? JSON.parse(raw) : null
}

beforeAll(async () => {
  api = await testApi()
  admin = await staffClient(api, 'owner@linksmyevent.com', 'super_admin')
})
afterAll(() => api.dispose())

describe('admin blog', () => {
  it('is for the super admin only', async () => {
    const support = await staffClient(api, 'support@linksmyevent.com', 'support')
    expect((await support.get('/v1/admin/articles')).status).toBe(403)
    expect((await support.post('/v1/admin/articles', article)).status).toBe(403)
  })

  let id: string
  it('saves a draft, and the website sees nothing yet', async () => {
    const res = await admin.post('/v1/admin/articles', article)
    expect(res.status).toBe(201)
    id = (await json(res)).article.id
    expect(await kvJson('blog:index')).toBeNull()
    expect(await kvJson('blog:post:get-replies')).toBeNull()
    const list = await json(await admin.get('/v1/admin/articles'))
    expect(list.articles).toHaveLength(1)
    expect(list.articles[0]).toMatchObject({ id, status: 'draft' })
  })

  it('publishing puts the list and the article in KV for the website', async () => {
    const res = await admin.post(`/v1/admin/articles/${id}/publish`)
    expect((await json(res)).article.status).toBe('published')
    const index = await kvJson('blog:index')
    expect(index).toEqual([
      expect.objectContaining({ slug: 'get-replies', topic: 'guests', minutes: 1, title: article.title }),
    ])
    expect(index[0]).not.toHaveProperty('body')
    expect((await kvJson('blog:post:get-replies')).body).toContain('Ask one small question')
  })

  it('a link another article uses is refused', async () => {
    const res = await admin.post('/v1/admin/articles', { ...article, title: 'Another' })
    expect(res.status).toBe(409)
    expect((await json(res)).error).toEqual({ code: 'taken', message: 'Another article uses this link.' })
  })

  it('a new link moves the published article and leaves nothing at the old one', async () => {
    const res = await admin.put(`/v1/admin/articles/${id}`, { ...article, slug: 'faster-replies' })
    expect(res.status).toBe(200)
    expect(await kvJson('blog:post:get-replies')).toBeNull()
    expect((await kvJson('blog:post:faster-replies')).slug).toBe('faster-replies')
    expect((await kvJson('blog:index')).map((a: { slug: string }) => a.slug)).toEqual(['faster-replies'])
  })

  it('unpublishing takes it off the website; deleting removes it', async () => {
    await admin.post(`/v1/admin/articles/${id}/unpublish`)
    expect(await kvJson('blog:index')).toEqual([])
    expect(await kvJson('blog:post:faster-replies')).toBeNull()
    await admin.post(`/v1/admin/articles/${id}/publish`)
    expect((await admin.del(`/v1/admin/articles/${id}`)).status).toBe(200)
    expect(await kvJson('blog:index')).toEqual([])
    expect(await kvJson('blog:post:faster-replies')).toBeNull()
    expect((await admin.get(`/v1/admin/articles/${id}`)).status).toBe(404)
  })

  it('checks every field', async () => {
    const res = await admin.post('/v1/admin/articles', { ...article, slug: 'x-topic', topic: 'news' })
    expect(res.status).toBe(400)
    expect((await json(res)).error.code).toBe('invalid')
  })

  it('writes every change to the audit log, and takes changes only from the admin panel', async () => {
    const actions = (await api.db.select().from(schema.auditLog).all()).map((a) => a.action)
    for (const a of [
      'article.create',
      'article.publish',
      'article.update',
      'article.unpublish',
      'article.delete',
    ])
      expect(actions).toContain(a)
    expect((await admin.with({}, APP).post('/v1/admin/articles', article)).status).toBe(403)
  })
})
