import {
  planLimits,
  RsvpSubmissionSchema,
  friendlyIssues,
  saveTheDateOf,
  thankYouOf,
} from '@linksmyevent/content'
import {
  countRsvps,
  createDb,
  hasRsvpFromPhone,
  isFlagOn,
  removeReplyPastLimit,
  saveRsvp,
} from '@linksmyevent/db'
import { isPaused, kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import type { Hono } from 'hono'
import { fromPageServer } from './internal-album'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import type { SendEmail } from '../email'
import { sendReplyEmail } from '../replies/emails'
import { hashIp, type VerifyTurnstile } from '../turnstile'

/**
 * A guest's RSVP (phase 1 task 1.9). Public: no session. Protected by Turnstile, a rate limit per
 * IP + event, and validation against the page the guest actually saw (the published snapshot).
 */
export function registerPublicRsvp(app: Hono<AppEnv>, verify: VerifyTurnstile, sendEmail: SendEmail) {
  app.post('/v1/public/events/:eventId/rsvp', async (c) => {
    const eventId = c.req.param('eventId')
    const ip = c.req.header('cf-connecting-ip') ?? ''

    if (c.env.RSVP_LIMITER) {
      const { success } = await c.env.RSVP_LIMITER.limit({ key: `${ip || 'unknown'}:${eventId}` })
      if (!success)
        return apiError(
          c,
          429,
          'too_many',
          'Too many replies from this connection. Please wait a minute and try again.',
        )
    }

    let raw: unknown
    try {
      raw = await c.req.json()
    } catch {
      return apiError(c, 400, 'bad_request', 'Please fill in the form and try again.')
    }
    const parsed = RsvpSubmissionSchema.safeParse(raw)
    if (!parsed.success) {
      const issue = friendlyIssues(parsed.error)[0]
      return c.json(
        {
          error: { code: 'invalid', message: issue?.message ?? 'Please check the form.', field: issue?.path },
        },
        400,
      )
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

    const snapshot = await c.env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
    if (!snapshot || snapshot.status !== 'live')
      return apiError(c, 404, 'not_found', 'This page is not taking replies.')
    // A Free page after its 30 days is paused for guests (Part 8d).
    if (isPaused(snapshot)) return apiError(c, 403, 'paused', 'This invitation is paused.')
    // A page with a password takes replies only through the page itself, which has checked the password.
    if (snapshot.passwordHash && !fromPageServer(c))
      return apiError(c, 403, 'password', 'Please open the page with its password first.')
    const content = snapshot.content
    // After the day the page says thank you; it wins over the save-the-date (Part 8).
    if (thankYouOf(content).on) return apiError(c, 409, 'closed', 'Replies are closed now. Thank you!')
    // A save-the-date takes no replies; they open with the full invitation (Part 5).
    if (saveTheDateOf(content).on)
      return apiError(c, 409, 'not_open', 'Replies open with the full invitation.')
    const couple = content.people.secondary
      ? `${content.people.primary} and ${content.people.secondary}`
      : content.people.primary
    if (!content.rsvp.enabled)
      return apiError(c, 403, 'rsvp_closed', `${couple} are not taking replies on this page.`)

    // Check the reply against the page the guest saw.
    const asking = content.functions.filter((f) => f.rsvpEnabled)
    const askingIds = new Set(asking.map((f) => f.id))
    if (input.functions.some((id) => !askingIds.has(id))) {
      return apiError(c, 400, 'invalid', 'Please choose from the functions on the page.')
    }
    const chosen =
      input.attending === 'no'
        ? []
        : input.functions.length
          ? input.functions
          : asking.length === 1
            ? [asking[0]!.id]
            : []
    if (input.attending === 'yes' && asking.length > 0 && chosen.length === 0) {
      return apiError(c, 400, 'invalid', 'Please choose at least one function you’re coming to.')
    }
    const max = content.rsvp.maxGuestsPerReply
    if (content.rsvp.askGuestCount && input.guestCount > max) {
      return apiError(c, 400, 'invalid', `Up to ${max} people per reply. Ask others to reply themselves.`)
    }
    const food = content.rsvp.askFood && input.attending !== 'no' ? input.food : undefined
    if (food && !content.rsvp.foodOptions.includes(food))
      return apiError(c, 400, 'invalid', 'Please choose a food option from the list.')

    const db = createDb(c.env.DB)
    // Plan limit, on the server (golden rule 3). Everyone is unlimited during the beta.
    const replyLimit = planLimits(snapshot.plan, await isFlagOn(db, 'beta_unlimited')).replies
    const fullMessage = `This page has all the replies it can take. Please tell ${couple} directly.`
    if (replyLimit !== null) {
      const full = (await countRsvps(db, eventId)) >= replyLimit
      const isUpdate = input.phone ? await hasRsvpFromPhone(db, eventId, input.phone) : false
      if (full && !isUpdate) return apiError(c, 403, 'limit_reached', fullMessage)
    }

    const guestCount = content.rsvp.askGuestCount ? input.guestCount : 1
    const saved = await saveRsvp(db, {
      eventId,
      name: input.name,
      phone: input.phone,
      attending: input.attending,
      guestCount,
      food,
      message: content.rsvp.askMessage ? input.message : undefined,
      functions: asking.map((f) => ({
        functionId: f.id,
        attending: chosen.includes(f.id),
        count: chosen.includes(f.id) ? guestCount : 0,
      })),
      ipHash: ip ? await hashIp(ip, c.env.IP_HASH_SALT ?? '') : undefined,
    })
    // Two new replies can pass the check above at the same moment: the one saved past the limit goes.
    if (
      replyLimit !== null &&
      !saved.updated &&
      (await removeReplyPastLimit(db, eventId, saved.id, replyLimit))
    )
      return apiError(c, 403, 'limit_reached', fullMessage)

    // Emails about replies (Part 8): after the reply is saved, in the background. Only the event id is logged.
    const mail = sendReplyEmail(
      c.env,
      { sendEmail },
      { eventId, workspaceId: snapshot.workspaceId, content, attending: input.attending, people: guestCount },
    ).catch(() => console.error('reply_email_failed', eventId))
    try {
      c.executionCtx.waitUntil(mail)
    } catch {
      await mail // tests have no execution context
    }

    const first = input.name.split(/\s+/)[0]
    const message =
      input.attending === 'yes'
        ? `Thank you, ${first}! ${couple} can’t wait to see you.`
        : input.attending === 'no'
          ? `Thank you for letting ${couple} know, ${first}.`
          : `Thanks, ${first}. You can change your reply any time.`
    return c.json({
      ok: true,
      updated: saved.updated,
      message: saved.updated ? `Your reply is updated. ${message}` : message,
    })
  })
}
