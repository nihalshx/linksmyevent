import {
  addFeedback,
  createDb,
  feedbackSentToday,
  getEventForUser,
  updateOwnFeedback,
} from '@linksmyevent/db'
import type { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { apiError } from '../errors'

/** Notes from couples during the beta (phase 1 task 1.25). Signed-in people only, 20 a day each. */
const FeedbackSchema = z.object({
  rating: z.number().int().min(1).max(5).nullish(),
  message: z.string().trim().max(2000, 'Please keep it under 2000 letters.').nullish(),
  source: z.enum(['ready', 'more']),
  eventId: z.string().max(40).nullish(),
  canContact: z.boolean().default(false),
})
const ChangeSchema = FeedbackSchema.pick({ rating: true, message: true, canContact: true }).partial()

export function registerFeedbackRoutes(app: Hono<AppEnv>) {
  app.post('/v1/feedback', async (c) => {
    const parsed = FeedbackSchema.safeParse(await c.req.json().catch(() => ({})))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Please check and try again.')
    const input = parsed.data
    const message = input.message || null
    if (!input.rating && !message) {
      return apiError(c, 400, 'empty', 'Please choose how easy it was, or write a few words.')
    }
    const db = createDb(c.env.DB)
    const user = c.get('user')
    if ((await feedbackSentToday(db, user.id)) >= 20) {
      return apiError(
        c,
        429,
        'too_many',
        'Thank you! That’s a lot of notes for one day. Please write to hello@linksmyevent.com.',
      )
    }
    // Only link a page this person can see; otherwise keep the note without it.
    const event = input.eventId ? await getEventForUser(db, input.eventId, user.id) : null
    const id = await addFeedback(db, {
      userId: user.id,
      eventId: event?.event.id ?? null,
      rating: input.rating ?? null,
      message,
      source: input.source,
      canContact: input.canContact,
    })
    return c.json({ id }, 201)
  })

  app.patch('/v1/feedback/:id', async (c) => {
    const parsed = ChangeSchema.safeParse(await c.req.json().catch(() => ({})))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Please check and try again.')
    const change = {
      ...parsed.data,
      ...(parsed.data.message !== undefined ? { message: parsed.data.message || null } : {}),
    }
    const ok = await updateOwnFeedback(createDb(c.env.DB), c.req.param('id'), c.get('user').id, change)
    if (!ok)
      return apiError(c, 404, 'not_found', 'That note can’t be changed any more. Please send a new one.')
    return c.json({ ok: true })
  })
}
