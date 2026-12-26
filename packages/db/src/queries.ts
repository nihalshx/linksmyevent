import {
  EventContentSchema,
  checkSlug,
  newId,
  type EventContent,
  type EventContentInput,
} from '@linksmyevent/content'
import { and, desc, eq, gte, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import type { DrizzleD1Database } from 'drizzle-orm/d1'
import * as schema from './schema'
import type { Attending, Role, StaffRole } from './schema'

export type DB = DrizzleD1Database<typeof schema>

/**
 * D1 allows at most 100 bound values in one statement. Bulk inserts (guest import, phase 2) must be
 * split so rows x columns stays under that: use chunk(rows, Math.floor(100 / columns)).
 */
export const D1_MAX_BOUND_VALUES = 100
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** Thrown for problems the person can fix. `code` goes into the API error shape. */
export class DbError extends Error {
  constructor(
    readonly code: 'slug_invalid' | 'slug_taken' | 'one_page' | 'content_invalid' | 'not_found' | 'forbidden',
    message: string,
  ) {
    super(message)
  }
}

// ---------------------------------------------------------------- workspaces

const RANK: Record<Role, number> = { viewer: 1, editor: 2, owner: 3 }

/** Every couple gets one personal workspace on first sign-in (docs/01-architecture.md, Workspaces). */
export async function ensurePersonalWorkspace(db: DB, user: { id: string; name?: string | null }) {
  const existing = await db
    .select({ id: schema.workspaces.id })
    .from(schema.workspaces)
    .where(and(eq(schema.workspaces.ownerUserId, user.id), eq(schema.workspaces.kind, 'personal')))
    .get()
  if (existing) return existing.id

  const id = newId('wsp')
  const first = user.name?.trim().split(/\s+/)[0]
  await db.batch([
    db.insert(schema.workspaces).values({
      id,
      name: first ? `${first}’s events` : 'My events',
      kind: 'personal',
      ownerUserId: user.id,
    }),
    db.insert(schema.workspaceMembers).values({ workspaceId: id, userId: user.id, role: 'owner' }),
  ])
  return id
}

export async function getRole(db: DB, workspaceId: string, userId: string): Promise<Role | null> {
  const row = await db
    .select({ role: schema.workspaceMembers.role })
    .from(schema.workspaceMembers)
    .where(
      and(eq(schema.workspaceMembers.workspaceId, workspaceId), eq(schema.workspaceMembers.userId, userId)),
    )
    .get()
  return row?.role ?? null
}

export function roleAtLeast(role: Role | null, needed: Role): boolean {
  return role !== null && RANK[role] >= RANK[needed]
}

export async function listUserWorkspaces(db: DB, userId: string) {
  return db
    .select({
      id: schema.workspaces.id,
      name: schema.workspaces.name,
      kind: schema.workspaces.kind,
      planId: schema.workspaces.planId,
      role: schema.workspaceMembers.role,
    })
    .from(schema.workspaceMembers)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.workspaceMembers.workspaceId))
    .where(eq(schema.workspaceMembers.userId, userId))
    .all()
}

// ---------------------------------------------------------------- events

/**
 * True when no page uses this link name now and no other page keeps it as an old link. `eventId`: the page
 * asking, whose own old names stay open to it (switching back).
 */
export async function isSlugAvailable(db: DB, slug: string, eventId?: string): Promise<boolean> {
  const check = checkSlug(slug)
  if (!check.ok) return false
  const row = await db
    .select({ id: schema.events.id })
    .from(schema.events)
    .where(eq(schema.events.slug, check.slug))
    .get()
  if (row) return false
  const kept = await db
    .select({ eventId: schema.oldLinks.eventId })
    .from(schema.oldLinks)
    .where(eq(schema.oldLinks.slug, check.slug))
    .get()
  return !kept || kept.eventId === eventId
}

/** Old names a page keeps at most; the oldest goes first. */
export const OLD_LINKS_PER_PAGE = 3

/** Remembers a page's earlier name; returns the names dropped to stay within OLD_LINKS_PER_PAGE. */
export async function keepOldLink(db: DB, eventId: string, slug: string): Promise<string[]> {
  await db.insert(schema.oldLinks).values({ slug, eventId }).onConflictDoNothing()
  const rows = await db
    .select({ slug: schema.oldLinks.slug })
    .from(schema.oldLinks)
    .where(eq(schema.oldLinks.eventId, eventId))
    .orderBy(desc(schema.oldLinks.createdAt), desc(sql`rowid`))
    .all()
  const dropped = rows.slice(OLD_LINKS_PER_PAGE).map((r) => r.slug)
  if (dropped.length) await db.delete(schema.oldLinks).where(inArray(schema.oldLinks.slug, dropped))
  return dropped
}

