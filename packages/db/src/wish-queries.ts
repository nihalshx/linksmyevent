import { newId } from '@linksmyevent/content'
import { and, desc, eq, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'
import type { WishStatus } from './schema'

/** Guests' wishes (build roadmap Part 8). Callers check roles and the page first. */

export type WishRow = typeof schema.wishes.$inferSelect
export const WISHES_PER_PAGE = 1000

/**
 * Stores a new wish unless the page already has WISHES_PER_PAGE of them (checked in the same statement, so two
 * guests at once can't go past it). Returns null when the page is full.
 */
export async function addWish(
  db: DB,
  input: { eventId: string; name: string; message: string; ipHash?: string },
): Promise<{ id: string } | null> {
  const id = newId('wsh')
  const now = new Date().toISOString()
  const res = await db.run(sql`
    INSERT INTO wishes (id, event_id, name, message, status, ip_hash, created_at)
    SELECT ${id}, ${input.eventId}, ${input.name}, ${input.message}, 'new', ${input.ipHash ?? null}, ${now}
    WHERE (SELECT COUNT(*) FROM wishes WHERE event_id = ${input.eventId}) < ${WISHES_PER_PAGE}`)
  return res.meta.changes > 0 ? { id } : null
}

/** Every wish for the page, newest first (for the couple's inbox and the data download). */
export async function listWishes(db: DB, eventId: string): Promise<WishRow[]> {
  return db
    .select()
    .from(schema.wishes)
    .where(eq(schema.wishes.eventId, eventId))
    .orderBy(desc(schema.wishes.createdAt), desc(schema.wishes.id))
    .all()
}

/** Shows or hides one wish of this page. False when the wish isn't this page's. */
export async function setWishStatus(db: DB, eventId: string, wishId: string, status: WishStatus) {
  const row = await db
    .update(schema.wishes)
    .set({ status })
    .where(and(eq(schema.wishes.id, wishId), eq(schema.wishes.eventId, eventId)))
    .returning({ id: schema.wishes.id })
    .get()
  return Boolean(row)
}

/** Delete one wish for good (a guest asked for it to go). False if it isn't on this page. */
export async function deleteWish(db: DB, eventId: string, wishId: string) {
  const row = await db
    .delete(schema.wishes)
    .where(and(eq(schema.wishes.id, wishId), eq(schema.wishes.eventId, eventId)))
    .returning({ id: schema.wishes.id })
    .get()
  return Boolean(row)
}

/** The wishes the page shows, newest first. */
export async function shownWishes(db: DB, eventId: string, limit = 60) {
  return db
    .select({
      id: schema.wishes.id,
      name: schema.wishes.name,
      message: schema.wishes.message,
      createdAt: schema.wishes.createdAt,
    })
    .from(schema.wishes)
    .where(and(eq(schema.wishes.eventId, eventId), eq(schema.wishes.status, 'shown')))
    .orderBy(desc(schema.wishes.createdAt), desc(schema.wishes.id))
    .limit(limit)
    .all()
}

export async function countWishes(db: DB, eventId: string): Promise<number> {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.wishes)
    .where(eq(schema.wishes.eventId, eventId))
    .get()
  return Number(row?.n ?? 0)
}

/** How many wishes are new, shown and hidden. */
export async function wishCounts(db: DB, eventId: string): Promise<Record<WishStatus, number>> {
  const rows = await db
    .select({ status: schema.wishes.status, n: sql<number>`count(*)` })
    .from(schema.wishes)
    .where(eq(schema.wishes.eventId, eventId))
    .groupBy(schema.wishes.status)
    .all()
  const out: Record<WishStatus, number> = { new: 0, shown: 0, hidden: 0 }
  for (const r of rows) out[r.status] = Number(r.n)
  return out
}
