import { newId } from '@linksmyevent/content'
import { and, asc, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'
import type { Attending, EventStatus } from './schema'

/** Queries behind the couple app (phase 1 tasks 1.10-1.18). Callers check roles first. */

// ---------------------------------------------------------------- events

export async function listEventsForUser(db: DB, userId: string) {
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
      role: schema.workspaceMembers.role,
    })
    .from(schema.events)
    .innerJoin(
      schema.workspaceMembers,
      and(
        eq(schema.workspaceMembers.workspaceId, schema.events.workspaceId),
        eq(schema.workspaceMembers.userId, userId),
      ),
    )
    .orderBy(desc(schema.events.updatedAt))
    .all()
}

/** A new link is not an edit to the page: keep updatedAt so "unpublished changes" stays correct. */
export async function setEventSlug(db: DB, eventId: string, slug: string) {
  await db
    .update(schema.events)
    .set({ slug, updatedAt: sql`${schema.events.updatedAt}` as unknown as Date })
    .where(eq(schema.events.id, eventId))
}

export async function setEventStatus(
  db: DB,
  eventId: string,
  status: EventStatus,
  publishedAt?: Date | null,
) {
  // Publishing makes the page match the draft, so updatedAt = publishedAt (no "unpublished changes").
  // Other status changes keep updatedAt as it was.
  const updatedAt = publishedAt ?? (sql`${schema.events.updatedAt}` as unknown as Date)
  await db
    .update(schema.events)
    .set(publishedAt === undefined ? { status, updatedAt } : { status, publishedAt, updatedAt })
    .where(eq(schema.events.id, eventId))
}

export async function countLiveEvents(db: DB, workspaceId: string) {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.events)
    .where(and(eq(schema.events.workspaceId, workspaceId), eq(schema.events.status, 'live')))
    .get()
  return Number(row?.n ?? 0)
}

export async function getWorkspace(db: DB, workspaceId: string) {
  return db.select().from(schema.workspaces).where(eq(schema.workspaces.id, workspaceId)).get()
}

/**
 * Starts Free's 30 days for an account, once: a start that is already set is never moved (Part 8d).
 * Returns the start that is stored now.
 */
export async function startFreeCount(db: DB, workspaceId: string, now: Date): Promise<string> {
  await db
    .update(schema.workspaces)
    .set({ freeStartedAt: now.toISOString() })
    .where(and(eq(schema.workspaces.id, workspaceId), isNull(schema.workspaces.freeStartedAt)))
  const row = await getWorkspace(db, workspaceId)
  return row?.freeStartedAt ?? now.toISOString()
}

/** The last "your page will pause" email sent to this account: 0 none, 5 or 1 (days before). */
export async function setFreeReminded(db: DB, workspaceId: string, freeReminded: number) {
  await db.update(schema.workspaces).set({ freeReminded }).where(eq(schema.workspaces.id, workspaceId))
}

/** Every live page with its account's plan and Free count, for the daily check. Ids and dates only. */
export async function liveEventsWithWorkspace(db: DB) {
  return db
    .select({
      eventId: schema.events.id,
      workspaceId: schema.events.workspaceId,
      planId: schema.workspaces.planId,
      freeStartedAt: schema.workspaces.freeStartedAt,
      freeReminded: schema.workspaces.freeReminded,
      paidUntil: schema.workspaces.paidUntil,
    })
    .from(schema.events)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.events.workspaceId))
    .where(eq(schema.events.status, 'live'))
    .all()
}

// ---------------------------------------------------------------- templates

export async function listPublishedTemplates(db: DB) {
  return db
    .select({
      id: schema.templates.slug,
      name: schema.templates.name,
      tier: schema.templates.tier,
      occasions: schema.templates.occasions,
      version: schema.templates.currentVersion,
      newUntil: schema.templates.newUntil,
      shows: schema.templates.shows,
      showsVersion: schema.templates.showsVersion,
    })
    .from(schema.templates)
    .where(eq(schema.templates.status, 'published'))
    .orderBy(asc(schema.templates.createdAt))
    .all()
}

