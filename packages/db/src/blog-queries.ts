import { newId, type Topic } from '@linksmyevent/content'
import { desc, eq } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'
import type { ArticleStatus } from './schema'

/** Blog articles (build roadmap Part 7). Callers check staff permissions first. */

export type ArticleRow = typeof schema.articles.$inferSelect

export interface ArticleFields {
  title: string
  slug: string
  topic: Topic
  body: string
  seoTitle: string
  seoDescription: string
  coverMediaId: string | null
}

/** Every article without its words, the newest change first. */
export async function listArticles(db: DB) {
  return db
    .select({
      id: schema.articles.id,
      slug: schema.articles.slug,
      title: schema.articles.title,
      topic: schema.articles.topic,
      status: schema.articles.status,
      publishedAt: schema.articles.publishedAt,
      updatedAt: schema.articles.updatedAt,
    })
    .from(schema.articles)
    .orderBy(desc(schema.articles.updatedAt))
    .all()
}
export async function getArticle(db: DB, id: string) {
  return db.select().from(schema.articles).where(eq(schema.articles.id, id)).get()
}

export async function getArticleBySlug(db: DB, slug: string) {
  return db.select().from(schema.articles).where(eq(schema.articles.slug, slug)).get()
}

export async function createArticle(
  db: DB,
  input: ArticleFields & { createdBy: string },
): Promise<ArticleRow> {
  return (await db
    .insert(schema.articles)
    .values({ id: newId('art'), ...input })
    .returning()
    .get()) as ArticleRow
}

export async function updateArticle(db: DB, id: string, patch: Partial<ArticleFields>) {
  await db.update(schema.articles).set(patch).where(eq(schema.articles.id, id))
}

export async function setArticleStatus(db: DB, id: string, status: ArticleStatus, at: Date | null) {
  await db.update(schema.articles).set({ status, publishedAt: at }).where(eq(schema.articles.id, id))
}

export async function deleteArticle(db: DB, id: string) {
  await db.delete(schema.articles).where(eq(schema.articles.id, id))
}

/** Published articles with their words, the newest first: what publishing writes to KV. */
export async function publishedArticles(db: DB) {
  return db
    .select()
    .from(schema.articles)
    .where(eq(schema.articles.status, 'published'))
    .orderBy(desc(schema.articles.publishedAt))
    .all()
}
