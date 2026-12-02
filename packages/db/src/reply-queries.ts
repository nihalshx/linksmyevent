import { and, eq, gte, ne, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'

/** Emails about replies (build roadmap Part 8). Counts only: nothing here reads a guest's name. */

export type ReplyEmailMode = (typeof schema.REPLY_EMAIL_MODES)[number]

export async function getReplyEmails(
  db: DB,
  eventId: string,
): Promise<{ mode: ReplyEmailMode; alsoTo: string[] }> {
  const row = await db.select().from(schema.replyEmails).where(eq(schema.replyEmails.eventId, eventId)).get()
  return row ? { mode: row.mode, alsoTo: row.alsoTo } : { mode: 'daily', alsoTo: [] }
}

export async function setReplyEmails(
  db: DB,
  eventId: string,
  value: { mode: ReplyEmailMode; alsoTo: string[] },
) {
  await db
    .insert(schema.replyEmails)
    .values({ eventId, ...value })
    .onConflictDoUpdate({ target: schema.replyEmails.eventId, set: { ...value, updatedAt: new Date() } })
}

/** The page's helpers (everyone on the workspace but its owner), with their sign-in email. */
export async function pageHelpers(db: DB, workspaceId: string) {
  return db
    .select({ userId: schema.users.id, name: schema.users.name, email: schema.users.email })
    .from(schema.workspaceMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.workspaceMembers.userId))
    .where(
      and(eq(schema.workspaceMembers.workspaceId, workspaceId), ne(schema.workspaceMembers.role, 'owner')),
    )
    .all()
}

export async function ownerEmail(db: DB, workspaceId: string) {
  const row = await db
    .select({ email: schema.users.email })
    .from(schema.workspaces)
    .innerJoin(schema.users, eq(schema.users.id, schema.workspaces.ownerUserId))
    .where(eq(schema.workspaces.id, workspaceId))
    .get()
  return row?.email ?? null
}

/** Who gets the emails: the owner, and the chosen helpers who are still helpers. */
export async function replyRecipients(db: DB, workspaceId: string, alsoTo: string[]): Promise<string[]> {
  const owner = await ownerEmail(db, workspaceId)
  const helpers = alsoTo.length ? await pageHelpers(db, workspaceId) : []
  const chosen = helpers.filter((h) => alsoTo.includes(h.userId)).map((h) => h.email)
  return [...new Set([...(owner ? [owner] : []), ...chosen])]
}

export interface ReplyCounts {
  coming: number
  people: number
  notComing: number
  maybe: number
}
const empty = (): ReplyCounts => ({ coming: 0, people: 0, notComing: 0, maybe: 0 })

function add(into: ReplyCounts, attending: string, n: number, people: number) {
  if (attending === 'yes') {
    into.coming += n
    into.people += people
  } else if (attending === 'no') into.notComing += n
  else into.maybe += n
}

/** The page's replies so far: how many are coming (and how many people), can't come, or maybe. */
export async function replyTotals(db: DB, eventId: string): Promise<ReplyCounts> {
  const rows = await db
    .select({
      attending: schema.rsvps.attending,
      n: sql<number>`count(*)`,
      people: sql<number>`coalesce(sum(${schema.rsvps.guestCount}), 0)`,
    })
    .from(schema.rsvps)
    .where(eq(schema.rsvps.eventId, eventId))
    .groupBy(schema.rsvps.attending)
    .all()
  const out = empty()
  for (const r of rows) add(out, r.attending, Number(r.n), Number(r.people))
  return out
}

/** Replies changed since `since`, by page (for the 8 pm summary). */
export async function recentReplyCounts(db: DB, since: Date): Promise<Map<string, ReplyCounts>> {
  const rows = await db
    .select({
      eventId: schema.rsvps.eventId,
      attending: schema.rsvps.attending,
      n: sql<number>`count(*)`,
      people: sql<number>`coalesce(sum(${schema.rsvps.guestCount}), 0)`,
    })
    .from(schema.rsvps)
    .where(gte(schema.rsvps.updatedAt, since))
    .groupBy(schema.rsvps.eventId, schema.rsvps.attending)
    .all()
  const out = new Map<string, ReplyCounts>()
  for (const r of rows) {
    const c = out.get(r.eventId) ?? empty()
    add(c, r.attending, Number(r.n), Number(r.people))
    out.set(r.eventId, c)
  }
  return out
}
