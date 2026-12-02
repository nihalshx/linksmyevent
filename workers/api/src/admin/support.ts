import {
  addSupportReply,
  createDb,
  getSupport,
  listSupport,
  schema,
  setSupportStatus,
  supportCounts,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { supportReplyEmail, type SendEmail } from '../email'
import { apiError } from '../errors'
import type { Audit } from './website'

/**
 * The support inbox (build roadmap Part 7, board AdminSupport): messages from the contact form and the account's
 * Help form. A reply goes out by email with reply-to hello@, so the person's answer reaches the team's mailbox.
 * The audit log records who did what, never the words or the address.
 */
type C = Context<AppEnv>
type SupportGuard = (action: 'support.read' | 'support.reply') => (c: C) => Response | null

const ReplySchema = z.object({
  body: z.string({ error: 'Write a reply first.' }).trim().min(1, 'Write a reply first.').max(4000),
})
const StatusSchema = z.object({ status: z.enum(schema.SUPPORT_STATUSES) })

export function registerAdminSupportRoutes(
  app: Hono<AppEnv>,
  { guard, audit, sendEmail }: { guard: SupportGuard; audit: Audit; sendEmail: SendEmail },
) {
  app.get('/v1/admin/support', async (c) => {
    const denied = guard('support.read')(c)
    if (denied) return denied
    const asked = c.req.query('status')
    const status = (schema.SUPPORT_STATUSES as readonly string[]).includes(asked ?? '')
      ? (asked as (typeof schema.SUPPORT_STATUSES)[number])
      : 'open'
    const db = createDb(c.env.DB)
    const [messages, counts] = await Promise.all([listSupport(db, status), supportCounts(db)])
    return c.json({
      counts,
      messages: messages.map(({ message, ...m }) => ({ ...m, firstLine: firstLine(message) })),
    })
  })

  app.get('/v1/admin/support/:id', async (c) => {
    const denied = guard('support.read')(c)
    if (denied) return denied
    const message = await getSupport(createDb(c.env.DB), c.req.param('id'))
    if (!message) return apiError(c, 404, 'not_found', 'No such message.')
    return c.json({ message })
  })

  app.post('/v1/admin/support/:id/reply', async (c) => {
    const denied = guard('support.reply')(c)
    if (denied) return denied
    const parsed = ReplySchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Write a reply first.')
    const db = createDb(c.env.DB)
    const message = await getSupport(db, c.req.param('id'))
    if (!message) return apiError(c, 404, 'not_found', 'No such message.')
    try {
      await sendEmail(
        c.env,
        supportReplyEmail(message.email, message.name, firstLine(message.message), parsed.data.body),
      )
    } catch {
      console.error('support_reply_failed', message.id)
      return apiError(c, 502, 'email_failed', 'The email didn’t send. Please try again.')
    }
    await addSupportReply(db, message.id, c.get('staff').id, parsed.data.body)
    await audit(c, 'support.reply', 'support', message.id)
    return c.json({ ok: true })
  })

  app.post('/v1/admin/support/:id/status', async (c) => {
    const denied = guard('support.reply')(c)
    if (denied) return denied
    const parsed = StatusSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Choose Open, Waiting or Done.')
    if (!(await setSupportStatus(createDb(c.env.DB), c.req.param('id'), parsed.data.status)))
      return apiError(c, 404, 'not_found', 'No such message.')
    await audit(c, 'support.status', 'support', c.req.param('id'), { status: parsed.data.status })
    return c.json({ ok: true })
  })
}

/** The first line of a message, at most 80 letters: the list's preview and the reply's subject. */
export function firstLine(message: string) {
  const line = message.trim().split(/\r?\n/)[0] ?? ''
  return line.length > 80 ? `${line.slice(0, 79)}…` : line
}
