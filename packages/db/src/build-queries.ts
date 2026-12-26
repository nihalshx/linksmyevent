import { newId, type BuildChange, type BuildRequest } from '@linksmyevent/content'
import { and, desc, eq, getTableColumns, inArray, isNull, ne, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { DB } from './queries'
import * as schema from './schema'

/** Built for you (build roadmap Part 8d). Callers check who is asking first. */

export type BuildRow = typeof schema.buildRequests.$inferSelect
export type BuildStatus = (typeof schema.BUILD_STATUSES)[number]

/** While a request is in one of these, its assigned staff member may open the page. */
export const BUILD_OPEN_TO_BUILDER = ['building', 'with_couple'] as const

/**
 * Stores a new request unless this person already has one that is not done (checked in the same statement,
 * so two taps at once make one request). Returns null when one is already open.
 */
export async function createBuild(
  db: DB,
  input: { workspaceId: string; eventId: string; userId: string; details: BuildRequest },
): Promise<BuildRow | null> {
  const id = newId('bld')
  const now = new Date().toISOString()
  const res = await db.run(sql`
    INSERT INTO build_requests (id, workspace_id, event_id, user_id, status, details, changes, created_at, updated_at)
    SELECT ${id}, ${input.workspaceId}, ${input.eventId}, ${input.userId}, 'new', ${JSON.stringify(input.details)}, '[]', ${now}, ${now}
    WHERE NOT EXISTS (SELECT 1 FROM build_requests WHERE user_id = ${input.userId} AND status <> 'done')`)
  return res.meta.changes > 0 ? ((await getBuild(db, id)) ?? null) : null
}

export async function getBuild(db: DB, id: string) {
  return db.select().from(schema.buildRequests).where(eq(schema.buildRequests.id, id)).get()
}

export async function openBuildOf(db: DB, userId: string) {
  return db
    .select()
    .from(schema.buildRequests)
    .where(and(eq(schema.buildRequests.userId, userId), ne(schema.buildRequests.status, 'done')))
    .get()
}

/** A person's own requests, newest first. */
export async function listBuildsOf(db: DB, userId: string) {
  return db
    .select()
    .from(schema.buildRequests)
    .where(eq(schema.buildRequests.userId, userId))
    .orderBy(desc(schema.buildRequests.createdAt))
    .all()
}

/** The team's queue: every request with who asked and who is building it. Open ones first, then newest. */
export async function listBuilds(db: DB, limit = 200) {
  const builder = alias(schema.users, 'builder')
  return db
    .select({
      ...getTableColumns(schema.buildRequests),
      askedBy: schema.users.email,
      builderEmail: builder.email,
      builderName: builder.name,
    })
    .from(schema.buildRequests)
    .innerJoin(schema.users, eq(schema.users.id, schema.buildRequests.userId))
    .leftJoin(builder, eq(builder.id, schema.buildRequests.assignedUserId))
    .orderBy(sql`${schema.buildRequests.status} = 'done'`, desc(schema.buildRequests.createdAt))
    .limit(limit)
    .all()
}

export async function getBuildForAdmin(db: DB, id: string) {
  const builder = alias(schema.users, 'builder')
  return db
    .select({
      ...getTableColumns(schema.buildRequests),
      askedBy: schema.users.email,
      builderEmail: builder.email,
      builderName: builder.name,
    })
    .from(schema.buildRequests)
    .innerJoin(schema.users, eq(schema.users.id, schema.buildRequests.userId))
    .leftJoin(builder, eq(builder.id, schema.buildRequests.assignedUserId))
    .where(eq(schema.buildRequests.id, id))
    .get()
}

/**
 * Moves a request from one of `from` to `to` (and assigns it, when given). False when it was not in `from`:
 * two staff tapping "Start" at once give the page to one of them only.
 */
export async function moveBuild(
  db: DB,
  id: string,
  from: readonly BuildStatus[],
  to: BuildStatus,
  assignedUserId?: string,
): Promise<boolean> {
  const res = await db
    .update(schema.buildRequests)
    .set({ status: to, updatedAt: new Date(), ...(assignedUserId ? { assignedUserId } : {}) })
    .where(and(eq(schema.buildRequests.id, id), inArray(schema.buildRequests.status, [...from])))
    .run()
  return res.meta.changes > 0
}

/** How many change notes a request keeps (the newest). */
const KEEP_CHANGES = 50

/**
 * The couple's change note. A request the couple was checking goes back to "building". The note is added in
 * one statement, so two notes sent at the same moment are both kept.
 */
export async function addBuildChange(db: DB, build: Pick<BuildRow, 'id'>, change: BuildChange) {
  const b = schema.buildRequests
  await db
    .update(b)
    .set({
      changes: sql`json_insert(${b.changes}, '$[#]', json(${JSON.stringify(change)}))`,
      status: sql`case when ${b.status} = 'with_couple' then 'building' else ${b.status} end`,
      updatedAt: new Date(),
    })
    .where(eq(b.id, build.id))
  const row = await db.select({ changes: b.changes }).from(b).where(eq(b.id, build.id)).get()
  if (row && row.changes.length > KEEP_CHANGES)
    await db
      .update(b)
      .set({ changes: row.changes.slice(-KEEP_CHANGES) })
      .where(eq(b.id, build.id))
}

/**
 * The one way our team opens a couple's page: this user is the assigned builder of a request for this page
 * that is being built or checked, and is still on the team. Null for everyone else.
 */
export async function builderAccess(db: DB, eventId: string, userId: string) {
  return db
    .select({
      event: schema.events,
      buildId: schema.buildRequests.id,
      staffId: schema.staff.id,
      role: schema.staff.role,
      twoFactorEnabled: schema.staff.twoFactorEnabled,
    })
    .from(schema.buildRequests)
    .innerJoin(schema.events, eq(schema.events.id, schema.buildRequests.eventId))
    .innerJoin(schema.staff, and(eq(schema.staff.userId, userId), isNull(schema.staff.removedAt)))
    .where(
      and(
        eq(schema.buildRequests.eventId, eventId),
        eq(schema.buildRequests.assignedUserId, userId),
        inArray(schema.buildRequests.status, [...BUILD_OPEN_TO_BUILDER]),
      ),
    )
    .get()
}

/** The pages this staff member is building now, for their page list in the account. */
export async function listBuilderEvents(db: DB, userId: string) {
  return db
    .select({
      id: schema.events.id,
      workspaceId: schema.events.workspaceId,
      slug: schema.events.slug,
      title: schema.events.title,
      occasion: schema.events.occasion,
      status: schema.events.status,
      mainDate: schema.events.mainDate,
      publishedAt: schema.events.publishedAt,
      updatedAt: schema.events.updatedAt,
    })
    .from(schema.buildRequests)
    .innerJoin(schema.events, eq(schema.events.id, schema.buildRequests.eventId))
    .innerJoin(schema.staff, and(eq(schema.staff.userId, userId), isNull(schema.staff.removedAt)))
    .where(
      and(
        eq(schema.buildRequests.assignedUserId, userId),
        inArray(schema.buildRequests.status, [...BUILD_OPEN_TO_BUILDER]),
      ),
    )
    .all()
}

/**
 * Removes a draft page that was made for a request that then was not stored. Never a live page, and never one a
 * request already sits on: deleting the page would take that request with it.
 */
export async function deleteUnusedDraft(db: DB, eventId: string) {
  await db
    .delete(schema.events)
    .where(
      and(
        eq(schema.events.id, eventId),
        eq(schema.events.status, 'draft'),
        sql`NOT EXISTS (SELECT 1 FROM build_requests WHERE event_id = ${eventId})`,
      ),
    )
}

/** The email of the staff member building a request (for "the couple asked for changes"). */
export async function builderEmail(db: DB, build: Pick<BuildRow, 'assignedUserId'>) {
  if (!build.assignedUserId) return null
  const row = await db
    .select({ email: schema.users.email })
    .from(schema.users)
    .where(eq(schema.users.id, build.assignedUserId))
    .get()
  return row?.email ?? null
}

export async function getEventById(db: DB, eventId: string) {
  return db.select().from(schema.events).where(eq(schema.events.id, eventId)).get()
}
