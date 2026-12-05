import { api } from './api'
import type { BillingView, CheckoutDone, CheckoutStart, PaidPlan, Period } from './billing'
import { openCheckout } from './checkout'

/**
 * One payment, start to end (plan 2026-12-03-payments, Tasks 5 and 6): the server makes the order (it works
 * out the price), Razorpay's window takes the money, the server checks the answer.
 *
 * - `paid`: the server has confirmed it. With `renewsOn`: a monthly plan picked again, whose auto-renew is on
 *   again and takes its first payment on that day.
 * - `slow`: the money went through but our confirm did not answer, or (a bank mandate) waits for the month's
 *   charge; Razorpay tells the server by itself within a minute, so the screen waits and looks again.
 * - `closed`: the couple closed the window without paying.
 *
 * Throws (with the API's plain words) when the payment could not be started.
 */
export type PayResult =
  { result: 'paid'; plan: BillingView['plan']; renewsOn?: string } | { result: 'slow' } | { result: 'closed' }

export interface PayFor {
  item: PaidPlan | 'build'
  period?: Period
  coupon?: string
  workspace?: string
  buildRequestId?: string
}

export async function pay(what: PayFor): Promise<PayResult> {
  const start = await api<CheckoutStart | CheckoutDone>('/v1/billing/checkout', {
    method: 'POST',
    json: what,
  })
  // Nothing to pay: the plan has started, and no payment window opens.
  if ('plan' in start) return { result: 'paid', plan: start.plan }
  const answer = await openCheckout(start)
  if (!answer) return { result: 'closed' }
  try {
    const done = await api<{ plan: BillingView['plan']; renewsOn?: string } | { waiting: true }>(
      '/v1/billing/confirm',
      {
        method: 'POST',
        json: {
          paymentId: start.paymentId,
          razorpayPaymentId: answer.razorpayPaymentId,
          razorpaySignature: answer.razorpaySignature,
          ...(start.subscriptionId ? { razorpaySubscriptionId: start.subscriptionId } : {}),
          ...(what.workspace ? { workspace: what.workspace } : {}),
        },
      },
    )
    if (!('plan' in done)) return { result: 'slow' }
    return { result: 'paid', plan: done.plan, ...(done.renewsOn ? { renewsOn: done.renewsOn } : {}) }
  } catch {
    return { result: 'slow' }
  }
}

/** "3 January 2027", in the reader's own time zone. */
export const dayWords = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
