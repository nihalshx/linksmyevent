import { newId } from '@linksmyevent/content'
import { and, asc, eq, gt, inArray, isNull, ne, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'
import type { InviteRole } from './schema'

/** Helpers (build roadmap Part 6). Callers check roles and plans first. */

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
