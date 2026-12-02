import { newId } from '@linksmyevent/content'
import { and, asc, desc, eq, gte, inArray, isNotNull, lt, or } from 'drizzle-orm'
import { guestsWithReplies, listReplies } from './app-queries'
import type { DB } from './queries'
import * as schema from './schema'

/** "Your data" (build roadmap Part 7): the download's rows and what goes into it. */

/** A download is kept this many days. */
export const EXPORT_DAYS = 7

export async function createExport(db: DB, userId: string) {
  const row = { id: newId('exp'), userId, status: 'preparing' as const, createdAt: new Date() }
  await db.insert(schema.dataExports).values(row)
  return (await getExport(db, row.id))!
}

export async function getExport(db: DB, id: string) {
  return (await db.select().from(schema.dataExports).where(eq(schema.dataExports.id, id)).get()) ?? null
}

export async function latestExport(db: DB, userId: string) {
  return (
    (await db
      .select()
      .from(schema.dataExports)
      .where(eq(schema.dataExports.userId, userId))
      .orderBy(desc(schema.dataExports.createdAt))
      .get()) ?? null
  )
}

/**
 * Downloads that count towards the day's limit: made since `since`, and either ready or still being
 * prepared (since `staleBefore`). A failed or stuck one was our problem, so it doesn't count.
 */
export async function countRecentExports(db: DB, userId: string, since: Date, staleBefore: Date) {
  const rows = await db
    .select({ id: schema.dataExports.id })
    .from(schema.dataExports)
    .where(
      and(
        eq(schema.dataExports.userId, userId),
        gte(schema.dataExports.createdAt, since),
        or(
          eq(schema.dataExports.status, 'ready'),
          and(eq(schema.dataExports.status, 'preparing'), gte(schema.dataExports.createdAt, staleBefore)),
        ),
      ),
    )
    .all()
  return rows.length
}

export async function markExportReady(db: DB, id: string, r2Key: string, now = new Date()) {
  await db
    .update(schema.dataExports)
    .set({
      status: 'ready',
      r2Key,
      readyAt: now,
      expiresAt: new Date(now.getTime() + EXPORT_DAYS * 24 * 60 * 60 * 1000),
    })
    .where(eq(schema.dataExports.id, id))
}

export async function markExportFailed(db: DB, id: string) {
  await db.update(schema.dataExports).set({ status: 'failed' }).where(eq(schema.dataExports.id, id))
}

/** Ready downloads past their 7 days whose ZIP is still stored. */
export async function expiredExports(db: DB, now = new Date()) {
  return db
    .select({ id: schema.dataExports.id, r2Key: schema.dataExports.r2Key })
    .from(schema.dataExports)
    .where(and(isNotNull(schema.dataExports.r2Key), lt(schema.dataExports.expiresAt, now)))
    .all()
}

export async function clearExportFile(db: DB, id: string) {
  await db.update(schema.dataExports).set({ r2Key: null }).where(eq(schema.dataExports.id, id))
}

/**
 * Everything a person gave us for the pages they own: each page with its guests, replies and photos. Pages
 * they only help with belong to someone else and are never included.
 */
export async function exportData(db: DB, userId: string) {
  const user = await db.select().from(schema.users).where(eq(schema.users.id, userId)).get()
  if (!user) return null
  const spaces = await db
    .select({ id: schema.workspaces.id })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.ownerUserId, userId))
    .all()
  const events = spaces.length
    ? await db
        .select()
        .from(schema.events)
        .where(
          inArray(
            schema.events.workspaceId,
            spaces.map((s) => s.id),
          ),
        )
        .orderBy(asc(schema.events.createdAt))
        .all()
    : []
  const pages = []
  for (const event of events) {
    const [{ guests }, replies, media] = await Promise.all([
      guestsWithReplies(db, event.id),
      listReplies(db, event.id),
      db
        .select({ id: schema.media.id, r2Key: schema.media.r2Key, mime: schema.media.mime })
        .from(schema.media)
        .where(eq(schema.media.eventId, event.id))
        .orderBy(asc(schema.media.createdAt))
        .all(),
    ])
    pages.push({ event, guests, replies, media })
  }
  return { user: { email: user.email, name: user.name, createdAt: user.createdAt }, pages }
}
export type ExportData = NonNullable<Awaited<ReturnType<typeof exportData>>>

/** Who asked for a download (for the "couldn't prepare" email). */
export async function exportOwnerEmail(db: DB, exportId: string) {
  const row = await db
    .select({ email: schema.users.email })
    .from(schema.dataExports)
    .innerJoin(schema.users, eq(schema.users.id, schema.dataExports.userId))
    .where(eq(schema.dataExports.id, exportId))
    .get()
  return row?.email ?? null
}
