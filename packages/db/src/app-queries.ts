import { newId } from '@linksmyevent/content'
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm'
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

// ---------------------------------------------------------------- templates

export async function listPublishedTemplates(db: DB) {
  return db
    .select({
      id: schema.templates.slug,
      name: schema.templates.name,
      tier: schema.templates.tier,
      occasions: schema.templates.occasions,
      version: schema.templates.currentVersion,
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
  const [guests, reminders] = await db.batch([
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
  ])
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
    }
  })
  return { guests: views, fromPage: replies.filter((r) => !used.has(r.id)) }
}

export async function addGuest(
  db: DB,
  eventId: string,
  input: { name: string; phone?: string | null; partySize?: number; notes?: string | null },
) {
  const row = {
    id: newId('gst'),
    eventId,
    name: input.name,
    phone: input.phone ?? null,
    partySize: input.partySize ?? 1,
    notes: input.notes ?? null,
  }
  await db.insert(schema.guests).values(row)
  return row
}

export async function updateGuest(
  db: DB,
  eventId: string,
  guestId: string,
  input: { name?: string; phone?: string | null; partySize?: number; notes?: string | null },
) {
  const res = await db
    .update(schema.guests)
    .set(input)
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

export async function countWorkspaceMedia(db: DB, workspaceId: string) {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.media)
    .where(eq(schema.media.workspaceId, workspaceId))
    .get()
  return Number(row?.n ?? 0)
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