/** The page took this name back (or never needs it again): it is no longer an old link. */
export async function forgetOldLink(db: DB, eventId: string, slug: string) {
  await db
    .delete(schema.oldLinks)
    .where(and(eq(schema.oldLinks.eventId, eventId), eq(schema.oldLinks.slug, slug)))
}

/** Every old name these pages keep (to clear their KV keys when the pages go). */
export async function oldLinksOf(db: DB, eventIds: string[]): Promise<string[]> {
  if (!eventIds.length) return []
  const rows = await db
    .select({ slug: schema.oldLinks.slug })
    .from(schema.oldLinks)
    .where(inArray(schema.oldLinks.eventId, eventIds))
    .all()
  return rows.map((r) => r.slug)
}

function parseContent(input: EventContentInput): EventContent {
  const result = EventContentSchema.safeParse(input)
  if (!result.success)
    throw new DbError('content_invalid', result.error.issues[0]?.message ?? 'Please check your page.')
  return result.data
}

export async function createEvent(
  db: DB,
  input: { workspaceId: string; slug: string; content: EventContentInput },
) {
  const check = checkSlug(input.slug)
  if (!check.ok) throw new DbError('slug_invalid', check.message)
  const content = parseContent(input.content)
  if (!(await isSlugAvailable(db, check.slug))) {
    throw new DbError('slug_taken', 'Someone already has that link name. Try another.')
  }
  const row = {
    id: newId('evt'),
    workspaceId: input.workspaceId,
    slug: check.slug,
    occasion: content.occasion,
    title: content.title,
    status: 'draft' as const,
    draftContent: content,
    mainDate: content.mainDate,
  }
  await db.insert(schema.events).values(row)
  return row
}

/** The account's page, when it has one (its first, should an old account hold more). */
export async function pageOfWorkspace(db: DB, workspaceId: string) {
  return db
    .select()
    .from(schema.events)
    .where(eq(schema.events.workspaceId, workspaceId))
    .orderBy(sql`rowid`)
    .limit(1)
    .get()
}

/**
 * One account, one page, one link (owner, 26 Dec 2026). Makes the account's page, or refuses when it has one.
 * Two taps at once both write; the one the database wrote first stays.
 */
export async function createOnlyEvent(
  db: DB,
  input: { workspaceId: string; slug: string; content: EventContentInput },
) {
  const refuse = () =>
    new DbError(
      'one_page',
      'Your account has one page and one link. You can change its design, names and dates at any time.',
    )
  if (await pageOfWorkspace(db, input.workspaceId)) throw refuse()
  let row: Awaited<ReturnType<typeof createEvent>>
  try {
    row = await createEvent(db, input)
  } catch (err) {
    // The other tap took the same free link name a moment before.
    if (await pageOfWorkspace(db, input.workspaceId)) throw refuse()
    throw err
  }
  if ((await pageOfWorkspace(db, input.workspaceId))?.id === row.id) return row
  await db.delete(schema.events).where(eq(schema.events.id, row.id))
  throw refuse()
}

export async function saveDraft(db: DB, eventId: string, input: EventContentInput) {
  const content = parseContent(input)
  await db
    .update(schema.events)
    .set({
      draftContent: content,
      title: content.title,
      occasion: content.occasion,
      mainDate: content.mainDate,
    })
    .where(eq(schema.events.id, eventId))
  return content
}

/**
 * The only way the API should load an event for a signed-in person: returns null unless they
 * are a member of the event's workspace with at least `needed` role.
 */
export async function getEventForUser(db: DB, eventId: string, userId: string, needed: Role = 'viewer') {
  const row = await db
    .select({ event: schema.events, role: schema.workspaceMembers.role })
    .from(schema.events)
    .innerJoin(
      schema.workspaceMembers,
      and(
        eq(schema.workspaceMembers.workspaceId, schema.events.workspaceId),
        eq(schema.workspaceMembers.userId, userId),
      ),
    )
    .where(eq(schema.events.id, eventId))
    .get()
  if (!row || !roleAtLeast(row.role, needed)) return null
  return row
}

