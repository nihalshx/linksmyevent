import { PLAN_PRICES } from '@linksmyevent/content'
import {
  createPayment,
  deletePayment,
  getCreatedPaymentBySubscription,
  getPaymentByRazorpayPayment,
  getSubscriptionByRazorpayId,
  getUser,
  getWorkspace,
  latestPaymentBySubscription,
  noteRazorpayPayment,
  updateSubscription,
} from '@linksmyevent/db'
import { accountLink, missedPaymentEmail } from '../email'
import type { WebhookHandler } from '../routes/razorpay-webhook'
import { dayWords } from './invoice'
import { followLaterStart, waitingToStart } from './later-start'
import { settle } from './settle'

/**
 * Razorpay's word about a monthly plan (plan 2026-12-03-payments, Task 6). Each event is found by Razorpay's
 * subscription id, which we stored when the couple started the plan; a subscription that is not ours is
 * ignored. We take ids and an amount from the event and nothing else, and every handler is safe to run twice.
 */

/** A missed monthly payment keeps the plan this long while Razorpay tries again. */
export const GRACE_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

type Json = Record<string, unknown>
const obj = (v: unknown): Json | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null
const text = (v: unknown) => (typeof v === 'string' ? v : '')
const entity = (event: Json, name: string) => obj(obj(obj(event.payload)?.[name])?.entity)

/**
 * `subscription.activated` and `subscription.charged`: Razorpay took a month's payment.
 *
 * - The first charge pays the payment the checkout made (the checkout's own answer may get there first).
 * - A later charge of the plan that is running makes a new payment and receipt, and moves the end a month on.
 * - A charge from a subscription we replaced or ended starts nothing: it is kept as a waiting payment with
 *   Razorpay's payment id, which admin Payments shows as "Needs a look".
 */
const charged: WebhookHandler = async (env, db, deps, event, _type, now) => {
  const subscriptionId = text(entity(event, 'subscription')?.id)
  const paid = entity(event, 'payment')
  const razorpayPaymentId = text(paid?.id)
  const amountPaise = Number(paid?.amount)
  // "activated" can come without a payment: the charge that follows carries it.
  if (!subscriptionId || !razorpayPaymentId || !Number.isInteger(amountPaise)) return
  // This charge is already on one of our payments.
  if (await getPaymentByRazorpayPayment(db, razorpayPaymentId)) return

  const first = await getCreatedPaymentBySubscription(db, subscriptionId)
  if (first) {
    await settle(env, db, deps, {
      payment: first,
      razorpayPaymentId,
      amountPaise,
      now,
      razorpaySubscriptionId: subscriptionId,
    })
    return
  }

  const last = await latestPaymentBySubscription(db, subscriptionId)
  if (!last?.workspaceId || !last.plan) return // not one of our subscriptions
  const row = {
    workspaceId: last.workspaceId,
    userId: last.userId,
    kind: 'plan' as const,
    plan: last.plan,
    period: 'monthly' as const,
    buildRequestId: null,
    amountPaise: PLAN_PRICES[last.plan].monthly,
    listPaise: PLAN_PRICES[last.plan].monthly,
    couponId: null,
    offerId: null,
    creditPaise: 0,
    razorpaySubscriptionId: subscriptionId,
  }
  const running = await getSubscriptionByRazorpayId(db, subscriptionId)
  if (running && running.status !== 'ended') {
    const payment = await createPayment(db, row)
    const result = await settle(env, db, deps, {
      payment,
      razorpayPaymentId,
      amountPaise,
      now,
      razorpaySubscriptionId: subscriptionId,
    })
    // The same charge arrived twice at the same moment: the other one has it.
    if (result === 'already') await deletePayment(db, payment.id)
    return
  }
  // A subscription we no longer follow took money: nothing starts, our team looks.
  console.error('billing_stray_charge', last.workspaceId)
  const stray = await createPayment(db, { ...row, amountPaise })
  await noteRazorpayPayment(db, stray.id, razorpayPaymentId)
}

/** `subscription.pending` and `subscription.halted`: this month's payment did not go through. */
const missed: WebhookHandler = async (env, db, deps, event, _type, now) => {
  const subscriptionId = text(entity(event, 'subscription')?.id)
  const sub = subscriptionId ? await getSubscriptionByRazorpayId(db, subscriptionId) : undefined
  // Only once: a plan already in its extra days keeps the day it was given, and gets no second email.
  if (!sub || sub.status !== 'active') return
  const graceUntil = new Date(now.getTime() + GRACE_DAYS * DAY_MS).toISOString()
  await updateSubscription(db, sub.workspaceId, { status: 'past_due', graceUntil })
  const workspace = await getWorkspace(db, sub.workspaceId)
  const owner = workspace ? await getUser(db, workspace.ownerUserId) : undefined
  if (!owner?.email) return
  try {
    await deps.sendEmail(
      env,
      missedPaymentEmail(owner.email, { until: dayWords(graceUntil), url: accountLink(env, '/more/plan') }),
    )
  } catch {
    console.error('billing_missed_email_failed', sub.workspaceId)
  }
}

/**
 * `subscription.authenticated`: the couple finished Razorpay's window. For a monthly plan picked again after
 * auto-renew was stopped (it starts when the paid month ends), this turns auto-renew back on even when the
 * window's own answer never reached us. Any other subscription waits for its charge.
 */
const authenticated: WebhookHandler = async (_env, db, _deps, event, _type, now) => {
  const subscriptionId = text(entity(event, 'subscription')?.id)
  const payment = subscriptionId ? await getCreatedPaymentBySubscription(db, subscriptionId) : undefined
  const sub = payment ? await waitingToStart(db, payment, now) : null
  if (sub) await followLaterStart(db, sub, subscriptionId)
}

/** `subscription.cancelled` and `subscription.completed`: no more charges; the plan runs to its paid end. */
const stopped: WebhookHandler = async (_env, db, _deps, event) => {
  const subscriptionId = text(entity(event, 'subscription')?.id)
  const sub = subscriptionId ? await getSubscriptionByRazorpayId(db, subscriptionId) : undefined
  if (!sub || sub.status === 'ended') return
  await updateSubscription(db, sub.workspaceId, { cancelAtEnd: true })
}

export const subscriptionEvents: Record<string, WebhookHandler> = {
  'subscription.authenticated': authenticated,
  'subscription.activated': charged,
  'subscription.charged': charged,
  'subscription.pending': missed,
  'subscription.halted': missed,
  'subscription.cancelled': stopped,
  'subscription.completed': stopped,
}
