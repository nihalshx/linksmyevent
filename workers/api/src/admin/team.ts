import {
  acceptStaffInvite,
  activeStaffByEmail,
  createDb,
  deleteStaffInvite,
  listStaffInvites,
  listTeam,
  replaceStaffInvite,
  schema,
  staffInviteByHash,
  updateTeamMember,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { staffInviteEmail, type SendEmail } from '../email'
import { apiError } from '../errors'
import { newToken, sha256 } from '../routes/helpers'
import type { Audit } from './website'

/**
 * Design team accounts (build roadmap Part 8, board StudioTeam): our own designers and lead reviewers. The super
 * admin invites by work email; the link works once, for that email, for 7 days. Joining makes a staff row without
 * 2-step login, which the admin panel then asks them to set up. Emails and tokens are never logged.
 */
type C = Context<AppEnv>
type TeamGuard = (action: 'team.manage') => (c: C) => Response | null

const INVITE_DAYS = 7
/** The one admin route a person without a staff row may call: joining the team. */
export const TEAM_ACCEPT_PATH = '/v1/admin/team/accept'

const InviteSchema = z.object({
  email: z
    .string({ error: 'Please check the email address.' })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Please check the email address.' })),
  role: z.enum(schema.TEAM_ROLES, { error: 'Please choose a role.' }),
})
const RoleSchema = z.object({ role: z.enum(schema.TEAM_ROLES, { error: 'Please choose a role.' }) })
const AcceptSchema = z.object({ token: z.string().min(20).max(100) })

export function registerTeamRoutes(
  app: Hono<AppEnv>,
  { guard, audit, sendEmail }: { guard: TeamGuard; audit: Audit; sendEmail: SendEmail },
) {
  app.get('/v1/admin/team', async (c) => {
    const denied = guard('team.manage')(c)
    if (denied) return denied
    const db = createDb(c.env.DB)
    const [members, invites] = await Promise.all([listTeam(db), listStaffInvites(db)])
    return c.json({
      members,
      invites: invites.map((i) => ({ ...i, expiresAt: i.expiresAt.toISOString() })),
    })
  })

  app.post('/v1/admin/team/invites', async (c) => {
    const denied = guard('team.manage')(c)
    if (denied) return denied
    const parsed = InviteSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Please check the form.')
    const db = createDb(c.env.DB)
    if (await activeStaffByEmail(db, parsed.data.email))
      return apiError(c, 409, 'already_on_team', 'This person is already on the team.')
    const token = newToken()
    const invite = await replaceStaffInvite(db, {
      ...parsed.data,
      tokenHash: await sha256(token),
      invitedBy: c.get('staff').id,
      expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
    })
    const url = `${c.env.ADMIN_ORIGIN.replace(/\/$/, '')}/join?t=${token}`
    try {
      await sendEmail(c.env, staffInviteEmail(parsed.data.email, parsed.data.role, url))
    } catch {
      await deleteStaffInvite(db, invite.id)
      return apiError(c, 502, 'email_failed', 'The invite email didn’t send. Please try again.')
    }
    await audit(c, 'team.invite', 'staff_invite', invite.id, { role: parsed.data.role })
    return c.json(
      {
        invite: {
          id: invite.id,
          email: invite.email,
          role: invite.role,
          expiresAt: invite.expiresAt.toISOString(),
        },
      },
      201,
    )
  })

  app.delete('/v1/admin/team/invites/:id', async (c) => {
    const denied = guard('team.manage')(c)
    if (denied) return denied
    const id = c.req.param('id')
    if (!(await deleteStaffInvite(createDb(c.env.DB), id)))
      return apiError(c, 404, 'not_found', 'That invite is gone already.')
    await audit(c, 'team.cancel_invite', 'staff_invite', id)
    return c.json({ ok: true })
  })

  app.patch('/v1/admin/team/:staffId', async (c) => {
    const denied = guard('team.manage')(c)
    if (denied) return denied
    const parsed = RoleSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Choose Designer or Lead reviewer.')
    const id = c.req.param('staffId')
    if (!(await updateTeamMember(createDb(c.env.DB), id, { role: parsed.data.role })))
      return apiError(c, 404, 'not_found', 'This person isn’t on the design team.')
    await audit(c, 'team.role', 'staff', id, { role: parsed.data.role })
    return c.json({ ok: true })
  })

  app.delete('/v1/admin/team/:staffId', async (c) => {
    const denied = guard('team.manage')(c)
    if (denied) return denied
    const id = c.req.param('staffId')
    // Only designers and lead reviewers can be removed here; a super admin never.
    if (!(await updateTeamMember(createDb(c.env.DB), id, { removedAt: new Date() })))
      return apiError(c, 404, 'not_found', 'This person isn’t on the design team.')
    await audit(c, 'team.remove', 'staff', id)
    return c.json({ ok: true })
  })

  // Joining: no staff row yet, so the admin guard lets this one route through (see TEAM_ACCEPT_PATH).
  app.post(TEAM_ACCEPT_PATH, async (c) => {
    const parsed = AcceptSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success)
      return apiError(c, 404, 'not_found', 'This invite link isn’t valid. Ask for a new one.')
    const db = createDb(c.env.DB)
    const invite = await staffInviteByHash(db, await sha256(parsed.data.token))
    if (!invite) return apiError(c, 404, 'not_found', 'This invite link isn’t valid. Ask for a new one.')
    if (invite.acceptedAt) return apiError(c, 410, 'used', 'This invite was already used.')
    if (invite.expiresAt.getTime() < Date.now())
      return apiError(c, 410, 'expired', 'This invite has expired. Ask for a new one.')
    const user = c.get('user')
    if (user.email.toLowerCase() !== invite.email)
      return apiError(
        c,
        403,
        'wrong_email',
        'This invite is for another email address. Sign in with that one.',
      )
    const staffId = await acceptStaffInvite(db, invite.id, user.id, invite.role)
    if (!staffId) return apiError(c, 409, 'already_on_team', 'You’re already on the team.')
    c.set('staff', { id: staffId, role: invite.role })
    await audit(c, 'team.join', 'staff', staffId, { role: invite.role })
    return c.json({ ok: true })
  })
}
