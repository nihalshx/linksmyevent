import { GUEST_TOKEN } from '@linksmyevent/content'
import { createDb, guestByToken, recordLinkDevice } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { hashIp } from '../turnstile'

const DEVICE = /^[A-Za-z0-9_-]{8,64}$/
const CHANGED = 'This link has changed. Ask the couple for their new link.'

/**
 * A guest's own link (task 2.6, spec 2026-11-30-personal-guest-links): the page asks, through the page
 * server, who this link belongs to. Only the guest's name and earlier choices go back — never their
 * phone number or message, so a forwarded link leaks nothing else. Nothing here is logged.
 */
export function registerPublicGuest(app: Hono<AppEnv>) {
  app.post('/v1/public/events/:eventId/guest', async (c) => {
    const eventId = c.req.param('eventId')
    const ip = c.req.header('cf-connecting-ip') ?? ''
    c.header('Cache-Control', 'no-store')

    if (c.env.RSVP_LIMITER) {
      const { success } = await c.env.RSVP_LIMITER.limit({ key: `guest:${ip || 'unknown'}:${eventId}` })
      if (!success) return apiError(c, 429, 'too_many', 'Too many tries. Please wait a minute.')
    }

    const raw = (await c.req.json().catch(() => ({}))) as { token?: unknown; device?: unknown }
    const token = typeof raw.token === 'string' && GUEST_TOKEN.test(raw.token) ? raw.token : null
    const snapshot = token
      ? await c.env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
      : null
    if (!token || !snapshot || snapshot.status !== 'live') return apiError(c, 404, 'not_found', CHANGED)

    const db = createDb(c.env.DB)
    const guest = await guestByToken(db, eventId, token)
    if (!guest) return apiError(c, 404, 'not_found', CHANGED)

    if (typeof raw.device === 'string' && DEVICE.test(raw.device)) {
      const hash = (await hashIp(`device:${raw.device}`, c.env.IP_HASH_SALT ?? '')).slice(0, 16)
      await recordLinkDevice(db, guest.id, hash)
    }

    const r = guest.reply
    return c.json({
      name: guest.name,
      reply: r
        ? {
            attending: r.attending,
            guestCount: r.guestCount,
            food: r.food,
            functions: r.functions.map((f) => ({ functionId: f.functionId, attending: f.attending })),
          }
        : null,
    })
  })
}
