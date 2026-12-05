import type { EventContent } from '@linksmyevent/content'
import { newId } from '@linksmyevent/content'
import { and, desc, eq, notInArray, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'

/** Page history (build roadmap Part 8). Each publish adds one; the newest PAGE_VERSIONS_KEPT stay. */
export const PAGE_VERSIONS_KEPT = 30
/** Insertion order: two publishes in the same millisecond still sort right. */
const newestFirst = sql`rowid`

export async function addPageVersion(
  db: DB,
  input: {
    eventId: string
    content: EventContent
    templateId: string
    templateVersion: string
    summary: string
    publishedBy: string | null
  },
) {
  const id = newId('pgv')
  await db.insert(schema.pageVersions).values({ id, ...input })
  const keep = await db
    .select({ id: schema.pageVersions.id })
    .from(schema.pageVersions)
    .where(eq(schema.pageVersions.eventId, input.eventId))
    .orderBy(desc(newestFirst))
    .limit(PAGE_VERSIONS_KEPT)
    .all()
  await db.delete(schema.pageVersions).where(
    and(
      eq(schema.pageVersions.eventId, input.eventId),
      notInArray(
        schema.pageVersions.id,
        keep.map((k) => k.id),
      ),
    ),
  )
  return id
}

/** Newest first, without the content. */
export async function listPageVersions(db: DB, eventId: string) {
  return db
    .select({
      id: schema.pageVersions.id,
      summary: schema.pageVersions.summary,
      createdAt: schema.pageVersions.createdAt,
    })
    .from(schema.pageVersions)
    .where(eq(schema.pageVersions.eventId, eventId))
    .orderBy(desc(newestFirst))
    .all()
}

export async function getPageVersion(db: DB, eventId: string, id: string) {
  return (
    (await db
      .select()
      .from(schema.pageVersions)
      .where(and(eq(schema.pageVersions.id, id), eq(schema.pageVersions.eventId, eventId)))
      .get()) ?? null
  )
}

/** What the page showed after its last publish (null before the first one this feature saw). */
export async function latestPageVersion(db: DB, eventId: string) {
  return (
    (await db
      .select()
      .from(schema.pageVersions)
      .where(eq(schema.pageVersions.eventId, eventId))
      .orderBy(desc(newestFirst))
      .limit(1)
      .get()) ?? null
  )
}

/** The ids of the page's photos that still exist. */
export async function existingMediaIds(db: DB, eventId: string) {
  const rows = await db
    .select({ id: schema.media.id })
    .from(schema.media)
    .where(eq(schema.media.eventId, eventId))
    .all()
  return new Set(rows.map((r) => r.id))
}

/**
 * Live pages whose last publish used this design at another version: the pages a fix version can move
 * (docs/03-template-spec.md, Publishing). Oldest pages first, a batch at a time.
 */
export async function livePagesOnOtherVersion(db: DB, templateId: string, version: string, limit = 100) {
  return db.all<{ eventId: string }>(sql`
    SELECT e.id AS eventId FROM events e
    JOIN page_versions pv ON pv.rowid = (SELECT MAX(rowid) FROM page_versions WHERE event_id = e.id)
    WHERE e.status = 'live' AND pv.template_id = ${templateId} AND pv.template_version <> ${version}
    ORDER BY e.rowid LIMIT ${limit}`)
}

export async function countLivePagesOnOtherVersion(db: DB, templateId: string, version: string) {
  const row = await db.get<{ n: number }>(sql`
    SELECT COUNT(*) AS n FROM events e
    JOIN page_versions pv ON pv.rowid = (SELECT MAX(rowid) FROM page_versions WHERE event_id = e.id)
    WHERE e.status = 'live' AND pv.template_id = ${templateId} AND pv.template_version <> ${version}`)
  return row?.n ?? 0
}
