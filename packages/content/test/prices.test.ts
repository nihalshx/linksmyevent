import { describe, expect, it } from 'vitest'
import {
  rupees,
  BUILD_PRICE_PAISE,
  CouponSchema,
  PLAN_PRICES,
  bestDiscount,
  upgradeCredit,
  type Coupon,
  type Offer,
} from '../src'

/** Prices and discounts in one place (plan 2026-12-03-payments, Task 1). */

const now = new Date('2026-12-10T00:00:00.000Z')
const offer: Offer = {
  id: 'ofr_launch',
  name: 'Launch offer',
  barLine: '30% off yearly plans',
  popupTitle: 'Launch offer',
  popupWords: '',
  popupMediaId: null,
  plusPct: 30,
  proPct: 30,
  startsAt: '2026-12-01T00:00:00.000Z',
  endsAt: '2026-12-31T00:00:00.000Z',
  endedAt: null,
  show: { bar: true, popup: true, plans: true },
}
const coupon = (over: Partial<Coupon> = {}): Coupon => ({
  code: 'ANU50',
  pct: 50,
  offPaise: null,
  plans: ['plus', 'pro'],
  startsAt: '2026-12-01T00:00:00.000Z',
  endsAt: '2026-12-31T00:00:00.000Z',
  endedAt: null,
  maxUses: null,
  ...over,
})
const plusYear = { item: 'plus', period: 'yearly', listPaise: 400000, now } as const

describe('prices', () => {
  it('holds the owner’s prices (3 Dec 2026)', () => {
    expect(PLAN_PRICES).toEqual({
      plus: { monthly: 39900, yearly: 400000 },
      pro: { monthly: 49900, yearly: 500000 },
    })
    expect(BUILD_PRICE_PAISE).toBe(149900)
  })
})

describe('bestDiscount', () => {
  it('takes the offer off a yearly plan', () => {
    expect(bestDiscount({ ...plusYear, offer, coupon: null })).toEqual({
      payPaise: 280000,
      offPaise: 120000,
      from: 'offer',
    })
  })

  it('gives the bigger of the offer and the coupon, never both', () => {
    expect(bestDiscount({ ...plusYear, offer, coupon: coupon() })).toEqual({
      payPaise: 200000,
      offPaise: 200000,
      from: 'coupon',
    })
    const small = coupon({ pct: null, offPaise: 50000 })
    expect(bestDiscount({ ...plusYear, offer, coupon: small }).from).toBe('offer')
    expect(bestDiscount({ ...plusYear, offer: null, coupon: small })).toEqual({
      payPaise: 350000,
      offPaise: 50000,
      from: 'coupon',
    })
  })

  it('takes nothing off a monthly plan', () => {
    expect(
      bestDiscount({ item: 'plus', period: 'monthly', listPaise: 39900, now, offer, coupon: coupon() }),
    ).toEqual({ payPaise: 39900, offPaise: 0, from: null })
  })

  it('ignores a coupon that has not started, has ended, was ended early or is for something else', () => {
    const none = { payPaise: 400000, offPaise: 0, from: null }
    const run = (c: Coupon) => bestDiscount({ ...plusYear, offer: null, coupon: c })
    expect(run(coupon({ startsAt: '2026-12-11T00:00:00.000Z' }))).toEqual(none)
    expect(run(coupon({ endsAt: '2026-12-10T00:00:00.000Z' }))).toEqual(none)
    expect(run(coupon({ endedAt: '2026-12-05T00:00:00.000Z' }))).toEqual(none)
    expect(run(coupon({ plans: ['build'] }))).toEqual(none)
  })

  it('ignores an offer that is not shown on the plans, or is not running', () => {
    const hidden = { ...offer, show: { ...offer.show, plans: false } }
    expect(bestDiscount({ ...plusYear, offer: hidden, coupon: null }).from).toBeNull()
    const over = { ...offer, endedAt: '2026-12-05T00:00:00.000Z' }
    expect(bestDiscount({ ...plusYear, offer: over, coupon: null }).from).toBeNull()
  })

  it('takes a coupon off Built for you; the offer is for plans only', () => {
    const build = { item: 'build', period: null, listPaise: 149900, now } as const
    expect(bestDiscount({ ...build, offer, coupon: null }).from).toBeNull()
    expect(
      bestDiscount({ ...build, offer, coupon: coupon({ pct: null, offPaise: 50000, plans: ['build'] }) }),
    ).toEqual({ payPaise: 99900, offPaise: 50000, from: 'coupon' })
  })

  it('never goes below ₹1', () => {
    const huge = coupon({ pct: null, offPaise: 9_000_000 })
    expect(bestDiscount({ ...plusYear, offer: null, coupon: huge })).toEqual({
      payPaise: 100,
      offPaise: 399900,
      from: 'coupon',
    })
  })
})

