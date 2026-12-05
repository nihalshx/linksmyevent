import { friendlyIssues, normalizePhone } from '@linksmyevent/content'
import {
  addGuest,
  createDb,
  deleteGuest,
  deleteReply,
  getEventForUser,
  guestsWithReplies,
  importGuests,
  linkReply,
  logReminder,
  rsvpSummary,
  updateGuest,
} from '@linksmyevent/db'
import { MAX_IMPORT, writeXlsx } from '@linksmyevent/sheets'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { guestWorkbook } from '../guest-export'

type C = Context<AppEnv>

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
  group: z.string().trim().max(40, 'Please keep the group name under 40 letters.').optional().nullable(),
})

/** One row of "Add many": the app reads the file on the phone and sends the chosen columns. */
const ImportSchema = z.object({
  guests: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Every guest needs a name.').max(80, 'That name is too long.'),
        phone: z.string().trim().max(200).optional(),
        partySize: z.coerce.number().int().min(1).max(20).default(1),
        group: z.string().trim().max(40).optional(),
        notes: z.string().trim().max(300).optional(),
      }),
    )
    .min(1, 'There are no guests to add.'),
  dryRun: z.boolean().optional(),
})

/** The first readable number in a cell ("98765 43210 / 91234 56789" holds two). */
function firstPhone(raw: string | undefined): string | null {
  for (const piece of (raw ?? '').split(/[/,;|]|\bor\b/i)) {
    const phone = normalizePhone(piece)
    if (phone) return phone
  }
  return null
}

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
    const groups = [...new Set(guests.map((g) => g.group).filter((g): g is string => Boolean(g)))].sort(
      (a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }),
    )
    return c.json({ guests, fromPage, groups, summary: { ...summary, invited: guests.length, waiting } })
  })

  // "Add many": rows from an Excel or CSV file, or the phone's contacts. A dry run only counts.
  app.post('/v1/events/:id/guests/import', async (c) => {
    const { db, row } = await load(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const raw = (await c.req.json().catch(() => null)) as { guests?: unknown } | null
    if (Array.isArray(raw?.guests) && raw.guests.length > MAX_IMPORT)
      return apiError(c, 400, 'too_many', 'That’s more than 2000 guests. Split the file and add it in parts.')
    const parsed = ImportSchema.safeParse(raw)
    if (!parsed.success) {
      const issue = friendlyIssues(parsed.error)[0]
      return apiError(c, 400, 'invalid', issue?.message ?? 'Please check the guests.')
    }
    let unreadablePhones = 0
    const rows = parsed.data.guests.map((g) => {
      const phone = firstPhone(g.phone)
      if (g.phone && !phone) unreadablePhones++
      return { name: g.name, phone, partySize: g.partySize, group: g.group || null, notes: g.notes || null }
    })
    const result = await importGuests(db, row.event.id, rows, { dryRun: parsed.data.dryRun ?? false })
    return c.json({ ...result, unreadablePhones })
  })

  // "Download → Guest list (Excel)": every guest and the headcount, for the couple.
  app.get('/v1/events/:id/guests/export.xlsx', async (c) => {
    const { db, row } = await load(c, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const [{ guests, fromPage }, summary] = await Promise.all([
      guestsWithReplies(db, row.event.id),
      rsvpSummary(db, row.event.id),
    ])
    const file = writeXlsx(guestWorkbook(row.event.draftContent, { guests, fromPage, summary }))
    return new Response(file, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${row.event.slug}-guests.xlsx"`,
        'Cache-Control': 'no-store',
      },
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

  // Delete a reply for good, e.g. when a guest asks for theirs to go (privacy page, "For guests").
  app.delete('/v1/events/:id/replies/:replyId', async (c) => {
    const { db, row } = await load(c, 'editor')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const ok = await deleteReply(db, row.event.id, c.req.param('replyId'))
    return ok ? c.json({ ok: true }) : apiError(c, 404, 'not_found', 'That reply is not on this page.')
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