export async function getPublishedTemplate(db: DB, slug: string) {
  return db
    .select({
      id: schema.templates.slug,
      name: schema.templates.name,
      version: schema.templates.currentVersion,
      tier: schema.templates.tier,
    })
    .from(schema.templates)
    .where(and(eq(schema.templates.slug, slug), eq(schema.templates.status, 'published')))
    .get()
}

// ---------------------------------------------------------------- guests and replies

export type GuestStatus = 'coming' | 'not_coming' | 'maybe' | 'waiting'

export interface ReplyView {
  id: string
  guestId: string | null
  name: string
  phone: string | null
  attending: Attending
  guestCount: number
  food: string | null
  message: string | null
  updatedAt: Date
  functions: { functionId: string; attending: boolean; count: number }[]
}

export async function listReplies(db: DB, eventId: string): Promise<ReplyView[]> {
  const [rows, answers] = await db.batch([
    db
      .select()
      .from(schema.rsvps)
      .where(eq(schema.rsvps.eventId, eventId))
      .orderBy(desc(schema.rsvps.updatedAt)),
    db
      .select({
        rsvpId: schema.rsvpFunctionAnswers.rsvpId,
        functionId: schema.rsvpFunctionAnswers.functionId,
        attending: schema.rsvpFunctionAnswers.attending,
        count: schema.rsvpFunctionAnswers.count,
      })
      .from(schema.rsvpFunctionAnswers)
      .innerJoin(schema.rsvps, eq(schema.rsvps.id, schema.rsvpFunctionAnswers.rsvpId))
      .where(eq(schema.rsvps.eventId, eventId)),
  ])
  const byReply = new Map<string, ReplyView['functions']>()
  for (const a of answers) {
    const list = byReply.get(a.rsvpId) ?? []
    list.push({ functionId: a.functionId, attending: a.attending, count: a.count })
    byReply.set(a.rsvpId, list)
  }
  return rows.map((r) => ({
    id: r.id,
    guestId: r.guestId,
    name: r.name,
    phone: r.phone,
    attending: r.attending,
    guestCount: r.guestCount,
    food: r.food,
    message: r.message,
    updatedAt: r.updatedAt,
    functions: byReply.get(r.id) ?? [],
  }))
}

export interface GuestView {
  id: string
  name: string
  phone: string | null
  partySize: number
  notes: string | null
  status: GuestStatus
  reply: ReplyView | null
  lastRemindedAt: Date | null
  /** The guest's group ("Bride's side"), one per guest; null when none. */
  group: string | null
}

/**
 * The guest list with each guest's reply. A reply belongs to a guest when it was linked to them,
 * or (until linked) when it came from the same phone number. Replies that match nobody are
 * returned as `fromPage` ("New from the page").
 */
export async function guestsWithReplies(
  db: DB,
  eventId: string,
): Promise<{ guests: GuestView[]; fromPage: ReplyView[] }> {
  const [guests, reminders, groups] = await db.batch([
    db
      .select()
      .from(schema.guests)
      .where(eq(schema.guests.eventId, eventId))
      .orderBy(asc(schema.guests.name)),
    db
      .select({
        guestId: schema.remindersLog.guestId,
        at: sql<string>`max(${schema.remindersLog.createdAt})`,
      })
      .from(schema.remindersLog)
      .where(eq(schema.remindersLog.eventId, eventId))
      .groupBy(schema.remindersLog.guestId),
    db
      .select({ id: schema.guestGroups.id, name: schema.guestGroups.name })
      .from(schema.guestGroups)
      .where(eq(schema.guestGroups.eventId, eventId)),
  ])
  const groupName = new Map(groups.map((g) => [g.id, g.name]))
  const replies = await listReplies(db, eventId)
  const used = new Set<string>()
  const lastReminder = new Map(reminders.map((r) => [r.guestId, r.at ? new Date(r.at) : null]))

  const views: GuestView[] = guests.map((g) => {
    const reply =
      replies.find((r) => r.guestId === g.id) ??
      (g.phone ? replies.find((r) => !r.guestId && r.phone === g.phone && !used.has(r.id)) : undefined) ??
      null
    if (reply) used.add(reply.id)
    const status: GuestStatus = !reply
      ? 'waiting'
      : reply.attending === 'yes'
        ? 'coming'
        : reply.attending === 'no'
          ? 'not_coming'
          : 'maybe'
    return {
      id: g.id,
      name: g.name,
      phone: g.phone,
      partySize: g.partySize,
      notes: g.notes,
      status,
      reply,
      lastRemindedAt: lastReminder.get(g.id) ?? null,
      group: g.groupId ? (groupName.get(g.groupId) ?? null) : null,
    }
  })
  return { guests: views, fromPage: replies.filter((r) => !used.has(r.id)) }
}

