import { rupees } from '@linksmyevent/content'
import type { BillingView, PaidPlan, Period, Quote } from './billing'
import { dayWords } from './pay'

const DAY_MS = 86_400_000
/** A year can be bought again in its last 30 days (the server decides; this only picks the button). */
export const RENEW_DAYS = 30
/** Within this much of the end, a monthly plan picked again starts today (as the server does). */
const LATER_MARGIN_MS = 60 * 60 * 1000
const NAME = { plus: 'Plus', pro: 'Pro' } as const

/**
 * What one plan card offers. `pay` opens Razorpay's window; `yearly` means this plan goes up by the year
 * (the screen offers to show yearly); `mine` and `included` are plain text. A note is one short line under
 * the price, said before any money moves.
 */
export type CardAction =
  | { kind: 'pay'; label: string; note?: string }
  | { kind: 'yearly'; note: string }
  | { kind: 'mine' }
  | { kind: 'included' }

export function cardAction(
  view: Pick<BillingView, 'plan' | 'period' | 'cancelAtEnd' | 'renewsOn' | 'endsOn'>,
  card: PaidPlan,
  shown: Period,
  creditPaise: number,
  now: Date,
): CardAction {
  const left = view.endsOn ? Date.parse(view.endsOn) - now.getTime() : Infinity
  if (view.plan === card) {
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
  if (view.plan === 'pro') return { kind: 'included' }
  if (view.plan === 'plus') {
    // Pro monthly starts today: a paid year of Plus with months left would be thrown away.
    if (shown === 'monthly' && view.period === 'yearly' && left > RENEW_DAYS * DAY_MS)
      return {
        kind: 'yearly',
        note: 'You pay for Plus by the year, so go up to Pro yearly. The days of Plus you have not used come off the price.',
      }
    return {
      kind: 'pay',
      label: 'Go up to Pro',
      ...(creditPaise > 0 ? {} : { note: 'Pro starts today, and your Plus stops.' }),
    }
  }
  return { kind: 'pay', label: `Choose ${NAME[card]}` }
}

/**
 * The line under Pro's price when the unused days of a paid Plus year come off. It names every step (the offer
 * or code first, then the days), so the struck price, the steps and the price add up.
 */
export function creditLine(
  quote: Pick<Quote, 'listPaise' | 'payPaise' | 'offPaise' | 'creditPaise' | 'from'>,
): string | null {
  if (quote.creditPaise <= 0) return null
  const before =
    quote.offPaise > 0
      ? `${quote.from === 'coupon' ? 'With your code' : 'With the offer'}, a year of Pro is ${rupees(quote.listPaise - quote.offPaise)}. `
      : ''
  return (
    before +
    (quote.payPaise <= 0
      ? 'The days of Plus you have not used cover all of it, so Pro starts today with nothing to pay. Days of Plus beyond that are not paid back.'
      : `${rupees(quote.creditPaise)} comes off for the days of Plus you have not used.`)
  )
}

/** What a plan's button says while it works: with nothing to pay, no payment window opens. */
export function busyWords(card: PaidPlan, payPaise: number): string {
  return payPaise <= 0 ? `Switching to ${NAME[card]}…` : 'Opening the payment window…'
}

/**
 * Going up from a Plus year to a Pro year, the price depends on the days of Plus left. Until the server has
 * said it, the button waits: a tap must never do something other than what the card shows.
 */
export function priceNotReady(
  view: Pick<BillingView, 'plan' | 'period'>,
  card: PaidPlan,
  shown: Period,
  hasQuote: boolean,
): boolean {
  return !hasQuote && view.plan === 'plus' && view.period === 'yearly' && card === 'pro' && shown === 'yearly'
}

/** The amount on a receipt row: a switch that cost nothing says so in words. */
export function receiptAmount(paise: number): string {
  return paise > 0 ? rupees(paise) : 'Nothing to pay'
}

/**
 * The plan cards the screen shows. Admin can close Pro (owner, 14 Dec 2026): then only Plus shows, except to
 * an account that is on Pro, which still sees its own plan.
 */
export function cardsShown(view: Pick<BillingView, 'plan' | 'pro'>): PaidPlan[] {
  return view.pro || view.plan === 'pro' ? ['plus', 'pro'] : ['plus']
}

/** How much of the free days is gone, as a whole percent for the bar on Plan and billing. */
export function freeDaysUsed(daysLeft: number, total: number): number {
  return Math.round(Math.min(1, Math.max(0, (total - daysLeft) / total)) * 100)
}
