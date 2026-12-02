import {
  acceptInvite,
  countHelpers,
  createDb,
  createInvite,
  deleteInvite,
  getEventForUser,
  getInvite,
  getInviteByTokenHash,
  getRole,
  getWorkspace,
  isFlagOn,
  listMembers,
  listPendingInvites,
  refreshInvite,
  removeMember,
  getEventRow,
  type DB,
  type InviteRow,
} from '@linksmyevent/db'
import * as Sentry from '@sentry/cloudflare'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { accountLink, helperInviteEmail, type SendEmail } from '../email'
import { apiError } from '../errors'

/**
 * Helpers (build roadmap Part 6, board Helpers): family or friends who sign in with their own email and
 * either change the page (editor) or see replies only (viewer). They join the couple's workspace through a
 * one-time link sent by email; only its SHA-256 is stored. Plus includes 1 helper, Pro 5
 * (docs/02-data-model.md, co-editors). Only the owner manages helpers.
 */
export const HELPER_LIMIT: Record<string, number> = { free: 0, plus: 1, pro: 5 }
/** With the beta switch on there is no plan limit, but no account needs more than this. */
const BETA_HELPER_CAP = 10
/** Invite emails (new and resent) one account may send a day: our address must never become a spam source. */
const INVITES_PER_DAY = 20

const DAY = 86_400_000
const INVITE_DAYS = 14
const RESEND_AFTER = 60_000

const GONE = 'This invite has expired or was cancelled. Ask for a new one.'

const InviteSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Please check the email address.' })),
  role: z.enum(['editor', 'viewer'], { error: 'Please choose what they can do.' }),
})
const AcceptSchema = z.object({ token: z.string().min(20).max(100) })

export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

export async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** "a•••@example.com": enough to recognise, not enough to read someone's address. */
export function maskEmail(email: string) {
  const [name = '', domain = ''] = email.split('@')
  return `${name.slice(0, 1)}•••@${domain}`
}

/** How many helpers the workspace may have: -1 when unlimited (the beta switch). */
async function helperLimit(db: DB, workspaceId: string) {
  if (await isFlagOn(db, 'beta_unlimited')) return -1
  const workspace = await getWorkspace(db, workspaceId)
  return HELPER_LIMIT[workspace?.planId ?? 'free'] ?? 0
}

/** Counts one invite email against the account's day; false when the day's sends are used up. */
async function claimSend(c: Context<AppEnv>, workspaceId: string, now: Date) {
  const key = `invite-sends:${workspaceId}:${now.toISOString().slice(0, 10)}`
  const sent = Number(await c.env.KV.get(key)) || 0
  if (sent >= INVITES_PER_DAY) return false
  await c.env.KV.put(key, String(sent + 1), { expirationTtl: 2 * 86_400 })
  return true
}

const tooMany = (c: Context<AppEnv>) =>
  apiError(c, 429, 'too_many', 'You’ve sent a lot of invites today. Try again tomorrow.')

const inviteView = (i: InviteRow) => ({
  id: i.id,
  email: i.email,
  role: i.role,
  sentAt: i.sentAt.toISOString(),
})

