import { ARTICLE_TOPICS, type ArticleCard, type PublishedArticle } from '@linksmyevent/content'
import type { SiteKv } from './settings'

/**
 * The "Ideas" articles for pages rendered on request (build roadmap Part 7). Admin publishes them to KV
 * (blog:index, blog:post:<slug>); reads use a one-minute edge cache. Anything missing, broken or malformed
 * gives an empty list or no article, never an error page.
 */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const isCard = (v: unknown): v is ArticleCard => {
  const a = v as Partial<ArticleCard> | null
  return (
    !!a &&
    typeof a.slug === 'string' &&
    SLUG.test(a.slug) &&
    typeof a.title === 'string' &&
    (ARTICLE_TOPICS as readonly unknown[]).includes(a.topic) &&
    Number.isFinite(a.minutes) &&
    typeof a.publishedAt === 'string'
  )
}

async function read<T>(kv: SiteKv | undefined, key: string): Promise<T | null> {
  if (!kv) return null
  try {
    return (await kv.get<T>(key, { type: 'json', cacheTtl: 60 })) ?? null
  } catch {
    return null
  }
}

export async function loadArticles(kv: SiteKv | undefined): Promise<ArticleCard[]> {
  const list = await read<unknown>(kv, 'blog:index')
  return Array.isArray(list) ? list.filter(isCard) : []
}

export async function loadArticle(kv: SiteKv | undefined, slug: string): Promise<PublishedArticle | null> {
  if (!SLUG.test(slug) || slug.length > 80) return null
  const a = await read<PublishedArticle>(kv, `blog:post:${slug}`)
  return isCard(a) && typeof a.body === 'string' ? a : null
}
