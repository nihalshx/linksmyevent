import { newId } from '@linksmyevent/content'
import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'
import type { StaffRole } from './schema'

/**
 * The whole team (every staff role) and the switches, for admin's "Team and switches" screen. Before that
 * screen these were `pnpm staff …` and `pnpm flag …` (scripts/admin-cli.ts). Callers check who is asking.
 * Nothing here returns a 2-step secret.
 */

// ---------------------------------------------------------------- the team

/** Everyone on the team now: super admins first, then by email. */
export async function listStaff(db: DB) {
  return db
    .select({
      staffId: schema.staff.id,
      userId: schema.staff.userId,
      role: schema.staff.role,
      twoFactorEnabled: schema.staff.twoFactorEnabled,
      name: schema.users.name,
      email: schema.users.email,
    })
    .from(schema.staff)
    .innerJoin(schema.users, eq(schema.users.id, schema.staff.userId))
    .where(isNull(schema.staff.removedAt))
    .orderBy(sql`${schema.staff.role} <> 'super_admin'`, asc(schema.users.email))
    .all()
}

/** One person on the team now (not someone who was removed). */
export async function getStaffById(db: DB, staffId: string) {
  return (
    (await db
      .select({ id: schema.staff.id, userId: schema.staff.userId, role: schema.staff.role })
      .from(schema.staff)
      .where(and(eq(schema.staff.id, staffId), isNull(schema.staff.removedAt)))
      .get()) ?? null
  )
}

/**
 * Puts a person on the team, or back on it, starting without 2-step login. Returns the staff id, or null
 * when they are on the team already.
 */
export async function addStaff(db: DB, userId: string, role: StaffRole): Promise<string | null> {
  const existing = await db.select().from(schema.staff).where(eq(schema.staff.userId, userId)).get()
  if (existing && !existing.removedAt) return null
  if (!existing) {
    const id = newId('stf')
    await db.insert(schema.staff).values({ id, userId, role, twoFactorEnabled: false })
    return id
  }
  await db
    .update(schema.staff)
    .set({ role, removedAt: null, ...NO_TWO_STEP })
    .where(eq(schema.staff.id, existing.id))
  return existing.id
}

const NO_TWO_STEP = {
  twoFactorEnabled: false,
  totpSecret: null,
  totpLastStep: null,
  codeFails: 0,
  codeFailsAt: null,
} as const

/**
 * True for a row that may stop being a super admin: it isn't one, or another super admin is still on the
 * team. Part of the UPDATE itself, so two changes at the same moment cannot both pass.
 */
const notTheLastSuperAdmin = sql`(role <> 'super_admin' or (select count(*) from staff where role = 'super_admin' and removed_at is null) > 1)`

export type StaffChange = 'ok' | 'not_found' | 'last_super_admin'

async function changeStaff(
  db: DB,
  staffId: string,
  change: Partial<typeof schema.staff.$inferInsert>,
  guarded: boolean,
): Promise<StaffChange> {
  const onTeam = and(eq(schema.staff.id, staffId), isNull(schema.staff.removedAt))
  const rows = await db
    .update(schema.staff)
    .set(change)
    .where(guarded ? and(onTeam, notTheLastSuperAdmin) : onTeam)
    .returning({ id: schema.staff.id })
  if (rows.length) return 'ok'
  return guarded && (await getStaffById(db, staffId)) ? 'last_super_admin' : 'not_found'
}

/** A new role. The last super admin keeps theirs. */
export async function changeStaffRole(db: DB, staffId: string, role: StaffRole) {
  return changeStaff(db, staffId, { role }, role !== 'super_admin')
}

/** Off the team: access ends, 2-step login is cleared, the row stays for the audit log. */
export async function removeStaff(db: DB, staffId: string, at = new Date()) {
  return changeStaff(db, staffId, { removedAt: at, ...NO_TWO_STEP }, true)
}

/** A lost phone, or starting again: the next time they open admin it shows a new QR code. */
export async function resetStaffTwoStep(db: DB, staffId: string) {
  return (await changeStaff(db, staffId, NO_TWO_STEP, false)) === 'ok'
}

// ---------------------------------------------------------------- switches

export async function listFlags(db: DB) {
  return db
    .select({ key: schema.featureFlags.key, enabled: schema.featureFlags.enabled })
    .from(schema.featureFlags)
    .all()
}

/** Turns a switch on or off; a switch nobody has turned yet gets its row here. */
export async function setFlag(db: DB, key: string, enabled: boolean) {
  await db
    .insert(schema.featureFlags)
    .values({ key, enabled, rules: {} })
    .onConflictDoUpdate({ target: schema.featureFlags.key, set: { enabled } })
}
