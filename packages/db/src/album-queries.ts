import { newId } from '@linksmyevent/content'
import { and, eq, inArray, notInArray, sql, isNull } from 'drizzle-orm'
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

// ---- "Find yourself by face" (Task 6). A group's numbers (`centre`) never leave the API. ----

const f = schema.albumFaces
const fp = schema.albumFacePhotos

/** Every group of a page, with its numbers: for matching a new face only. */
export async function faceGroups(db: DB, eventId: string) {
  return db
    .select({ id: f.id, centre: f.centre, n: f.n, r2Key: f.r2Key, hidden: f.hidden })
    .from(f)
    .where(eq(f.eventId, eventId))
}

export async function addFaceGroup(
  db: DB,
  row: { id: string; eventId: string; centre: number[]; r2Key: string },
) {
  await db.insert(f).values({ ...row, n: 1 })
}

export async function moveFaceCentre(db: DB, id: string, centre: number[], n: number) {
  await db.update(f).set({ centre, n }).where(eq(f.id, id))
}

export async function linkFace(db: DB, faceId: string, photoId: string) {
  await db.insert(fp).values({ faceId, photoId }).onConflictDoNothing()
}

/**
 * Take a photo for looking at its faces: true for the one caller that gets it. Two devices sending the same
 * photo's faces at the same moment cannot both count them.
 */
export async function claimFacesLook(db: DB, eventId: string, photoId: string, now = new Date()) {
  const rows = await db
    .update(p)
    .set({ facesAt: now })
    .where(and(eq(p.eventId, eventId), eq(p.id, photoId), isNull(p.facesAt)))
    .returning({ id: p.id })
  return rows.length > 0
}

/** The look failed half way: the photo can be sent again. */
export async function unclaimFacesLook(db: DB, eventId: string, photoId: string) {
  await db
    .update(p)
    .set({ facesAt: null })
    .where(and(eq(p.eventId, eventId), eq(p.id, photoId)))
}

/** How many photos nobody has looked for faces in yet. */
export async function photosWithoutFaces(db: DB, eventId: string) {
  const rows = await db
    .select({ id: p.id })
    .from(p)
    .where(and(eq(p.eventId, eventId), sql`${p.facesAt} is null`))
    .orderBy(sql`${p}.rowid`)
  return rows.map((r) => r.id)
}

/** The people of a page, without their numbers: the one with most photos first. */
export async function faceList(db: DB, eventId: string) {
  return db
    .select({
      id: f.id,
      hidden: f.hidden,
      r2Key: f.r2Key,
      photos: sql<number>`(select count(*) from album_face_photos where face_id = ${f.id})`,
    })
    .from(f)
    .where(eq(f.eventId, eventId))
    .orderBy(sql`4 desc`, sql`${f}.rowid`)
}

export async function getFace(db: DB, eventId: string, faceId: string) {
  return db
    .select({ id: f.id, hidden: f.hidden, r2Key: f.r2Key })
    .from(f)
    .where(and(eq(f.eventId, eventId), eq(f.id, faceId)))
    .get()
}

export async function setFaceHidden(db: DB, eventId: string, faceId: string, hidden: boolean) {
  await db
    .update(f)
    .set({ hidden })
    .where(and(eq(f.eventId, eventId), eq(f.id, faceId)))
}

/** Which photos each person is in, in upload order. */
export async function facePhotoLinks(db: DB, eventId: string) {
  return db
    .select({ faceId: fp.faceId, photoId: fp.photoId })
    .from(fp)
    .innerJoin(p, eq(p.id, fp.photoId))
    .where(eq(p.eventId, eventId))
    .orderBy(sql`${p}.rowid`)
}

/** Remove the groups no photo is left in. Returns their pictures' keys, to delete the files. */
export async function dropEmptyFaces(db: DB, eventId: string) {
  const gone = await db
    .delete(f)
    .where(
      and(eq(f.eventId, eventId), sql`not exists (select 1 from album_face_photos where face_id = ${f.id})`),
    )
    .returning({ r2Key: f.r2Key })
  return gone.map((g) => g.r2Key)
}

/**
 * One person found twice: `from`'s photos move to `into`, and `from` goes. Returns its picture's key. A person
 * the couple hid stays hidden, whichever of the two groups is kept.
 */
export async function mergeFaces(
  db: DB,
  into: { id: string; centre: number[]; n: number; hidden: boolean },
  from: { id: string; r2Key: string; hidden: boolean },
) {
  if (from.hidden && !into.hidden) {
    into.hidden = true
    await db.update(f).set({ hidden: true }).where(eq(f.id, into.id))
  }
  await db.run(
    sql`insert or ignore into album_face_photos (face_id, photo_id) select ${into.id}, photo_id from album_face_photos where face_id = ${from.id}`,
  )
  await db.delete(f).where(eq(f.id, from.id))
  await moveFaceCentre(db, into.id, into.centre, into.n)
  return from.r2Key
}

/** Faces turned off: every group and link of the page goes, and its photos count as not looked at. */
export async function deleteFaces(db: DB, eventId: string) {
  await db.delete(f).where(eq(f.eventId, eventId))
  await db.update(p).set({ facesAt: null }).where(eq(p.eventId, eventId))
}
