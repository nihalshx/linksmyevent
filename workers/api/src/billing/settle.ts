import { getSubscription, type DB, type PaymentRow } from '@linksmyevent/db'
import type { Env } from '../env'
import { applyPayment, type BillingDeps } from './apply'
import { razorpayFor } from './razorpay'

export interface SettleDeps extends BillingDeps {
  /** Reaches Razorpay (tests pass a fake). */
  fetch: typeof fetch
}

/**
 * `applyPayment`, plus the one thing it cannot do itself: when the new plan replaces a monthly plan that
 * Razorpay is still renewing (Plus monthly to Pro, or monthly to a paid year), that old auto-renew is
 * stopped at once, so the couple is never charged for both. Used by the checkout's answer, the webhook and
 * the daily job.
 */
export async function settle(
  env: Env,
  db: DB,
  deps: SettleDeps,
  input: {
    payment: PaymentRow
    razorpayPaymentId: string | null
    amountPaise: number
    now: Date
    razorpaySubscriptionId?: string
  },
): Promise<'applied' | 'already' | 'amount_mismatch'> {
  const { payment } = input
  const before =
    payment.kind === 'plan' && payment.workspaceId
      ? await getSubscription(db, payment.workspaceId)
      : undefined
  const result = await applyPayment(env, db, deps, input)
  const old = before?.status === 'ended' ? null : before?.razorpaySubscriptionId
  const current = input.razorpaySubscriptionId ?? payment.razorpaySubscriptionId
  if (result === 'applied' && old && old !== current) {
    try {
      await razorpayFor(env, deps.fetch)?.cancelSubscription(old, false)
    } catch {
      // Our side no longer follows that subscription; admin sees the payment if Razorpay charges it again.
      console.error('billing_old_subscription_not_cancelled', payment.id)
    }
  }
  return result
}
