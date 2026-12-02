import { ReplyEmailsSchema, todayInIndia, type EventContent } from '@linksmyevent/content'
import {
  createDb,
  getEventForUser,
  getReplyEmails,
  ownerEmail,
  pageHelpers,
  replyRecipients,
  replyTotals,
  rsvpSummary,
  setReplyEmails,
  type DB,
  type ReplyCounts,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { accountLink, replyEmail, type SendEmail } from '../email'
import type { Env } from '../env'
import { apiError } from '../errors'

/**
 * Emails about replies (build roadmap Part 8, board ReplyEmails). The owner chooses: every reply (at most 20 a
 * day per page), one summary at 8 pm, or none. Emails carry counts only; guests' names stay in the account.
 */
export const EVERY_REPLY_PER_DAY = 20

const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`

/** "So far: 2 coming (6 people), 0 can’t come." */
export function totalsLine(prefix: string, t: ReplyCounts) {
  const maybe = t.maybe ? `, ${t.maybe} not sure yet` : ''
  return `${prefix}${t.coming} coming (${people(t.people)}), ${t.notComing} can’t come${maybe}.`
}

/** "Wedding: 186 coming · Haldi: 74 coming" (people coming to each function that takes replies). */
export async function functionsLine(db: DB, eventId: string, content: EventContent) {
  const asking = content.functions.filter((f) => f.rsvpEnabled)
  if (!asking.length) return ''
  const summary = await rsvpSummary(db, eventId)
  return asking.map((f) => `${f.name}: ${summary.perFunction[f.id]?.coming ?? 0} coming`).join(' · ')
}

const capKey = (eventId: string, now: Date) => `reply-mails:${eventId}:${todayInIndia(now)}`

/** After a reply is saved: email the page's people if they chose "Every reply". Never throws for the guest. */
export async function sendReplyEmail(
  env: Env,
  deps: { sendEmail: SendEmail },
  reply: { eventId: string; workspaceId: string; content: EventContent; attending: string; people: number },
  now = new Date(),
) {
  const db = createDb(env.DB)
  const { mode, alsoTo } = await getReplyEmails(db, reply.eventId)
  if (mode !== 'every') return
  const key = capKey(reply.eventId, now)
  const sent = Number((await env.KV.get(key)) ?? 0)
  if (sent >= EVERY_REPLY_PER_DAY) return
  await env.KV.put(key, String(sent + 1), { expirationTtl: 2 * 24 * 60 * 60 })
  const said =
    reply.attending === 'yes'
      ? `Someone replied: coming (${people(reply.people)}).`
      : reply.attending === 'no'
        ? 'Someone replied: can’t come.'
        : 'Someone replied: maybe.'
  const totals = totalsLine('So far: ', await replyTotals(db, reply.eventId))
  const fns = await functionsLine(db, reply.eventId, reply.content)
  const to = await replyRecipients(db, reply.workspaceId, alsoTo)
  for (const address of to)
    await deps.sendEmail(
      env,
      replyEmail(address, `New reply: ${reply.content.title}`, [said, totals, fns], {
        guests: accountLink(env, '/guests'),
        settings: accountLink(env, '/more/emails'),
      }),
    )
}

export function registerReplyEmailRoutes(app: Hono<AppEnv>) {
  const ownerOnly = async (c: Parameters<Parameters<typeof app.get>[1]>[0]) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id') ?? '', c.get('user').id, 'viewer')
    if (!row) return { res: apiError(c, 404, 'not_found', 'We could not find that page.') }
    if (row.role !== 'owner')
      return { res: apiError(c, 403, 'forbidden', 'Only the page’s owner chooses these emails.') }
    return { db, row }
  }

  const view = async (db: DB, workspaceId: string, eventId: string) => {
    const [choice, helpers, to] = await Promise.all([
      getReplyEmails(db, eventId),
      pageHelpers(db, workspaceId),
      ownerEmail(db, workspaceId),
    ])
    return { ...choice, to, helpers }
  }

  app.get('/v1/events/:id/reply-emails', async (c) => {
    const got = await ownerOnly(c)
    if ('res' in got) return got.res
    return c.json(await view(got.db, got.row.event.workspaceId, got.row.event.id))
  })

  app.put('/v1/events/:id/reply-emails', async (c) => {
    const got = await ownerOnly(c)
    if ('res' in got) return got.res
    const parsed = ReplyEmailsSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Please choose how often.')
    const { db, row } = got
    // Only people who help on this page now can be chosen.
    const helpers = new Set((await pageHelpers(db, row.event.workspaceId)).map((h) => h.userId))
    const alsoTo = [...new Set(parsed.data.alsoTo)].filter((id) => helpers.has(id))
    await setReplyEmails(db, row.event.id, { mode: parsed.data.mode, alsoTo })
    return c.json(await view(db, row.event.workspaceId, row.event.id))
  })
}
