import { friendlyIssues, normalizePhone } from '@linksmyevent/content'
import {
  addGuest,
  createDb,
  deleteGuest,
  getEventForUser,
  guestsWithReplies,
  linkReply,
  logReminder,
  newGuestLinkToken,
  rsvpSummary,
  updateGuest,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { eventUrl } from './events'

type C = Context<AppEnv>

/** A guest's own link opened on this many phones may have been forwarded (spec 2026-11-30). */
export const FORWARDED_AT = 4

const guestLink = (c: C, slug: string, token: string) => `${eventUrl(c.env, slug)}?g=${token}`

const phoneField = z
  .string()
  .trim()
  .max(20)
  .optional()
  .nullable()
  .transform((v, ctx) => {
    if (!v) return null
    const phone = normalizePhone(v)
    if (!phone) {
      ctx.addIssue({
        code: 'custom',
        message: 'Please check the phone number (10 digits, or start with + and the country code).',
      })
      return z.NEVER
    }
    return phone
  })

const GuestSchema = z.object({
  name: z.string().trim().min(1, 'Please add a name.').max(80, 'That name is too long.'),
  phone: phoneField,
  partySize: z.coerce.number().int().min(1).max(20).default(1),
  notes: z.string().trim().max(300).optional().nullable(),
})

async function parse<T>(c: C, schema: z.ZodType<T>) {
  const raw = await c.req.json().catch(() => null)
  const parsed = schema.safeParse(raw)
  if (parsed.success) return { data: parsed.data }
  const issue = friendlyIssues(parsed.error)[0]
  return {
    res: c.json(
      { error: { code: 'invalid', message: issue?.message ?? 'Please check this.', field: issue?.path } },
      400,
    ),
  }
}

/** Guests and replies (phase 1 task 1.17). Viewers can read; editors change. */
export function registerGuestRoutes(app: Hono<AppEnv>) {
  const load = async (c: C, role: 'viewer' | 'editor') => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id') ?? '', c.get('user').id, role)
    return { db, row }
  }

  app.get('/v1/events/:id/guests', async (c) => {
    const { db, row } = await load(c, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const [{ guests, fromPage }, summary] = await Promise.all([
      guestsWithReplies(db, row.event.id),
      rsvpSummary(db, row.event.id),
    ])
    const waiting = guests.filter((g) => g.status === 'waiting').length
    return c.json({
      guests: guests.map(({ token, ...g }) => ({
        ...g,
        link: token ? guestLink(c, row.event.slug, token) : null,
        forwarded: g.linkPhones >= FORWARDED_AT,
      })),
      fromPage,
      summary: { ...summary, invited: guests.length, waiting },
    })
  })

  app.post('/v1/events/:id/guests', async (c) => {
    const { db, row } = await load(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const parsed = await parse(c, GuestSchema)
    if (parsed.res) return parsed.res
    const guest = await addGuest(db, row.event.id, parsed.data)
    return c.json({ guest }, 201)
  })

  app.patch('/v1/events/:id/guests/:guestId', async (c) => {
    const { db, row } = await load(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const parsed = await parse(c, GuestSchema.partial())
    if (parsed.res) return parsed.res
    const ok = await updateGuest(db, row.event.id, c.req.param('guestId'), parsed.data)
    return ok ? c.json({ ok: true }) : apiError(c, 404, 'not_found', 'That guest is not on this list.')
  })

  app.delete('/v1/events/:id/guests/:guestId', async (c) => {
    const { db, row } = await load(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const ok = await deleteGuest(db, row.event.id, c.req.param('guestId'))
    return ok ? c.json({ ok: true }) : apiError(c, 404, 'not_found', 'That guest is not on this list.')
  })

  // "Make a new link": the old link stops working; the couple sends the new one.
  app.post('/v1/events/:id/guests/:guestId/new-link', async (c) => {
    const { db, row } = await load(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const token = await newGuestLinkToken(db, row.event.id, c.req.param('guestId'))
    return token
      ? c.json({ link: guestLink(c, row.event.slug, token) })
      : apiError(c, 404, 'not_found', 'That guest is not on this list.')
  })

  // "New from the page": attach a reply to a guest, or add the guest from the reply.
  app.post('/v1/events/:id/replies/:replyId/link', async (c) => {
    const { db, row } = await load(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const raw = (await c.req.json().catch(() => ({}))) as { guestId?: unknown }
    const guestId = typeof raw.guestId === 'string' ? raw.guestId : undefined
    const linked = await linkReply(db, row.event.id, c.req.param('replyId'), guestId)
    return linked
      ? c.json({ guestId: linked })
      : apiError(c, 404, 'not_found', 'That reply or guest is not on this page.')
  })

  // One-tap reminders open WhatsApp on the couple's phone; we only note that it was sent.
  app.post('/v1/events/:id/reminders', async (c) => {
    const { db, row } = await load(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const raw = (await c.req.json().catch(() => ({}))) as { guestId?: unknown }
    if (typeof raw.guestId !== 'string') return apiError(c, 400, 'invalid', 'Which guest?')
    const at = await logReminder(db, row.event.id, raw.guestId, c.get('user').id)
    return at ? c.json({ ok: true, at }) : apiError(c, 404, 'not_found', 'That guest is not on this list.')
  })
}
