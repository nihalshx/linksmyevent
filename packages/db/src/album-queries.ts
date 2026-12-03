import { newId } from '@linksmyevent/content'
import { and, eq, inArray, notInArray, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'

/**
 * The Pro photo album (build roadmap Part 8d, plan 2026-12-03-pro-album-faces). Photos are listed in the order
 * they were uploaded (the database's own row order), which is also how two uploads at once are ranked.
 */

const p = schema.albumPhotos
export type AlbumPhotoRow = typeof p.$inferSelect

export async function addAlbumPhoto(
  db: DB,
  input: Omit<typeof p.$inferInsert, 'id' | 'createdAt'> & { id?: string },
) {
  const id = input.id ?? newId('aph')
  await db.insert(p).values({ ...input, id })
  return id
}

/** How much a page's album holds. */
export async function albumUsage(db: DB, eventId: string) {
  const [row] = await db
    .select({ bytes: sql<number>`coalesce(sum(${p.bytes}), 0)`, photos: sql<number>`count(*)` })
    .from(p)
    .where(eq(p.eventId, eventId))
  return { bytes: Number(row?.bytes ?? 0), photos: Number(row?.photos ?? 0) }
}

/** The same, counting only this photo and the ones written before it: who came first when two arrive at once. */
export async function albumUsageUpTo(db: DB, eventId: string, photoId: string) {
  const [row] = await db
    .select({ bytes: sql<number>`coalesce(sum(${p.bytes}), 0)`, photos: sql<number>`count(*)` })
    .from(p)
    .where(
      and(eq(p.eventId, eventId), sql`${p}.rowid <= (select rowid from album_photos where id = ${photoId})`),
    )
  return { bytes: Number(row?.bytes ?? 0), photos: Number(row?.photos ?? 0) }
}

/** Photos per function id (null for none), with the first photo of each. */
export async function albumCounts(db: DB, eventId: string) {
  return db
    .select({
      functionId: p.functionId,
      photos: sql<number>`count(*)`,
      first: sql<string>`(select a.id from album_photos a where a.event_id = ${eventId} and a.function_id is ${p.functionId} order by a.rowid limit 1)`,
    })
    .from(p)
    .where(eq(p.eventId, eventId))
    .groupBy(p.functionId)
}

/**
 * One page of a section, oldest first. `functionIds` are the section's ids; `rest: true` means "More photos":
 * photos with no function, or one that is not in `functionIds` any more.
 */
export async function listAlbumPhotos(
  db: DB,
  eventId: string,
  opts: { functionIds: string[]; rest?: boolean; after?: string; limit: number },
) {
  const section = opts.rest
    ? opts.functionIds.length
      ? sql`(${p.functionId} is null or ${notInArray(p.functionId, opts.functionIds)})`
      : sql`1 = 1`
    : opts.functionIds.length
      ? inArray(p.functionId, opts.functionIds)
      : sql`1 = 0`
  return db
    .select({ id: p.id, w: p.width, h: p.height, fn: p.functionId })
    .from(p)
    .where(
      and(
        eq(p.eventId, eventId),
        section,
        opts.after
          ? sql`${p}.rowid > (select rowid from album_photos where id = ${opts.after} and event_id = ${eventId})`
          : undefined,
      ),
    )
    .orderBy(sql`${p}.rowid`)
    .limit(opts.limit)
}

/** Every photo of the album, oldest first (the guest album's list and the ZIP files). */
export async function allAlbumPhotos(db: DB, eventId: string) {
  return db
    .select({
      id: p.id,
      w: p.width,
      h: p.height,
      fn: p.functionId,
      r2Key: p.r2Key,
      bytes: p.fullBytes,
      mime: p.fullMime,
    })
    .from(p)
    .where(eq(p.eventId, eventId))
    .orderBy(sql`${p}.rowid`)
}

export async function getAlbumPhoto(db: DB, eventId: string, photoId: string) {
  return db
    .select()
    .from(p)
    .where(and(eq(p.eventId, eventId), eq(p.id, photoId)))
    .get()
}

export async function getAlbumPhotos(db: DB, eventId: string, ids: string[]) {
  if (!ids.length) return []
  return db
    .select()
    .from(p)
    .where(and(eq(p.eventId, eventId), inArray(p.id, ids)))
}

export async function deleteAlbumPhotos(db: DB, eventId: string, ids: string[]) {
  if (!ids.length) return
  await db.delete(p).where(and(eq(p.eventId, eventId), inArray(p.id, ids)))
}
