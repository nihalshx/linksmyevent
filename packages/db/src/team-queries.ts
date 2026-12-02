import { newId } from '@linksmyevent/content'
import { and, asc, eq, gt, inArray, isNull, ne, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'
import type { DomainStatus, InviteRole } from './schema'

/** Own domains and helpers (build roadmap Part 6). Callers check roles and plans first. */

// ---------------------------------------------------------------- domains

export type DomainRow = typeof schema.domains.$inferSelect

export async function getDomainForEvent(db: DB, eventId: string) {
  return db.select().from(schema.domains).where(eq(schema.domains.eventId, eventId)).get()
}

export async function getDomain(db: DB, id: string) {
  return db.select().from(schema.domains).where(eq(schema.domains.id, id)).get()
}

export async function getDomainByHostname(db: DB, hostname: string) {
  return db.select().from(schema.domains).where(eq(schema.domains.hostname, hostname)).get()
}

export async function insertDomain(
  db: DB,
  input: { eventId: string; hostname: string; cfHostnameId: string },
): Promise<DomainRow> {
  const row = { id: newId('dom'), ...input, status: 'pending' as const }
  return (await db.insert(schema.domains).values(row).returning().get()) as DomainRow
}

export async function updateDomain(
  db: DB,
  id: string,
  patch: Partial<{ status: DomainStatus; lastError: string | null; lastCheckedAt: Date }>,
) {
  await db.update(schema.domains).set(patch).where(eq(schema.domains.id, id))
}

/** Claims the one "is live" email: true only for the first caller, even when two checks race. */
export async function markLiveEmailSent(db: DB, id: string, at: Date): Promise<boolean> {
  const rows = await db
    .update(schema.domains)
    .set({ liveEmailAt: at })
    .where(and(eq(schema.domains.id, id), isNull(schema.domains.liveEmailAt)))
    .returning({ id: schema.domains.id })
  return rows.length === 1
}

export async function deleteDomain(db: DB, id: string) {
  await db.delete(schema.domains).where(eq(schema.domains.id, id))
}

/** Addresses that are not live yet (or need help), the ones checked longest ago first. */
export async function domainsToCheck(db: DB, limit: number) {
  return db
    .select()
    .from(schema.domains)
    .where(ne(schema.domains.status, 'active'))
    .orderBy(sql`${schema.domains.lastCheckedAt} is not null`, asc(schema.domains.lastCheckedAt))
    .limit(limit)
    .all()
}

/** Every own address, on any page: the zone's custom hostnames, which Cloudflare bills past the free ones. */
export async function countDomains(db: DB) {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.domains)
    .get()
  return row?.n ?? 0
}

/** Own addresses on any of a workspace's pages. */
export async function countWorkspaceDomains(db: DB, workspaceId: string) {
  const row = await db
    .select({ n: sql<number>`count(*)` })
    .from(schema.domains)
    .innerJoin(schema.events, eq(schema.events.id, schema.domains.eventId))
    .where(eq(schema.events.workspaceId, workspaceId))
    .get()
  return row?.n ?? 0
}

export async function listDomainsAdmin(db: DB) {
  return db
    .select({
      domain: schema.domains,
      event: { id: schema.events.id, title: schema.events.title, slug: schema.events.slug },
    })
    .from(schema.domains)
    .innerJoin(schema.events, eq(schema.events.id, schema.domains.eventId))
    .orderBy(asc(schema.domains.createdAt))
    .all()
}

// ---------------------------------------------------------------- helpers

export async function listMembers(db: DB, workspaceId: string) {
  const rows = await db
    .select({
      userId: schema.workspaceMembers.userId,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.workspaceMembers.role,
      createdAt: schema.workspaceMembers.createdAt,
    })
    .from(schema.workspaceMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.workspaceMembers.userId))
    .where(eq(schema.workspaceMembers.workspaceId, workspaceId))
    .orderBy(asc(schema.workspaceMembers.createdAt))
    .all()
  // The owner first, then helpers in the order they joined.
  return [...rows.filter((r) => r.role === 'owner'), ...rows.filter((r) => r.role !== 'owner')]
}

export async function removeMember(db: DB, workspaceId: string, userId: string) {
  await db
    .delete(schema.workspaceMembers)
    .where(
      and(
        eq(schema.workspaceMembers.workspaceId, workspaceId),
        eq(schema.workspaceMembers.userId, userId),
        ne(schema.workspaceMembers.role, 'owner'),
      ),
    )
}

export type InviteRow = typeof schema.invites.$inferSelect

export async function listPendingInvites(db: DB, workspaceId: string, now: Date) {
  return db
    .select()
    .from(schema.invites)
    .where(
      and(
        eq(schema.invites.workspaceId, workspaceId),
        isNull(schema.invites.acceptedAt),
        gt(schema.invites.expiresAt, now),
      ),
    )
    .orderBy(asc(schema.invites.createdAt))
    .all()
}

export async function createInvite(
  db: DB,
  input: {
    workspaceId: string
    eventId: string
    email: string
    role: InviteRole
    tokenHash: string
    invitedBy: string
    sentAt: Date
    expiresAt: Date
  },
): Promise<InviteRow> {
  return (await db
    .insert(schema.invites)
    .values({ id: newId('inv'), ...input })
    .returning()
    .get()) as InviteRow
}

export async function getInvite(db: DB, workspaceId: string, id: string) {
  return db
    .select()
    .from(schema.invites)
    .where(and(eq(schema.invites.workspaceId, workspaceId), eq(schema.invites.id, id)))
    .get()
}

export async function refreshInvite(
  db: DB,
  id: string,
  patch: { tokenHash: string; sentAt: Date; expiresAt: Date; role?: InviteRole; eventId?: string },
) {
  await db.update(schema.invites).set(patch).where(eq(schema.invites.id, id))
}

export async function deleteInvite(db: DB, id: string) {
  await db.delete(schema.invites).where(eq(schema.invites.id, id))
}

export async function getInviteByTokenHash(db: DB, tokenHash: string) {
  return db.select().from(schema.invites).where(eq(schema.invites.tokenHash, tokenHash)).get()
}

/** Makes the person a member (unless they already are) and uses up the invite, together. */
export async function acceptInvite(db: DB, invite: InviteRow, userId: string, now: Date) {
  await db.batch([
    db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: invite.workspaceId, userId, role: invite.role, invitedBy: invite.invitedBy })
      .onConflictDoNothing(),
    db.update(schema.invites).set({ acceptedAt: now }).where(eq(schema.invites.id, invite.id)),
  ])
}

/** Helpers count against the plan: members other than the owner, plus invites still waiting. */
export async function countHelpers(db: DB, workspaceId: string, now: Date) {
  const [members, pending] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)` })
      .from(schema.workspaceMembers)
      .where(
        and(
          eq(schema.workspaceMembers.workspaceId, workspaceId),
          inArray(schema.workspaceMembers.role, ['editor', 'viewer']),
        ),
      )
      .get(),
    listPendingInvites(db, workspaceId, now),
  ])
  return (members?.n ?? 0) + pending.length
}
