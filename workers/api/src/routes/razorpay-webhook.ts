import { claimWebhook, createDb, getPaymentByOrder, webhookDone, type DB } from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { razorpayKeys, validWebhook } from '../billing/razorpay'
import { settle, type SettleDeps } from '../billing/settle'
import type { Env } from '../env'
import { apiError, errorLabel } from '../errors'

/**
 * Razorpay's webhook (plan 2026-12-03-payments, Tasks 4 and 6). No session: the only proof is the signature,
 * an HMAC of the raw body with the webhook secret, compared in constant time. The body is never stored and
 * never logged; we take ids and an amount from it and nothing else. The same event arriving twice changes
 * nothing, and an order or subscription that is not ours is answered 200 and ignored (Razorpay would only
 * send it again).
 */

export const WEBHOOK_PATH = '/v1/webhooks/razorpay'

type Json = Record<string, unknown>
const obj = (v: unknown): Json | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null
const text = (v: unknown) => (typeof v === 'string' ? v : '')
/** `payload.<name>.entity` of a Razorpay event, or null. */
const entity = (event: Json, name: string) => obj(obj(obj(event.payload)?.[name])?.entity)

async function sha256Hex(s: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** A handler for one kind of event. Task 6 adds the subscription events. */
export type WebhookHandler = (
  env: Env,
  db: DB,
  deps: SettleDeps,
  event: Json,
  type: string,
  now: Date,
) => Promise<void>

/** `payment.captured` and `order.paid`: a payment for one of our orders. */
const orderPaid: WebhookHandler = async (env, db, deps, event, _type, now) => {
  const paid = entity(event, 'payment')
  const orderId = text(paid?.order_id) || text(entity(event, 'order')?.id)
  const razorpayPaymentId = text(paid?.id)
  const amountPaise = Number(paid?.amount)
  if (!orderId || !razorpayPaymentId || !Number.isInteger(amountPaise)) return
  const payment = await getPaymentByOrder(db, orderId)
  if (!payment) return // not one of our orders
  await settle(env, db, deps, { payment, razorpayPaymentId, amountPaise, now })
}

export function registerRazorpayWebhook(
  app: Hono<AppEnv>,
  deps: SettleDeps,
  subscriptionEvents: Record<string, WebhookHandler> = {},
) {
  const handlers: Record<string, WebhookHandler> = {
    'payment.captured': orderPaid,
    'order.paid': orderPaid,
    ...subscriptionEvents,
  }

  app.post(WEBHOOK_PATH, async (c) => {
    const raw = await c.req.text()
    const signature = c.req.header('x-razorpay-signature')
    const secret = razorpayKeys(c.env).webhookSecret ?? ''
    if (!(await validWebhook(raw, signature, secret)))
      return apiError(c, 400, 'bad_signature', 'This request is not signed by Razorpay.')

    let event: Json | null
    try {
      event = obj(JSON.parse(raw))
    } catch {
      event = null
    }
    const type = text(event?.event)
    const handler = handlers[type]
    // Signed, but nothing we act on: say so once, so Razorpay does not send it again.
    if (!event || !handler) return c.json({ ok: true })

    const db = createDb(c.env.DB)
    // Razorpay's id for this event; a repeat carries the same one. Without it, the body itself is the id.
    const eventId = (c.req.header('x-razorpay-event-id') || `body_${await sha256Hex(raw)}`).slice(0, 100)
    if (!(await claimWebhook(db, eventId, type))) return c.json({ ok: true })
    try {
      await handler(c.env, db, deps, event, type, new Date())
    } catch (error) {
      // Not marked done: Razorpay sends it again, and the work is safe to repeat.
      console.error('billing_webhook_failed', type, errorLabel(error))
      return apiError(c, 500, 'server_error', 'Something went wrong on our side.')
    }
    await webhookDone(db, eventId)
    return c.json({ ok: true })
  })
}
