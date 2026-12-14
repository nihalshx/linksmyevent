import { z } from 'zod'
import { offerEnd, offerPricePaise, type Offer } from './site-settings'

/**
 * Prices and discounts (plan 2026-12-03-payments, Task 1). The website, admin and the checkout all read these,
 * so they always agree. Money is in paise. The price is the whole price: no tax is added or shown (the owner is
 * not GST-registered, 3 Dec 2026).
 */

export type PaidPlan = 'plus' | 'pro'
export type Period = 'monthly' | 'yearly'

/** The owner’s prices (3 Dec 2026). Plus is ₹399 a year (owner, 14 Dec 2026; it was ₹4,000). Monthly is not sold. */
export const PLAN_PRICES: Record<PaidPlan, Record<Period, number>> = {
  plus: { monthly: 39900, yearly: 39900 },
  pro: { monthly: 49900, yearly: 500000 },
}

/** Built for you: our team makes the page (owner, 3 Dec 2026). */
export const BUILD_PRICE_PAISE = 149900

/** What a coupon can be used on. */
export const COUPON_ITEMS = ['plus', 'pro', 'build'] as const
export type CouponItem = (typeof COUPON_ITEMS)[number]

/** A code our team makes in admin: a percentage or an amount off yearly plans and Built for you. */
export const CouponSchema = z
  .object({
    code: z.string().regex(/^[A-Z0-9]{4,20}$/, 'Use 4 to 20 capital letters and numbers.'),
    pct: z.number().int().min(1).max(90).nullable(),
    offPaise: z.number().int().min(100).nullable(),
    plans: z.array(z.enum(COUPON_ITEMS)).min(1, 'Choose what the code is for.'),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    endedAt: z.string().datetime().nullable(),
    maxUses: z.number().int().min(1).nullable(),
  })
  .refine((c) => (c.pct === null) !== (c.offPaise === null), {
    message: 'Give a percentage or an amount, not both.',
    path: ['pct'],
  })
  .refine((c) => Date.parse(c.endsAt) > Date.parse(c.startsAt), {
    message: 'The end must be after the start.',
    path: ['endsAt'],
  })
export type Coupon = z.infer<typeof CouponSchema>

/** Nobody pays less than ₹1 (Razorpay's smallest payment). */
const MIN_PAY_PAISE = 100

const offerRuns = (o: Offer, at: number) => o.show.plans && Date.parse(o.startsAt) <= at && at < offerEnd(o)
const couponRuns = (c: Coupon, item: CouponItem, at: number) =>
  c.plans.includes(item) && Date.parse(c.startsAt) <= at && at < Date.parse(c.endedAt ?? c.endsAt)

/**
 * What is taken off a yearly plan or Built for you: the bigger of the running offer and the coupon, never both.
 * Monthly plans are always full price. The offer is for plans only.
 */
export function bestDiscount(input: {
  item: CouponItem
  period: Period | null
  listPaise: number
  offer: Offer | null
  coupon: Coupon | null
  now: Date
}): { payPaise: number; offPaise: number; from: 'offer' | 'coupon' | null } {
  const { item, listPaise, offer, coupon } = input
  const none = { payPaise: listPaise, offPaise: 0, from: null }
  if (input.period === 'monthly') return none
  const at = input.now.getTime()
  const floor = (pay: number) => Math.min(listPaise, Math.max(MIN_PAY_PAISE, pay))

  let offerPay = listPaise
  if (offer && item !== 'build' && offerRuns(offer, at))
    offerPay = floor(offerPricePaise(listPaise, item === 'plus' ? offer.plusPct : offer.proPct))

  let couponPay = listPaise
  if (coupon && couponRuns(coupon, item, at))
    couponPay = floor(
      coupon.pct !== null ? offerPricePaise(listPaise, coupon.pct) : listPaise - (coupon.offPaise ?? 0),
    )

  const payPaise = Math.min(offerPay, couponPay)
  if (payPaise >= listPaise) return none
  return { payPaise, offPaise: listPaise - payPaise, from: couponPay < offerPay ? 'coupon' : 'offer' }
}

/**
 * Going up to a dearer plan in the middle of a paid year: the unused days of the old year, as whole rupees off
 * the new price, and never more than all of it. When an offer brings the new plan below what is left of the
 * old one, going up costs nothing (no payment window); the leftover is not paid back.
 */
export function upgradeCredit(
  paidPaise: number,
  periodStart: string,
  periodEnd: string,
  now: Date,
  newPricePaise: number,
): number {
  const start = Date.parse(periodStart)
  const end = Date.parse(periodEnd)
  const left = end - Math.max(now.getTime(), start)
  if (!(end > start) || left <= 0) return 0
  const credit = Math.max(
    0,
    Math.min(Math.floor((paidPaise * left) / (end - start) / 100) * 100, newPricePaise),
  )
  // Razorpay takes nothing under ₹1: when only a few paise would be left, the days cover those too.
  return newPricePaise - credit < MIN_PAY_PAISE ? newPricePaise : credit
}

/** Paise as the couple reads it: ₹5,000, or ₹334.50 when there are paise. */
export function rupees(paise: number): string {
  const whole = paise % 100 === 0
  return `₹${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  })}`
}