describe('upgradeCredit', () => {
  const start = '2026-01-01T00:00:00.000Z'
  const end = '2027-01-01T00:00:00.000Z'
  it('gives back the unused days of the old year, in whole rupees', () => {
    // 100 of 365 days used: 265/365 of ₹4,000 = ₹2,904.10…
    expect(upgradeCredit(400000, start, end, new Date('2026-04-11T00:00:00.000Z'), 500000)).toBe(290400)
  })
  it('gives nothing once the year has ended, or before it has a length', () => {
    expect(upgradeCredit(400000, start, end, new Date('2027-02-01T00:00:00.000Z'), 500000)).toBe(0)
    expect(upgradeCredit(400000, end, end, new Date('2026-06-01T00:00:00.000Z'), 500000)).toBe(0)
  })
  // An offer that starts after Plus was paid can bring Pro below what is left of Plus (staging, 5 Dec 2026):
  // the unused days then cover all of Pro, so going up costs nothing, never "₹1" and never less than nothing.
  it('covers at most the whole new price', () => {
    expect(upgradeCredit(900000, start, end, new Date(start), 500000)).toBe(500000)
    expect(upgradeCredit(400000, start, end, new Date(start), 375000)).toBe(375000)
  })
  // Razorpay takes nothing under ₹1: a few paise left (a price that is not whole rupees) are covered too.
  it('never leaves less than ₹1 to pay', () => {
    expect(upgradeCredit(375000, start, end, new Date(start), 375050)).toBe(375050)
    expect(upgradeCredit(375000, start, end, new Date(start), 375100)).toBe(375000)
  })
})

describe('CouponSchema', () => {
  const base = {
    code: 'ANU50',
    pct: 50,
    offPaise: null,
    plans: ['plus'],
    startsAt: '2026-12-01T00:00:00.000Z',
    endsAt: '2026-12-31T00:00:00.000Z',
    endedAt: null,
    maxUses: null,
  }
  it('takes a percentage or an amount, not both and not neither', () => {
    expect(CouponSchema.safeParse(base).success).toBe(true)
    expect(CouponSchema.safeParse({ ...base, pct: null, offPaise: 50000 }).success).toBe(true)
    expect(CouponSchema.safeParse({ ...base, offPaise: 50000 }).success).toBe(false)
    expect(CouponSchema.safeParse({ ...base, pct: null }).success).toBe(false)
  })
  it('refuses odd codes, empty plan lists and an end before the start', () => {
    expect(CouponSchema.safeParse({ ...base, code: 'anu50' }).success).toBe(false)
    expect(CouponSchema.safeParse({ ...base, code: 'A B' }).success).toBe(false)
    expect(CouponSchema.safeParse({ ...base, plans: [] }).success).toBe(false)
    expect(CouponSchema.safeParse({ ...base, endsAt: base.startsAt }).success).toBe(false)
    expect(CouponSchema.safeParse({ ...base, maxUses: 0 }).success).toBe(false)
  })
})

describe('rupees', () => {
  it('writes paise the way people in India read money', () => {
    expect(rupees(400000)).toBe('₹4,000')
    expect(rupees(14990000)).toBe('₹1,49,900')
    expect(rupees(33450)).toBe('₹334.50')
    expect(rupees(0)).toBe('₹0')
  })
})
