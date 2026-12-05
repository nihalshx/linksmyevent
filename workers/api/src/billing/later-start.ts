import type { PaidPlan } from '@linksmyevent/content'
import {
  getSubscription,
  updateSubscription,
  type DB,
  type PaymentRow,
  type SubscriptionRow,
} from '@linksmyevent/db'

/**
 * A monthly plan picked again after its auto-renew was stopped (seen on staging, 5 Dec 2026). The month is
 * already paid for, so the new Razorpay subscription starts when that month ends (`start_at`): today Razorpay
 * only checks the card or bank, and its first charge falls on the day the screen shows as "Renews on".
 */

/** Razorpay refuses a start in the past: within this much of the end, the new month simply starts today. */
const MARGIN_MS = 60 * 60 * 1000

/** The day a monthly `plan` picked now starts on (the paid month's end), or null when it starts today. */
export function laterStart(
  sub: SubscriptionRow | null | undefined,
  plan: PaidPlan,
  now: Date,
): string | null {
  if (!sub || sub.status === 'ended' || sub.plan !== plan || sub.period !== 'monthly' || !sub.cancelAtEnd)
    return null
  return Date.parse(sub.currentPeriodEnd) - now.getTime() > MARGIN_MS ? sub.currentPeriodEnd : null
}

/**
 * The account's plan when `payment` is a later-starting subscription's waiting payment: the plan is the
 * same, monthly, still has days, and is either stopped (waiting to be turned back on by it) or already
 * follows it. Its first charge pays this payment, so it is never given up while it waits.
 */
export async function waitingToStart(
  db: DB,
  payment: PaymentRow,
  now: Date,
): Promise<SubscriptionRow | null> {
  if (
    payment.status !== 'created' ||
    payment.kind !== 'plan' ||
    payment.period !== 'monthly' ||
    !payment.razorpaySubscriptionId ||
    !payment.workspaceId
  )
    return null
  const sub = await getSubscription(db, payment.workspaceId)
  if (
    !sub ||
    sub.status === 'ended' ||
    sub.plan !== payment.plan ||
    sub.period !== 'monthly' ||
    Date.parse(sub.currentPeriodEnd) <= now.getTime()
  )
    return null
  const follows = sub.razorpaySubscriptionId === payment.razorpaySubscriptionId
  return follows !== sub.cancelAtEnd ? sub : null
}

/** Auto-renew is on again, with the new subscription. The plan and the day it is paid until stay the same. */
export async function followLaterStart(db: DB, sub: SubscriptionRow, razorpaySubscriptionId: string) {
  if (sub.razorpaySubscriptionId === razorpaySubscriptionId && !sub.cancelAtEnd) return
  await updateSubscription(db, sub.workspaceId, { razorpaySubscriptionId, cancelAtEnd: false })
}
