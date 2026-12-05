import {
  ArticleInputSchema,
  readMinutes,
  type ArticleCard,
  type PublishedArticle,
  type Topic,
} from '@linksmyevent/content'
import {
  createArticle,
  createDb,
  deleteArticle,
  getArticle,
  getArticleBySlug,
  listArticles,
  publishedArticles,
  setArticleStatus,
  updateArticle,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import type { AppEnv } from '../app'
import type { Env } from '../env'
import { apiError } from '../errors'
import type { TellSearchEngines } from '../indexnow'
import type { Audit } from './website'

/**
 * The blog for the "Ideas" pages (build roadmap Part 7, board AdminBlog). Articles live in D1; publishing
 * copies the list and each published article to KV, where the website reads them at the edge.
 */
type C = Context<AppEnv>
type BlogGuard = (action: 'site.edit') => (c: C) => Response | null

export const BLOG_KEYS = {
  index: 'blog:index',
  post: (slug: string) => `blog:post:${slug}`,
} as const

/** Rewrites the website's copy of the blog: the list, every published article, and no stale ones. */
export async function publishBlog(env: Env) {
  const rows = await publishedArticles(createDb(env.DB))
  const before = (await env.KV.get<ArticleCard[]>(BLOG_KEYS.index, 'json')) ?? []
  const posts: PublishedArticle[] = rows.map((a) => ({
    slug: a.slug,
    title: a.title,
    topic: a.topic as Topic,
    body: a.body,
    seoTitle: a.seoTitle,
    seoDescription: a.seoDescription,
    coverMediaId: a.coverMediaId,
    minutes: readMinutes(a.body),
    publishedAt: (a.publishedAt ?? a.updatedAt).toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  }))
  for (const p of posts) await env.KV.put(BLOG_KEYS.post(p.slug), JSON.stringify(p))
  const live = new Set(posts.map((p) => p.slug))
  for (const old of before)
    if (old?.slug && !live.has(old.slug)) await env.KV.delete(BLOG_KEYS.post(old.slug))
  await env.KV.put(BLOG_KEYS.index, JSON.stringify(posts.map(({ body: _body, ...card }) => card)))
}

const TAKEN = 'Another article uses this link.'

/** An article's page and the Ideas list, which search engines are told about when either changes. */
const articlePages = (...slugs: string[]) => [...slugs.map((s) => `/ideas/${s}`), '/ideas']

export function registerBlogRoutes(
  app: Hono<AppEnv>,
  { guard, audit, tell }: { guard: BlogGuard; audit: Audit; tell: TellSearchEngines },
) {
  const input = async (c: C) => {
    const parsed = ArticleInputSchema.safeParse(await c.req.json().catch(() => null))
    if (parsed.success) return { ok: true as const, data: parsed.data }
    const issue = parsed.error.issues[0]
    return {
      ok: false as const,
      res: c.json(
        {
          error: {
            code: 'invalid',
            message: issue?.message ?? 'Please check this.',
            field: issue?.path.join('.'),
          },
        },
        400,
      ),
    }
  }

  app.get('/v1/admin/articles', async (c) => {
    const denied = guard('site.edit')(c)
    if (denied) return denied
    return c.json({ articles: await listArticles(createDb(c.env.DB)) })
  })

  app.get('/v1/admin/articles/:id', async (c) => {
    const denied = guard('site.edit')(c)
    if (denied) return denied
    const article = await getArticle(createDb(c.env.DB), c.req.param('id'))
    if (!article) return apiError(c, 404, 'not_found', 'No such article.')
    return c.json({ article })
  })

  app.post('/v1/admin/articles', async (c) => {
    const denied = guard('site.edit')(c)
    if (denied) return denied
    const parsed = await input(c)
    if (!parsed.ok) return parsed.res
    const db = createDb(c.env.DB)
    if (await getArticleBySlug(db, parsed.data.slug)) return apiError(c, 409, 'taken', TAKEN)
    const article = await createArticle(db, { ...parsed.data, createdBy: c.get('staff').id })
    await audit(c, 'article.create', 'article', article.id, { slug: article.slug })
    return c.json({ article }, 201)
  })

  app.put('/v1/admin/articles/:id', async (c) => {
    const denied = guard('site.edit')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const current = await getArticle(db, c.req.param('id'))
    if (!current) return apiError(c, 404, 'not_found', 'No such article.')
    const parsed = await input(c)
    if (!parsed.ok) return parsed.res
    const other = await getArticleBySlug(db, parsed.data.slug)
    if (other && other.id !== current.id) return apiError(c, 409, 'taken', TAKEN)
    await updateArticle(db, current.id, parsed.data)
    if (current.status === 'published') {
      await publishBlog(c.env)
      await tell(c, articlePages(current.slug, parsed.data.slug))
    }
    await audit(c, 'article.update', 'article', current.id, { slug: parsed.data.slug })
    return c.json({ article: await getArticle(db, current.id) })
  })

  for (const to of ['publish', 'unpublish'] as const) {
    app.post(`/v1/admin/articles/:id/${to}`, async (c) => {
      const denied = guard('site.edit')(c)
      if (denied) return denied
      const db = createDb(c.env.DB)
      const current = await getArticle(db, c.req.param('id'))
      if (!current) return apiError(c, 404, 'not_found', 'No such article.')
      await setArticleStatus(
        db,
        current.id,
        to === 'publish' ? 'published' : 'draft',
        to === 'publish' ? (current.publishedAt ?? new Date()) : null,
      )
      await publishBlog(c.env)
      await tell(c, articlePages(current.slug))
      await audit(c, `article.${to}`, 'article', current.id, { slug: current.slug })
      return c.json({ article: await getArticle(db, current.id) })
    })
  }

  app.delete('/v1/admin/articles/:id', async (c) => {
    const denied = guard('site.edit')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const current = await getArticle(db, c.req.param('id'))
    if (!current) return apiError(c, 404, 'not_found', 'No such article.')
    await deleteArticle(db, current.id)
    await publishBlog(c.env)
    if (current.status === 'published') await tell(c, articlePages(current.slug))
    await audit(c, 'article.delete', 'article', current.id, { slug: current.slug })
    return c.json({ ok: true })
  })
}