const groupKey = (name: string) => name.replace(/\s+/g, ' ').trim()

/** The event's group with this name (any case, any spacing), made when there is none; null for no name. */
export async function groupIdFor(
  db: DB,
  eventId: string,
  name: string | null | undefined,
): Promise<string | null> {
  const clean = groupKey(name ?? '')
  if (!clean) return null
  const found = await db
    .select({ id: schema.guestGroups.id })
    .from(schema.guestGroups)
    .where(
      and(
        eq(schema.guestGroups.eventId, eventId),
        sql`lower(${schema.guestGroups.name}) = ${clean.toLowerCase()}`,
      ),
    )
    .get()
  if (found) return found.id
  const id = newId('grp')
  await db.insert(schema.guestGroups).values({ id, eventId, name: clean })
  return id
}

export async function addGuest(
  db: DB,
  eventId: string,
  input: {
    name: string
    phone?: string | null
    partySize?: number
    notes?: string | null
    group?: string | null
  },
) {
  const row = {
    id: newId('gst'),
    eventId,
    name: input.name,
    phone: input.phone ?? null,
    partySize: input.partySize ?? 1,
    notes: input.notes ?? null,
    groupId: await groupIdFor(db, eventId, input.group),
  }
  await db.insert(schema.guests).values(row)
  return row
}

export async function updateGuest(
  db: DB,
  eventId: string,
  guestId: string,
  input: {
    name?: string
    phone?: string | null
    partySize?: number
    notes?: string | null
    group?: string | null
  },
) {
  const { group, ...rest } = input
  const set = group === undefined ? rest : { ...rest, groupId: await groupIdFor(db, eventId, group) }
  if (Object.keys(set).length === 0) return true
  const res = await db
    .update(schema.guests)
    .set(set)
    .where(and(eq(schema.guests.id, guestId), eq(schema.guests.eventId, eventId)))
    .returning({ id: schema.guests.id })
  return res.length > 0
}

export async function deleteGuest(db: DB, eventId: string, guestId: string) {
  const res = await db
    .delete(schema.guests)
    .where(and(eq(schema.guests.id, guestId), eq(schema.guests.eventId, eventId)))
    .returning({ id: schema.guests.id })
  return res.length > 0
}

// ---------------------------------------------------------------- adding many guests (task 2.7)

/** One row of an import, phone already cleaned (E.164) or null. */
export interface CleanGuest {
  name: string
  phone: string | null
  partySize: number
  group: string | null
  notes: string | null
}

const nameKey = (name: string) => name.replace(/\s+/g, ' ').trim().toLowerCase()

/**
 * Add many guests at once. A row is already on the list when its phone number is (on the list or
 * earlier in the rows) or, with no phone, when its name is. A dry run only counts, for the check screen.
 */
