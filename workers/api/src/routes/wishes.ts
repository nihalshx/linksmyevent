import { WishInputSchema, friendlyIssues, wishesOn } from '@linksmyevent/content'
import {
  addWish,
  createDb,
  deleteWish,
  getEventForUser,
  listWishes,
  roleAtLeast,
  setWishStatus,
  wishCounts,
} from '@linksmyevent/db'
import { isPaused, kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import type { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { hashIp, type VerifyTurnstile } from '../turnstile'
import { liveSnapshotPatch, snapshotWishes } from './events'
import { fromPageServer } from './internal-album'

/**
 * Guests leave a wish (build roadmap Part 8, board GuestThanks). Public, through the page's own address
 * (`/_wish` on the page server). Turnstile, 5 a minute per IP + page, at most 1000 a page. The name and words
 * are personal data and are never logged.
 */
export function registerPublicWishes(app: Hono<AppEnv>, verify: VerifyTurnstile) {
  app.post('/v1/public/events/:eventId/wishes', async (c) => {
    const eventId = c.req.param('eventId')
    const ip = c.req.header('cf-connecting-ip') ?? ''

    if (c.env.WISH_LIMITER) {
      const { success } = await c.env.WISH_LIMITER.limit({ key: `${ip || 'unknown'}:${eventId}` })
      if (!success)
        return apiError(c, 429, 'too_many', 'Too many wishes from this connection. Please wait a minute.')
    }

    const parsed = WishInputSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) {
      const issue = friendlyIssues(parsed.error)[0]
      return apiError(c, 400, 'invalid', issue?.message ?? 'Please write your wish and try again.')
    }
    const input = parsed.data

    if (c.env.TURNSTILE_SECRET_KEY) {
      const ok = input.turnstileToken
        ? await verify(c.env.TURNSTILE_SECRET_KEY, input.turnstileToken, ip || undefined)
        : false
      if (!ok)
        return apiError(
          c,
          403,
          'turnstile_failed',
          'We couldn’t check that you’re a person. Please try again.',
        )
    }

    const snapshot = /^evt_[A-Za-z0-9_-]+$/.test(eventId)
      ? await c.env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
      : null
    if (!snapshot || snapshot.status !== 'live' || !wishesOn(snapshot.content))
      return apiError(c, 404, 'not_found', 'This page isn’t taking wishes.')
    // A Free page after its 30 days is paused for guests (Part 8d).
    if (isPaused(snapshot)) return apiError(c, 403, 'paused', 'This invitation is paused.')
    // A page with a password takes wishes only through the page itself, which has checked the password.
    if (snapshot.passwordHash && !fromPageServer(c))
      return apiError(c, 403, 'password', 'Please open the page with its password first.')

    const saved = await addWish(createDb(c.env.DB), {
      eventId,
      name: input.name,
      message: input.message,
      ipHash: ip ? await hashIp(ip, c.env.IP_HASH_SALT ?? '') : undefined,
    })
    if (!saved) return apiError(c, 409, 'full', 'This page has all the wishes it can take.')

    const { primary, secondary } = snapshot.content.people
    const couple = secondary ? `${primary} and ${secondary}` : primary
    return c.json({ ok: true, message: `Thank you! ${couple} will see your wish first.` }, 201)
  })
}

const StatusSchema = z.object({
  status: z.enum(['shown', 'hidden'], { error: 'Choose Show it or Hide.' }),
})

/**
 * The couple's wishes inbox (board WishesInbox): everyone on the page can read the wishes; editors choose
 * which ones the page shows. A live page changes at once (newest 60 shown).
 */
export function registerWishRoutes(app: Hono<AppEnv>) {
  app.get('/v1/events/:id/wishes', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const [wishes, counts] = await Promise.all([listWishes(db, row.event.id), wishCounts(db, row.event.id)])
    return c.json({
      wishes: wishes.map((w) => ({
        id: w.id,
        name: w.name,
        message: w.message,
        status: w.status,
        createdAt: w.createdAt.toISOString(),
      })),
      counts,
    })
  })

  app.post('/v1/events/:id/wishes/:wishId', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!roleAtLeast(row.role, 'editor'))
      return apiError(
        c,
        403,
        'forbidden',
        'You can see the wishes, but only the couple can choose which show.',
      )
    const parsed = StatusSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Choose Show it or Hide.')
    const eventId = row.event.id
    if (!(await setWishStatus(db, eventId, c.req.param('wishId'), parsed.data.status)))
      return apiError(c, 404, 'not_found', 'That wish isn’t on this page.')
    const wishes = await snapshotWishes(db, eventId)
    await liveSnapshotPatch(c.env, eventId, (snap) => ({ ...snap, wishes }))
    return c.json({ ok: true, counts: await wishCounts(db, eventId) })
  })

  // Delete a wish for good, e.g. when a guest asks for theirs to go (privacy page, "For guests").
  app.delete('/v1/events/:id/wishes/:wishId', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!roleAtLeast(row.role, 'editor'))
      return apiError(c, 403, 'forbidden', 'You can see the wishes, but only the couple can delete one.')
    const eventId = row.event.id
    if (!(await deleteWish(db, eventId, c.req.param('wishId'))))
      return apiError(c, 404, 'not_found', 'That wish isn’t on this page.')
    const wishes = await snapshotWishes(db, eventId)
    await liveSnapshotPatch(c.env, eventId, (snap) => ({ ...snap, wishes }))
    return c.json({ ok: true, counts: await wishCounts(db, eventId) })
  })
}
