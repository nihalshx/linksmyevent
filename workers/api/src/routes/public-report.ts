import { REPORT_REASONS, createDb, createReport, getEventRow, recentReportsFrom } from '@linksmyevent/db'
import type { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { hashIp, type VerifyTurnstile } from '../turnstile'

const ReportSchema = z.object({
  reason: z.enum(REPORT_REASONS, { error: 'Please choose what is wrong.' }),
  details: z.string().trim().max(1000).optional(),
  turnstileToken: z.string().max(4096).optional(),
})

/** "Report this page" on every event page (phase 1 task 1.23). Staff review it in Moderation. */
export function registerPublicReport(app: Hono<AppEnv>, verify: VerifyTurnstile) {
  app.post('/v1/public/events/:eventId/report', async (c) => {
    const parsed = ReportSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Please choose what is wrong.')
    const ip = c.req.header('cf-connecting-ip') ?? ''
    if (c.env.TURNSTILE_SECRET_KEY) {
      const ok = parsed.data.turnstileToken
        ? await verify(c.env.TURNSTILE_SECRET_KEY, parsed.data.turnstileToken, ip || undefined)
        : false
      if (!ok)
        return apiError(
          c,
          403,
          'turnstile_failed',
          'We couldn’t check that you’re a person. Please try again.',
        )
    }
    const db = createDb(c.env.DB)
    const eventId = c.req.param('eventId')
    if (!(await getEventRow(db, eventId)))
      return apiError(c, 404, 'not_found', 'We could not find that page.')
    const ipHash = ip ? await hashIp(ip, c.env.IP_HASH_SALT ?? '') : undefined
    if (ipHash && (await recentReportsFrom(db, eventId, ipHash)) >= 3) {
      return apiError(c, 429, 'too_many', 'Thank you, we already have your report about this page.')
    }
    await createReport(db, {
      eventId,
      reason: parsed.data.reason,
      details: parsed.data.details,
      reporterIpHash: ipHash,
    })
    return c.json({ ok: true, message: 'Thank you. Our team will look at this page soon.' })
  })
}