export async function listWorkspaceEvents(db: DB, workspaceId: string) {
  return db
    .select({
      id: schema.events.id,
      slug: schema.events.slug,
      title: schema.events.title,
      status: schema.events.status,
      mainDate: schema.events.mainDate,
      publishedAt: schema.events.publishedAt,
    })
    .from(schema.events)
    .where(eq(schema.events.workspaceId, workspaceId))
    .orderBy(desc(schema.events.createdAt))
    .all()
}

export async function getEventBySlug(db: DB, slug: string) {
  return db.select().from(schema.events).where(eq(schema.events.slug, slug.toLowerCase())).get()
}

// ---------------------------------------------------------------- RSVP

export interface RsvpInput {
  eventId: string
  name: string
  phone?: string | undefined
  attending: Attending
  guestCount: number
  food?: string | undefined
  message?: string | undefined
  answers?: Record<string, string | boolean> | undefined
  functions: { functionId: string; attending: boolean; count: number }[]
  ipHash?: string | undefined
  guestId?: string | undefined
}

const DUPLICATE_WINDOW_MS = 10 * 60 * 1000

/**
 * Save a reply. Duplicate rule (phase 1 task 1.9): the same phone number for this event updates
 * the earlier reply (a guest changing their mind); with no phone, the same name within 10 minutes
 * updates it (a double tap or a quick correction). Otherwise it is a new reply.
 */
export async function saveRsvp(db: DB, input: RsvpInput, now = new Date()) {
  const r = schema.rsvps
  const existing = input.phone
    ? await db
        .select({ id: r.id })
        .from(r)
        .where(and(eq(r.eventId, input.eventId), eq(r.phone, input.phone)))
        .orderBy(desc(r.createdAt))
        .get()
    : await db
        .select({ id: r.id })
        .from(r)
        .where(
          and(
            eq(r.eventId, input.eventId),
            sql`lower(${r.name}) = ${input.name.trim().toLowerCase()}`,
            gte(r.createdAt, new Date(now.getTime() - DUPLICATE_WINDOW_MS)),
          ),
        )
        .orderBy(desc(r.createdAt))
        .get()

  const values = {
    name: input.name.trim(),
    phone: input.phone ?? null,
    attending: input.attending,
    guestCount: input.attending === 'no' ? 0 : input.guestCount,
    food: input.food ?? null,
    message: input.message ?? null,
    answers: input.answers ?? {},
    ipHash: input.ipHash ?? null,
    guestId: input.guestId ?? null,
  }
  const id = existing?.id ?? newId('rsv')
  const fnRows = input.functions.map((f) => ({
    rsvpId: id,
    functionId: f.functionId,
    attending: f.attending,
    count: f.attending ? f.count : 0,
  }))

  const write = existing
    ? db
        .update(r)
        .set({ ...values, updatedAt: now })
        .where(eq(r.id, id))
    : db.insert(r).values({ id, eventId: input.eventId, ...values, createdAt: now, updatedAt: now })
  const clear = db.delete(schema.rsvpFunctionAnswers).where(eq(schema.rsvpFunctionAnswers.rsvpId, id))
  if (fnRows.length) await db.batch([write, clear, db.insert(schema.rsvpFunctionAnswers).values(fnRows)])
  else await db.batch([write, clear])
  return { id, updated: Boolean(existing) }
}

/**
 * Two replies can pass the limit check at the same moment. After saving a new reply, ask where it
 * stands in the order they were saved: one past the limit is removed again. True when it was removed.
 */
export async function removeReplyPastLimit(db: DB, eventId: string, rsvpId: string, limit: number) {
  const r = schema.rsvps
  const row = await db
    .select({
      place: sql<number>`(select count(*) from rsvps a where a.event_id = ${eventId} and a.rowid <= ${r}.rowid)`,
    })
    .from(r)
    .where(and(eq(r.id, rsvpId), eq(r.eventId, eventId)))
    .get()
  if (!row || row.place <= limit) return false
  await db.batch([
    db.delete(schema.rsvpFunctionAnswers).where(eq(schema.rsvpFunctionAnswers.rsvpId, rsvpId)),
    db.delete(r).where(eq(r.id, rsvpId)),
  ])
  return true
}

export interface RsvpSummary {
  replies: number
  /** People, not replies: a "yes" for 4 counts 4. */
  coming: number
  notComing: number
  maybe: number
  perFunction: Record<string, { coming: number; notComing: number }>
  food: Record<string, number>
  /** People coming to each function, by food choice (for the caterer). */
  foodPerFunction: Record<string, Record<string, number>>
}

