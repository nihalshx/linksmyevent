import { rupees } from '@linksmyevent/content'
import type { BillingView, PaidPlan, Period } from './billing'
import { dayWords } from './pay'

const DAY_MS = 86_400_000
/** A year can be bought again in its last 30 days (the server decides; this only picks the button). */
export const RENEW_DAYS = 30
/** Within this much of the end, a monthly plan picked again starts today (as the server does). */
const LATER_MARGIN_MS = 60 * 60 * 1000
const NAME = { plus: 'Plus' } as const

/**
 * What the plan card offers. `pay` opens Razorpay's window; `mine` is plain text. A note is one short line
 * under the price, said before any money moves.
 */
export type CardAction = { kind: 'pay'; label: string; note?: string } | { kind: 'mine' }

export function cardAction(
  view: Pick<BillingView, 'plan' | 'period' | 'cancelAtEnd' | 'renewsOn' | 'endsOn'>,
  card: PaidPlan,
  shown: Period,
  now: Date,
): CardAction {
  const left = view.endsOn ? Date.parse(view.endsOn) - now.getTime() : Infinity
  if (view.plan !== card) return { kind: 'pay', label: `Choose ${NAME[card]}` }
  if (left <= RENEW_DAYS * DAY_MS && shown === 'yearly')
    return { kind: 'pay', label: `Add a year of ${NAME[card]}` }
  // Auto-renew was stopped: it cannot be turned back on, so the monthly plan is offered again. It starts
  // when the paid month ends, so nothing is taken for that month again.
  if (view.period === 'monthly' && view.cancelAtEnd && shown === 'monthly')
    return {
      kind: 'pay',
      label: `Choose ${NAME[card]} again`,
      ...(left > LATER_MARGIN_MS
        ? {
            note: `Nothing more to pay now: Razorpay only checks your card or bank. Your next payment is on ${dayWords(view.endsOn!)}.`,
          }
        : {}),
    }
  return { kind: 'mine' }
}

/** The amount on a receipt row: a plan that cost nothing says so in words. */
export function receiptAmount(paise: number): string {
  return paise > 0 ? rupees(paise) : 'Nothing to pay'
}

/** How much of the free days is gone, as a whole percent for the bar on Plan and billing. */
export function freeDaysUsed(daysLeft: number, total: number): number {
  return Math.round(Math.min(1, Math.max(0, (total - daysLeft) / total)) * 100)
}