export function registerHelperRoutes(app: Hono<AppEnv>, { sendEmail }: { sendEmail: SendEmail }) {
  /** Sends the join link. A failed email undoes a new invite, so the couple can simply try again. */
  async function send(
    c: Context<AppEnv>,
    invite: { email: string; role: 'editor' | 'viewer' },
    title: string,
    token: string,
  ) {
    const user = c.get('user')
    await sendEmail(
      c.env,
      helperInviteEmail(
        invite.email,
        user.name?.trim() || user.email,
        title,
        invite.role,
        accountLink(c.env, `/join?t=${token}`),
      ),
    )
  }

  app.get('/v1/events/:id/helpers', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const ws = row.event.workspaceId
    const [members, invites, limit] = await Promise.all([
      listMembers(db, ws),
      listPendingInvites(db, ws, new Date()),
      helperLimit(db, ws),
    ])
    return c.json({
      members: members.map((m) => ({
        userId: m.userId,
        name: m.name,
        email: m.email,
        role: m.role,
        you: m.userId === c.get('user').id,
      })),
      invites: invites.map(inviteView),
      limit,
    })
  })

  app.post('/v1/events/:id/helpers', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const parsed = InviteSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Please check this.')
    const { email, role } = parsed.data
    const ws = row.event.workspaceId
    const now = new Date()

    if (email === c.get('user').email.toLowerCase())
      return apiError(c, 400, 'self', 'That’s you. Type a helper’s email.')
    if ((await listMembers(db, ws)).some((m) => m.email.toLowerCase() === email))
      return apiError(c, 409, 'already', `${email} already helps with your page.`)
    const limit = await helperLimit(db, ws)
    if (limit === 0) return apiError(c, 403, 'plan', 'Helpers come with Plus and Pro.')

    const token = newToken()
    const tokenHash = await sha256(token)
    const expiresAt = new Date(now.getTime() + INVITE_DAYS * DAY)
    const pending = (await listPendingInvites(db, ws, now)).find((i) => i.email === email)
    if (pending) {
      // Inviting the same person again sends a fresh link instead of a second invite.
      if (now.getTime() - pending.sentAt.getTime() < RESEND_AFTER)
        return apiError(c, 429, 'too_soon', 'We just sent it. Try again in a minute.')
      if (!(await claimSend(c, ws, now))) return tooMany(c)
      await refreshInvite(db, pending.id, { tokenHash, sentAt: now, expiresAt, role, eventId: row.event.id })
      await send(c, { email, role }, row.event.title, token)
      return c.json({ invite: inviteView({ ...pending, role, sentAt: now }) }, 201)
    }
    const cap = limit === -1 ? BETA_HELPER_CAP : limit
    if ((await countHelpers(db, ws, now)) >= cap)
      return apiError(
        c,
        403,
        'limit',
        limit === -1
          ? `You can have up to ${cap} helpers. Remove one to invite someone else.`
          : `Your plan includes ${cap} helper${cap === 1 ? '' : 's'}. Remove one to invite someone else.`,
      )
    if (!(await claimSend(c, ws, now))) return tooMany(c)

    const invite = await createInvite(db, {
      workspaceId: ws,
      eventId: row.event.id,
      email,
      role,
      tokenHash,
      invitedBy: c.get('user').id,
      sentAt: now,
      expiresAt,
    })
    try {
      await send(c, invite, row.event.title, token)
    } catch (error) {
      await deleteInvite(db, invite.id)
      Sentry.captureException(error)
      console.error('invite_email_failed', invite.id)
      return apiError(c, 502, 'email_failed', 'We couldn’t send the email. Please try again.')
    }
    return c.json({ invite: inviteView(invite) }, 201)
  })

  app.post('/v1/events/:id/helpers/invites/:inviteId/resend', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const invite = await getInvite(db, row.event.workspaceId, c.req.param('inviteId'))
    if (!invite || invite.acceptedAt)
      return apiError(c, 404, 'not_found', 'That invite is no longer waiting.')
    const now = new Date()
    if (now.getTime() - invite.sentAt.getTime() < RESEND_AFTER)
      return apiError(c, 429, 'too_soon', 'We just sent it. Try again in a minute.')
    if (!(await claimSend(c, row.event.workspaceId, now))) return tooMany(c)
    const token = newToken()
    await refreshInvite(db, invite.id, {
      tokenHash: await sha256(token),
      sentAt: now,
      expiresAt: new Date(now.getTime() + INVITE_DAYS * DAY),
    })
    await send(c, invite, row.event.title, token)
    return c.json({ invite: inviteView({ ...invite, sentAt: now }) })
  })

  app.delete('/v1/events/:id/helpers/invites/:inviteId', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const invite = await getInvite(db, row.event.workspaceId, c.req.param('inviteId'))
    if (invite && !invite.acceptedAt) await deleteInvite(db, invite.id)
    return c.json({ ok: true })
  })

  app.delete('/v1/events/:id/helpers/:userId', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const ws = row.event.workspaceId
    const role = await getRole(db, ws, c.req.param('userId'))
    if (role === 'owner') return apiError(c, 400, 'owner', 'The owner can’t be removed.')
    if (!role) return apiError(c, 404, 'not_found', 'They are not a helper on this page.')
    await removeMember(db, ws, c.req.param('userId'))
    return c.json({ ok: true })
  })

  app.post('/v1/invites/accept', async (c) => {
    const db = createDb(c.env.DB)
    const parsed = AcceptSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 404, 'invite_gone', GONE)
    const invite = await getInviteByTokenHash(db, await sha256(parsed.data.token))
    const user = c.get('user')
    const now = new Date()
    if (!invite) return apiError(c, 404, 'invite_gone', GONE)
    const current = await getRole(db, invite.workspaceId, user.id)
    if (invite.acceptedAt || invite.expiresAt.getTime() <= now.getTime()) {
      // Opening the link again after joining just opens the page.
      if (!(invite.acceptedAt && current)) return apiError(c, 404, 'invite_gone', GONE)
    } else {
      if (user.email.toLowerCase() !== invite.email)
        return apiError(
          c,
          403,
          'wrong_email',
          `This invite was sent to ${maskEmail(invite.email)}. Sign in with that email.`,
        )
      await acceptInvite(db, invite, user.id, now)
    }
    const event = await getEventRow(db, invite.eventId)
    return c.json({
      eventId: invite.eventId,
      title: event?.title ?? '',
      role: current ?? (await getRole(db, invite.workspaceId, user.id)) ?? invite.role,
    })
  })
}
