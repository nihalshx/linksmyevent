import { createDb, createSupportMessage, getEventForUser, schema } from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { cors } from 'hono/cors'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { hashIp, type VerifyTurnstile } from '../turnstile'

/**
 * Messages for the support inbox (build roadmap Part 7, board AdminSupport): the website's contact form
 * (Turnstile, five a minute per connection) and the account's Help form (signed in). Nothing of a message is
 * ever logged: names, emails and words are personal data.
 */
const MESSAGE = z
  .string({ error: 'Please write your message.' })
  .trim()
  .min(1, 'Please write your message.')
  .max(4000, 'Please keep your message under 4,000 letters.')
const TOPIC = z.enum(schema.SUPPORT_TOPICS, { error: 'Please choose what it is about.' })

const PublicSchema = z.object({
  name: z.string({ error: 'Please add your name.' }).trim().min(1, 'Please add your name.').max(80),
  email: z
    .string({ error: 'Please check your email address.' })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Please check your email address.' })),
  topic: TOPIC,
  message: MESSAGE,
  turnstileToken: z.string().max(4096).optional(),
})
const AccountSchema = z.object({ topic: TOPIC, message: MESSAGE, eventId: z.string().max(40).optional() })

const THANKS = 'Thanks. We’ll reply within one working day.'

/** A form post (no JavaScript on the contact page) is answered with a redirect back to it. */
const isForm = (c: Context<AppEnv>) =>
  (c.req.header('content-type') ?? '').includes('application/x-www-form-urlencoded')

export function registerPublicSupport(app: Hono<AppEnv>, verify: VerifyTurnstile) {
  // The contact page (linksmyevent.com) posts here with fetch; no cookies are sent or needed.
  app.use('/v1/public/support', (c, next) =>
    cors({
      origin: (origin) => ([c.env.SITE_ORIGIN, c.env.APP_ORIGIN].includes(origin) ? origin : null),
      allowHeaders: ['Content-Type'],
      allowMethods: ['POST'],
      maxAge: 600,
    })(c, next),
  )
  app.post('/v1/public/support', async (c) => {
    const form = isForm(c)
    const raw = form
      ? Object.fromEntries(await c.req.formData().catch(() => new FormData()))
      : await c.req.json().catch(() => null)
    if (form && raw && typeof raw === 'object' && 'cf-turnstile-response' in raw)
      (raw as Record<string, unknown>).turnstileToken = (raw as Record<string, unknown>)[
        'cf-turnstile-response'
      ]
    // Back to the contact page with a short code (form, check, busy) the page turns into words: never
    // words in the link, so nobody can make the page say something of theirs.
    const back = (q: string) =>
      c.redirect(`${(c.env.SITE_ORIGIN || c.env.APP_ORIGIN).replace(/\/$/, '')}/contact?${q}`, 303)
    const parsed = PublicSchema.safeParse(raw)
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Please check the form.'
      return form ? back('error=form') : apiError(c, 400, 'invalid', message)
    }
    const ip = c.req.header('cf-connecting-ip') ?? ''
    if (c.env.TURNSTILE_SECRET_KEY) {
      const ok = parsed.data.turnstileToken
        ? await verify(c.env.TURNSTILE_SECRET_KEY, parsed.data.turnstileToken, ip || undefined)
        : false
      if (!ok) {
        const message = 'We couldn’t check that you’re a person. Please try again.'
        return form ? back('error=check') : apiError(c, 403, 'turnstile_failed', message)
      }
    }
    if (c.env.SUPPORT_LIMITER) {
      const { success } = await c.env.SUPPORT_LIMITER.limit({ key: `support:${ip}` })
      if (!success) {
        const message = 'You’ve sent a few messages already. Please try again in a minute.'
        return form ? back('error=busy') : apiError(c, 429, 'too_many', message)
      }
    }
    const { name, email, topic, message } = parsed.data
    await createSupportMessage(createDb(c.env.DB), {
      name,
      email,
      topic,
      message,
      source: 'website',
      ipHash: ip ? await hashIp(ip, c.env.IP_HASH_SALT ?? '') : null,
    })
    return form ? back('sent=1') : c.json({ ok: true, message: THANKS }, 201)
  })
}

export function registerAccountSupport(app: Hono<AppEnv>) {
  app.post('/v1/support', async (c) => {
    const parsed = AccountSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success)
      return apiError(c, 400, 'invalid', parsed.error.issues[0]?.message ?? 'Please check the form.')
    const db = createDb(c.env.DB)
    const user = c.get('user')
    // Only a page this person can open is attached, so staff never see a stranger's page by mistake.
    const row = parsed.data.eventId ? await getEventForUser(db, parsed.data.eventId, user.id, 'viewer') : null
    await createSupportMessage(db, {
      name: user.name?.trim() || user.email,
      email: user.email.toLowerCase(),
      topic: parsed.data.topic,
      message: parsed.data.message,
      source: 'account',
      userId: user.id,
      eventId: row?.event.id ?? null,
    })
    return c.json({ ok: true, message: THANKS }, 201)
  })
}