export async function importGuests(
  db: DB,
  eventId: string,
  rows: CleanGuest[],
  opts: { dryRun: boolean },
): Promise<{ added: number; alreadyOnList: number; names: string[] }> {
  const existing = await db
    .select({ name: schema.guests.name, phone: schema.guests.phone })
    .from(schema.guests)
    .where(eq(schema.guests.eventId, eventId))
  const phones = new Set(existing.map((g) => g.phone).filter(Boolean))
  const names = new Set(existing.map((g) => nameKey(g.name)))
  const fresh: CleanGuest[] = []
  for (const row of rows) {
    const seen = row.phone ? phones.has(row.phone) : names.has(nameKey(row.name))
    if (row.phone) phones.add(row.phone)
    names.add(nameKey(row.name))
    if (!seen) fresh.push(row)
  }
  const result = {
    added: fresh.length,
    alreadyOnList: rows.length - fresh.length,
    names: fresh.slice(0, 5).map((g) => g.name),
  }
  if (opts.dryRun || fresh.length === 0) return result

  const groupIds = new Map<string, string | null>()
  for (const row of fresh) {
    const key = row.group ? groupKey(row.group).toLowerCase() : ''
    if (key && !groupIds.has(key)) groupIds.set(key, await groupIdFor(db, eventId, row.group))
  }
  const rowsJson = fresh.map((row) => [
    newId('gst'),
    row.name,
    row.phone,
    row.partySize,
    row.notes,
    row.group ? (groupIds.get(groupKey(row.group).toLowerCase()) ?? null) : null,
  ])
  // One statement per 1000 guests, the rows passed as one JSON value: Workers allow few queries per
  // request, and D1 at most 100 bound values per statement, so a row-per-value insert would not scale.
  const now = new Date().toISOString()
  const insert = `insert into guests (id, event_id, name, phone, party_size, notes, group_id, tags, created_at)
    select json_extract(value, '$[0]'), ?1, json_extract(value, '$[1]'), json_extract(value, '$[2]'),
      json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]'), '[]', ?2
    from json_each(?3)`
  const chunks = []
  for (let i = 0; i < rowsJson.length; i += 1000) chunks.push(JSON.stringify(rowsJson.slice(i, i + 1000)))
  // The D1 client itself: drizzle runs raw statements at once, so they can't join its own batch.
  const d1 = (db as unknown as { $client: D1Database }).$client
  await d1.batch(chunks.map((chunk) => d1.prepare(insert).bind(eventId, now, chunk)))
  return result
}

/** Delete one reply for good, with its answers per function (a guest asked for it to go). */
export async function deleteReply(db: DB, eventId: string, replyId: string) {
  const res = await db
    .delete(schema.rsvps)
    .where(and(eq(schema.rsvps.id, replyId), eq(schema.rsvps.eventId, eventId)))
    .returning({ id: schema.rsvps.id })
  return res.length > 0
}
/** "New from the page": attach a reply to an existing guest, or make a new guest from it. */
export async function linkReply(db: DB, eventId: string, replyId: string, guestId?: string) {
  const reply = await db
    .select()
    .from(schema.rsvps)
    .where(and(eq(schema.rsvps.id, replyId), eq(schema.rsvps.eventId, eventId)))
    .get()
  if (!reply) return null
  let target = guestId
  if (target) {
    const guest = await db
      .select({ id: schema.guests.id })
      .from(schema.guests)
      .where(and(eq(schema.guests.id, target), eq(schema.guests.eventId, eventId)))
      .get()
    if (!guest) return null
  } else {
    target = (
      await addGuest(db, eventId, {
        name: reply.name,
        phone: reply.phone,
        partySize: Math.max(1, reply.guestCount),
      })
    ).id
  }
  await db.update(schema.rsvps).set({ guestId: target }).where(eq(schema.rsvps.id, replyId))
  return target
}

export async function logReminder(db: DB, eventId: string, guestId: string, userId: string) {
  const guest = await db
    .select({ id: schema.guests.id })
    .from(schema.guests)
    .where(and(eq(schema.guests.id, guestId), eq(schema.guests.eventId, eventId)))
    .get()
  if (!guest) return null
  const row = {
    id: newId('rem'),
    eventId,
    guestId,
    sentByUserId: userId,
    channel: 'whatsapp_link' as const,
    createdAt: new Date(),
  }
  await db.insert(schema.remindersLog).values(row)
  return row.createdAt
}

export async function guestCount(db: DB, eventId: string) {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.guests)
    .where(eq(schema.guests.eventId, eventId))
    .get()
  return Number(row?.n ?? 0)
}

// ---------------------------------------------------------------- media

export async function addMedia(
  db: DB,
  input: {
    workspaceId: string
    eventId: string
    r2Key: string
    width: number
    height: number
    bytes: number
    mime: string
    uploadedBy: string
  },
) {
  const id = input.r2Key.split('/').at(-1)!
  await db.insert(schema.media).values({ id, ...input })
  return id
}

/** A page's photo ids in the order the database wrote them (the order photos took their spots). */
export async function mediaIdsInOrder(db: DB, eventId: string) {
  const rows = await db
    .select({ id: schema.media.id })
    .from(schema.media)
    .where(eq(schema.media.eventId, eventId))
    .orderBy(sql`rowid`)
  return rows.map((r) => r.id)
}