/** The numbers on the couple's Home screen. */
export async function rsvpSummary(db: DB, eventId: string): Promise<RsvpSummary> {
  const r = schema.rsvps
  const a = schema.rsvpFunctionAnswers
  const [totals, byFood, byFunction, byFunctionFood] = await db.batch([
    db
      .select({
        attending: r.attending,
        replies: sql<number>`count(*)`,
        people: sql<number>`sum(${r.guestCount})`,
      })
      .from(r)
      .where(eq(r.eventId, eventId))
      .groupBy(r.attending),
    db
      .select({ food: r.food, people: sql<number>`sum(${r.guestCount})` })
      .from(r)
      .where(and(eq(r.eventId, eventId), eq(r.attending, 'yes')))
      .groupBy(r.food),
    db
      .select({
        functionId: a.functionId,
        coming: sql<number>`sum(case when ${a.attending} then ${a.count} else 0 end)`,
        notComing: sql<number>`sum(case when ${a.attending} then 0 else 1 end)`,
      })
      .from(a)
      .innerJoin(r, eq(r.id, a.rsvpId))
      .where(eq(r.eventId, eventId))
      .groupBy(a.functionId),
    db
      .select({ functionId: a.functionId, food: r.food, people: sql<number>`sum(${a.count})` })
      .from(a)
      .innerJoin(r, eq(r.id, a.rsvpId))
      .where(and(eq(r.eventId, eventId), eq(a.attending, true), isNotNull(r.food)))
      .groupBy(a.functionId, r.food),
  ])
  const summary: RsvpSummary = {
    replies: 0,
    coming: 0,
    notComing: 0,
    maybe: 0,
    perFunction: {},
    food: {},
    foodPerFunction: {},
  }
  for (const t of totals) {
    summary.replies += Number(t.replies)
    if (t.attending === 'yes') summary.coming = Number(t.people ?? 0)
    if (t.attending === 'no') summary.notComing = Number(t.replies)
    if (t.attending === 'maybe') summary.maybe = Number(t.replies)
  }
  for (const f of byFood) if (f.food) summary.food[f.food] = Number(f.people ?? 0)
  for (const f of byFunction) {
    summary.perFunction[f.functionId] = { coming: Number(f.coming ?? 0), notComing: Number(f.notComing ?? 0) }
  }
  for (const f of byFunctionFood) {
    if (!f.food || !Number(f.people)) continue
    ;(summary.foodPerFunction[f.functionId] ??= {})[f.food] = Number(f.people)
  }
  return summary
}

// ---------------------------------------------------------------- admin

/** Every staff action goes through this (docs/01-architecture.md, security checklist). */
export async function writeAudit(
  db: DB,
  entry: {
    staffId: string
    action: string
    targetType: string
    targetId: string
    details?: Record<string, unknown>
    ip?: string
  },
) {
  await db.insert(schema.auditLog).values({ id: newId('aud'), details: {}, ...entry })
}

export async function getStaff(db: DB, userId: string): Promise<{ id: string; role: StaffRole } | null> {
  const row = await db
    .select({ id: schema.staff.id, role: schema.staff.role })
    .from(schema.staff)
    .where(and(eq(schema.staff.userId, userId), isNull(schema.staff.removedAt)))
    .get()
  return row ?? null
}

export async function isFlagOn(db: DB, key: string): Promise<boolean> {
  const row = await db
    .select({ enabled: schema.featureFlags.enabled })
    .from(schema.featureFlags)
    .where(eq(schema.featureFlags.key, key))
    .get()
  return row?.enabled ?? false
}

export async function touchLastLogin(db: DB, userId: string, at = new Date()) {
  await db.update(schema.users).set({ lastLoginAt: at }).where(eq(schema.users.id, userId))
}

export async function countRsvps(db: DB, eventId: string): Promise<number> {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.rsvps)
    .where(eq(schema.rsvps.eventId, eventId))
    .get()
  return Number(row?.n ?? 0)
}

export async function hasRsvpFromPhone(db: DB, eventId: string, phone: string): Promise<boolean> {
  const row = await db
    .select({ id: schema.rsvps.id })
    .from(schema.rsvps)
    .where(and(eq(schema.rsvps.eventId, eventId), eq(schema.rsvps.phone, phone)))
    .get()
  return Boolean(row)
}
