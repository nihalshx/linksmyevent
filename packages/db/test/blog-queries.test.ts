import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createArticle,
  deleteArticle,
  getArticle,
  getArticleBySlug,
  listArticles,
  publishedArticles,
  setArticleStatus,
  updateArticle,
  type DB,
} from '../src'
import { createTestD1 } from '../src/testing'

/** The articles table (plan 2026-12-02-website-pages-and-blog, Task 2). */

let db: DB
let dispose: () => Promise<void>
const base = {
  topic: 'guests' as const,
  body: 'Most couples send the invitation and wait.',
  seoTitle: '',
  seoDescription: '',
  coverMediaId: null,
  createdBy: 'stf_super0001',
}

beforeAll(async () => {
  const t = await createTestD1()
  db = t.db
  dispose = t.dispose
})
afterAll(() => dispose())

describe('articles', () => {
  it('saves a draft and finds it by its link', async () => {
    const a = await createArticle(db, { ...base, title: 'Get replies', slug: 'get-replies' })
    expect(a.id).toMatch(/^art_/)
    expect(a.status).toBe('draft')
    expect((await getArticleBySlug(db, 'get-replies'))?.id).toBe(a.id)
    expect((await getArticle(db, a.id))?.title).toBe('Get replies')
  })

  it('one article per link', async () => {
    await expect(createArticle(db, { ...base, title: 'Again', slug: 'get-replies' })).rejects.toThrow()
  })

  it('lists without the words, newest change first', async () => {
    const b = await createArticle(db, { ...base, title: 'WhatsApp message', slug: 'whatsapp-message' })
    await updateArticle(db, b.id, { title: 'A WhatsApp message they open' })
    const list = await listArticles(db)
    expect(list[0]).toMatchObject({ id: b.id, title: 'A WhatsApp message they open' })
    expect(list[0]).not.toHaveProperty('body')
  })

  it('gives published articles with their words, newest first, and forgets deleted ones', async () => {
    const [b, a] = await listArticles(db)
    await setArticleStatus(db, a!.id, 'published', new Date('2026-12-01T10:00:00Z'))
    await setArticleStatus(db, b!.id, 'published', new Date('2026-12-02T10:00:00Z'))
    const pub = await publishedArticles(db)
    expect(pub.map((p) => p.slug)).toEqual(['whatsapp-message', 'get-replies'])
    expect(pub[0]!.body).toContain('Most couples')
    await setArticleStatus(db, b!.id, 'draft', null)
    expect((await publishedArticles(db)).map((p) => p.slug)).toEqual(['get-replies'])
    await deleteArticle(db, a!.id)
    expect(await getArticle(db, a!.id)).toBeUndefined()
  })
})
