import { PRO_CLOSED, SITE_PLANS_KEY } from '@linksmyevent/content'
import {
  addStaff,
  changeStaffRole,
  createDb,
  getStaffById,
  getUserByEmail,
  listFlags,
  listStaff,
  removeStaff,
  resetStaffTwoStep,
  schema,
  setFlag,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import type { Audit } from './website'

/**
 * Team and switches, for the super admin: what `pnpm staff …` and `pnpm flag …` did from the command line.
 * The team here is everyone on the staff, any role (the design team's invites live in team.ts). Every change
 * goes in the audit log. Emails are never logged, and a 2-step secret never leaves the database.
 */
type C = Context<AppEnv>
type Guard = (action: 'staff.manage' | 'flags.manage') => (c: C) => Response | null

/**
 * Every switch the code reads (each `isFlagOn(db, '<key>')`), with the words staff see. A new switch in code
 * needs a line here before it can be turned in admin; a key that is not here cannot be turned at all.
 */
export const SWITCHES: readonly { key: string; label: string; description: string }[] = [
  {
    key: 'beta_unlimited',
    label: 'Everything open for everyone',
    description: 'While this is on there are no plan limits, and premium designs are free.',
  },
  {
    key: 'studio_animations',
    label: 'Animations in the design studio',
    description: 'While this is on the design team can add animations to the parts of a design.',
  },
  {
    key: 'payments_on',
    label: 'Payments open',
    description:
      'While this is on couples can pay for Plus, Pro and Built for you. It needs the Razorpay keys to be set.',
  },
  {
    key: PRO_CLOSED,
    label: 'Pro plan closed',
    description:
      'While this is on nobody can buy Pro, and the website and the account do not show it. People who already have Pro keep it, and its photo album, until their plan ends.',
  },
]

const AddSchema = z.object({
  email: z
    .string({ error: 'Please check the email address.' })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Please check the email address.' })),
  role: z.enum(schema.STAFF_ROLES, { error: 'Please choose a role.' }),
})
const RoleSchema = z.object({ role: z.enum(schema.STAFF_ROLES, { error: 'Please choose a role.' }) })
const FlagSchema = z.object({ enabled: z.boolean() })

const notOnTeam = (c: C) => apiError(c, 404, 'not_found', 'This person isn’t on the team.')
const lastSuperAdmin = (c: C) =>
  apiError(c, 409, 'last_super_admin', 'This is the only super admin. Make someone else a super admin first.')

export function registerStaffAndFlagRoutes(
  app: Hono<AppEnv>,
  { guard, audit }: { guard: Guard; audit: Audit },
) {
  // ---------------------------------------------------------------- the team
  app.get('/v1/admin/staff', async (c) => {
    const denied = guard('staff.manage')(c)
    if (denied) return denied
    const me = c.get('staff').id
    const rows = await listStaff(createDb(c.env.DB))
    return c.json({
      staff: rows.map(({ userId: _userId, ...s }) => ({ ...s, you: s.staffId === me })),
    })
  })

  app.post('/v1/admin/staff', async (c) => {
    const denied = guard('staff.manage')(c)
    if (denied) return denied
    const parsed = AddSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Please check the form.')
    const db = createDb(c.env.DB)
    const user = await getUserByEmail(db, parsed.data.email)
    if (!user)
      return apiError(
        c,
        404,
        'never_signed_in',
        'Nobody has signed in with this email yet. Ask them to sign in once at admin.linksmyevent.com, then add them here.',
      )
    const staffId = await addStaff(db, user.id, parsed.data.role)
    if (!staffId)
      return apiError(
        c,
        409,
        'already_on_team',
        'This person is already on the team. Change their role in the list.',
      )
    await audit(c, 'staff.add', 'staff', staffId, { role: parsed.data.role })
    return c.json({ staff: { staffId, email: user.email, role: parsed.data.role } }, 201)
  })

  app.patch('/v1/admin/staff/:staffId', async (c) => {
    const denied = guard('staff.manage')(c)
    if (denied) return denied
    const parsed = RoleSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Please choose a role.')
    const id = c.req.param('staffId')
    if (id === c.get('staff').id)
      return apiError(c, 409, 'own_account', 'You can’t change your own role. Ask another super admin.')
    const db = createDb(c.env.DB)
    const before = await getStaffById(db, id)
    if (!before) return notOnTeam(c)
    if (before.role === parsed.data.role) return c.json({ ok: true })
    const result = await changeStaffRole(db, id, parsed.data.role)
    if (result === 'not_found') return notOnTeam(c)
    if (result === 'last_super_admin') return lastSuperAdmin(c)
    await audit(c, 'staff.role', 'staff', id, { role: parsed.data.role, from: before.role })
    return c.json({ ok: true })
  })

  app.delete('/v1/admin/staff/:staffId', async (c) => {
    const denied = guard('staff.manage')(c)
    if (denied) return denied
    const id = c.req.param('staffId')
    if (id === c.get('staff').id)
      return apiError(c, 409, 'own_account', 'You can’t remove yourself. Ask another super admin.')
    const db = createDb(c.env.DB)
    const before = await getStaffById(db, id)
    if (!before) return notOnTeam(c)
    const result = await removeStaff(db, id)
    if (result === 'not_found') return notOnTeam(c)
    if (result === 'last_super_admin') return lastSuperAdmin(c)
    await audit(c, 'staff.remove', 'staff', id, { role: before.role })
    return c.json({ ok: true })
  })

  // A lost phone, or starting again: the person scans a new QR code the next time they open admin.
  app.post('/v1/admin/staff/:staffId/reset-2step', async (c) => {
    const denied = guard('staff.manage')(c)
    if (denied) return denied
    const id = c.req.param('staffId')
    if (!(await resetStaffTwoStep(createDb(c.env.DB), id))) return notOnTeam(c)
    await audit(c, 'staff.reset_two_step', 'staff', id)
    return c.json({ ok: true })
  })

  // ---------------------------------------------------------------- switches
  app.get('/v1/admin/flags', async (c) => {
    const denied = guard('flags.manage')(c)
    if (denied) return denied
    const on = new Set((await listFlags(createDb(c.env.DB))).filter((f) => f.enabled).map((f) => f.key))
    return c.json({ flags: SWITCHES.map((s) => ({ ...s, enabled: on.has(s.key) })) })
  })

  app.put('/v1/admin/flags/:key', async (c) => {
    const denied = guard('flags.manage')(c)
    if (denied) return denied
    const key = c.req.param('key')
    if (!SWITCHES.some((s) => s.key === key))
      return apiError(c, 404, 'not_found', 'There is no switch with this name.')
    const parsed = FlagSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Choose on or off.')
    await setFlag(createDb(c.env.DB), key, parsed.data.enabled)
    // The website shows Pro, or not, from this (one-minute edge cache, like its other settings).
    if (key === PRO_CLOSED)
      await c.env.KV.put(SITE_PLANS_KEY, JSON.stringify({ proClosed: parsed.data.enabled }))
    await audit(c, parsed.data.enabled ? 'flag.on' : 'flag.off', 'flag', key)
    return c.json({ flag: { key, enabled: parsed.data.enabled } })
  })
}
