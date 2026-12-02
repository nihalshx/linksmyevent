import { newId } from '@linksmyevent/content'
import { asc, desc, eq, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'
import type { SupportStatus, SupportTopic } from './schema'

/** The support inbox (build roadmap Part 7). Callers check permissions first. */

export async function createSupportMessage(
  db: DB,
  input: {
    name: string
    email: string
    topic: SupportTopic
    message: string
    source: 'website' | 'account'
    userId?: string | null
    eventId?: string | null
    ipHash?: string | null
  },
) {
  const row = { id: newId('sup'), status: 'open' as const, ...input }
  await db.insert(schema.supportMessages).values(row)
  return row
}

export async function listSupport(db: DB, status: SupportStatus, limit = 200) {
  return db
    .select({
      id: schema.supportMessages.id,
      name: schema.supportMessages.name,
      topic: schema.supportMessages.topic,
      status: schema.supportMessages.status,
      message: schema.supportMessages.message,
      createdAt: schema.supportMessages.createdAt,
    })
    .from(schema.supportMessages)
    .where(eq(schema.supportMessages.status, status))
    .orderBy(desc(schema.supportMessages.createdAt))
    .limit(limit)
    .all()
}

export async function supportCounts(db: DB): Promise<Record<SupportStatus, number>> {
  const rows = await db
    .select({ status: schema.supportMessages.status, n: sql<number>`count(*)` })
    .from(schema.supportMessages)
    .groupBy(schema.supportMessages.status)
    .all()
  const counts = { open: 0, waiting: 0, done: 0 }
  for (const r of rows) counts[r.status] = r.n
  return counts
}

export async function getSupport(db: DB, id: string) {
  const message = await db
    .select({
      message: schema.supportMessages,
      eventSlug: schema.events.slug,
    })
    .from(schema.supportMessages)
    .leftJoin(schema.events, eq(schema.events.id, schema.supportMessages.eventId))
    .where(eq(schema.supportMessages.id, id))
    .get()
  if (!message) return null
  const replies = await db
    .select()
    .from(schema.supportReplies)
    .where(eq(schema.supportReplies.messageId, id))
    .orderBy(asc(schema.supportReplies.createdAt))
    .all()
  return { ...message.message, eventSlug: message.eventSlug, replies }
}

export async function addSupportReply(db: DB, messageId: string, staffId: string, body: string) {
  const row = { id: newId('rep'), messageId, staffId, body }
  await db.batch([
    db.insert(schema.supportReplies).values(row),
    db
      .update(schema.supportMessages)
      .set({ status: 'waiting' })
      .where(eq(schema.supportMessages.id, messageId)),
  ])
  return row
}

export async function setSupportStatus(db: DB, id: string, status: SupportStatus) {
  const rows = await db
    .update(schema.supportMessages)
    .set({ status })
    .where(eq(schema.supportMessages.id, id))
    .returning({ id: schema.supportMessages.id })
  return rows.length === 1
}
