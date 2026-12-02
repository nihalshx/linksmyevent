import { newId, type Offer } from '@linksmyevent/content'
import { desc, eq, inArray, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'

/**
 * The website's settings versions, media and offers (build roadmap Part 2). Callers check `site.edit` first.
 * At most one draft and one published version exist; publishing turns the previous published version old.
 */

type Version = { number: number; data: unknown }

const latestNumber = async (db: DB) =>
  (
    await db
      .select({ n: sql<number>`coalesce(max(${schema.siteVersions.number}), 0)` })
      .from(schema.siteVersions)
      .get()
  )?.n ?? 0

const byStatus = (db: DB, status: (typeof schema.SITE_VERSION_STATUSES)[number]) =>
  db.select().from(schema.siteVersions).where(eq(schema.siteVersions.status, status)).get()

export async function getSiteDraft(db: DB): Promise<Version | null> {
  const row = await byStatus(db, 'draft')
  return row ? { number: row.number, data: row.data } : null
}

export async function getSitePublished(db: DB): Promise<Version | null> {
  const row = await byStatus(db, 'published')
  return row ? { number: row.number, data: row.data } : null
}

/**
 * Saves the one draft. `baseNumber` is the version the editor started from: the draft's own number, or the
 * published number (null when nothing is published) when there is no draft yet. Anything else is 'stale':
 * someone else changed the website meanwhile.
 */
export async function saveSiteDraft(
  db: DB,
  data: unknown,
  staffId: string,
  baseNumber: number | null,
): Promise<{ number: number } | 'stale'> {
  const draft = await byStatus(db, 'draft')
  if (draft) {
    if (baseNumber !== draft.number) return 'stale'
    await db
      .update(schema.siteVersions)
      .set({ data, createdBy: staffId, createdAt: new Date() })
      .where(eq(schema.siteVersions.id, draft.id))
    return { number: draft.number }
  }
  const published = await byStatus(db, 'published')
  if ((published?.number ?? null) !== baseNumber) return 'stale'
  const number = (await latestNumber(db)) + 1
  await db
    .insert(schema.siteVersions)
    .values({ id: newId('ssv'), number, status: 'draft', data, createdBy: staffId })
  return { number }
}

async function makePublished(db: DB, id: string) {
  await db
    .update(schema.siteVersions)
    .set({ status: 'old' })
    .where(eq(schema.siteVersions.status, 'published'))
  await db
    .update(schema.siteVersions)
    .set({ status: 'published', publishedAt: new Date() })
    .where(eq(schema.siteVersions.id, id))
}

/** The draft becomes the published version. Throws when there is no draft (callers check first). */
export async function publishSiteDraft(db: DB, staffId: string): Promise<Version> {
  const draft = await byStatus(db, 'draft')
  if (!draft) throw new Error('no_draft')
  await makePublished(db, draft.id)
  await db.update(schema.siteVersions).set({ createdBy: staffId }).where(eq(schema.siteVersions.id, draft.id))
  return { number: draft.number, data: draft.data }
}

export async function listSiteVersions(db: DB, limit = 20) {
  return db
    .select({
      number: schema.siteVersions.number,
      status: schema.siteVersions.status,
      createdBy: schema.siteVersions.createdBy,
      createdAt: schema.siteVersions.createdAt,
      publishedAt: schema.siteVersions.publishedAt,
    })
    .from(schema.siteVersions)
    .orderBy(desc(schema.siteVersions.number))
    .limit(limit)
}

/**
 * "Go back": publishes a copy of version `number` as a new version on top, so history only grows. Any
 * unpublished draft is dropped, so nothing half-made survives the undo.
 */
export async function republishSite(db: DB, number: number, staffId: string): Promise<Version> {
  const source = await db
    .select()
    .from(schema.siteVersions)
    .where(eq(schema.siteVersions.number, number))
    .get()
  if (!source) throw new Error('no_version')
  // Numbers never repeat, so a dropped draft's number is not reused.
  const next = (await latestNumber(db)) + 1
  await db.delete(schema.siteVersions).where(eq(schema.siteVersions.status, 'draft'))
  const id = newId('ssv')
  await db
    .insert(schema.siteVersions)
    .values({ id, number: next, status: 'old', data: source.data, createdBy: staffId })
  await makePublished(db, id)
  return { number: next, data: source.data }
}

// ---------------------------------------------------------------- media

export type SiteMediaRow = typeof schema.siteMedia.$inferSelect

export async function addSiteMedia(db: DB, row: Omit<typeof schema.siteMedia.$inferInsert, 'createdAt'>) {
  await db.insert(schema.siteMedia).values(row)
}

export const listSiteMedia = (db: DB) =>
  db.select().from(schema.siteMedia).orderBy(desc(schema.siteMedia.createdAt))

export async function getSiteMedia(db: DB, id: string): Promise<SiteMediaRow | null> {
  return (await db.select().from(schema.siteMedia).where(eq(schema.siteMedia.id, id)).get()) ?? null
}

export async function deleteSiteMedia(db: DB, id: string) {
  await db.delete(schema.siteMedia).where(eq(schema.siteMedia.id, id))
}

/** The library songs couples can choose (build roadmap Part 8), newest first. */
export const listLibrarySongs = (db: DB) =>
  db
    .select({ id: schema.siteMedia.id, title: schema.siteMedia.name })
    .from(schema.siteMedia)
    .where(eq(schema.siteMedia.kind, 'song'))
    .orderBy(desc(schema.siteMedia.createdAt))

/** How many pages chose this library song (in their draft). */
export async function pagesUsingSong(db: DB, songId: string): Promise<number> {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.events)
    .where(sql`json_extract(${schema.events.draftContent}, '$.music.song.id') = ${songId}`)
    .get()
  return Number(row?.n ?? 0)
}

export const siteMediaByIds = (db: DB, ids: string[]) =>
  ids.length
    ? db.select().from(schema.siteMedia).where(inArray(schema.siteMedia.id, ids))
    : Promise.resolve([])

// ---------------------------------------------------------------- offers

export async function listOffers(db: DB): Promise<Offer[]> {
  const rows = await db.select().from(schema.offers).orderBy(desc(schema.offers.updatedAt))
  return rows.map((r) => r.data as Offer)
}

export async function getOffer(db: DB, id: string): Promise<Offer | null> {
  const row = await db.select().from(schema.offers).where(eq(schema.offers.id, id)).get()
  return row ? (row.data as Offer) : null
}

/** Inserts or replaces an offer (validated by the caller with OfferSchema). */
export async function saveOffer(db: DB, offer: Offer, staffId: string) {
  await db
    .insert(schema.offers)
    .values({ id: offer.id, data: offer, createdBy: staffId })
    .onConflictDoUpdate({ target: schema.offers.id, set: { data: offer, updatedAt: new Date() } })
}

export async function deleteOffer(db: DB, id: string) {
  await db.delete(schema.offers).where(eq(schema.offers.id, id))
}