export async function getMedia(db: DB, eventId: string, mediaId: string) {
  return db
    .select()
    .from(schema.media)
    .where(and(eq(schema.media.id, mediaId), eq(schema.media.eventId, eventId)))
    .get()
}

export async function deleteMedia(db: DB, eventId: string, mediaId: string) {
  await db.delete(schema.media).where(and(eq(schema.media.id, mediaId), eq(schema.media.eventId, eventId)))
}

/** Every photo stored for a page: the upload rule counts them against the design's room (Part 8d). */
export async function listEventMedia(db: DB, eventId: string) {
  return db
    .select({ id: schema.media.id, r2Key: schema.media.r2Key, createdAt: schema.media.createdAt })
    .from(schema.media)
    .where(eq(schema.media.eventId, eventId))
    .all()
}

// ---------------------------------------------------------------- beta feedback (task 1.25)

export interface FeedbackInput {
  userId: string
  eventId?: string | null
  rating?: number | null
  message?: string | null
  source: 'ready' | 'more'
  canContact: boolean
}

export async function addFeedback(db: DB, input: FeedbackInput) {
  const id = newId('fbk')
  await db.insert(schema.feedback).values({ id, ...input, eventId: input.eventId ?? null })
  return id
}

/** Add words to a note just sent (the one-tap rating first, then "anything to add?"). Within an hour, own notes only. */
export async function updateOwnFeedback(
  db: DB,
  id: string,
  userId: string,
  change: { message?: string | null; canContact?: boolean; rating?: number | null },
) {
  const res = await db
    .update(schema.feedback)
    .set(change)
    .where(
      and(
        eq(schema.feedback.id, id),
        eq(schema.feedback.userId, userId),
        gte(schema.feedback.createdAt, new Date(Date.now() - 3_600_000)),
      ),
    )
    .run()
  return (res.meta?.changes ?? 0) > 0
}

export async function feedbackSentToday(db: DB, userId: string) {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.feedback)
    .where(
      and(
        eq(schema.feedback.userId, userId),
        gte(schema.feedback.createdAt, new Date(Date.now() - 86_400_000)),
      ),
    )
    .get()
  return Number(row?.n ?? 0)
}

/** Sets or removes the page password's hash (plan 2026-12-02-page-features). */
export async function setEventPassword(db: DB, eventId: string, passwordHash: string | null) {
  await db.update(schema.events).set({ passwordHash }).where(eq(schema.events.id, eventId))
}

// ---------------------------------------------------------------- copy a page (build roadmap Part 8)

/** Copies a page's groups and guests to another page (never replies). Returns how many guests. */
export async function copyGuests(db: DB, fromEventId: string, toEventId: string) {
  const groups = await db
    .select()
    .from(schema.guestGroups)
    .where(eq(schema.guestGroups.eventId, fromEventId))
    .all()
  const groupIds = new Map(groups.map((g) => [g.id, newId('grp')]))
  const guests = await db.select().from(schema.guests).where(eq(schema.guests.eventId, fromEventId)).all()
  const writes = [
    ...groups.map((g) =>
      db.insert(schema.guestGroups).values({ id: groupIds.get(g.id)!, eventId: toEventId, name: g.name }),
    ),
    ...guests.map((g) =>
      db.insert(schema.guests).values({
        id: newId('gst'),
        eventId: toEventId,
        name: g.name,
        phone: g.phone,
        email: g.email,
        partySize: g.partySize,
        groupId: g.groupId ? (groupIds.get(g.groupId) ?? null) : null,
        tags: g.tags,
        notes: g.notes,
      }),
    ),
  ]
  // D1 runs a batch as one transaction; an empty batch isn't allowed.
  if (writes.length) await db.batch(writes as [(typeof writes)[number], ...(typeof writes)[number][]])
  return guests.length
}

/** The page's photos with these ids (to copy them). */
export async function mediaForEvent(db: DB, eventId: string, ids: string[]) {
  if (!ids.length) return []
  return db
    .select()
    .from(schema.media)
    .where(and(eq(schema.media.eventId, eventId), inArray(schema.media.id, ids)))
    .all()
}
