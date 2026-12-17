import { describe, expect, it } from 'vitest'
import { albumOffered, type BillingView, type Quote } from '../src/lib/billing'
import { dayWords } from '../src/lib/pay'
import {
  busyWords,
  freeDaysUsed,
  cardAction,
  cardsShown,
  creditLine,
  priceNotReady,
  receiptAmount,
} from '../src/lib/plan-card'

/** What each plan card on Plan and billing offers (seen on staging, 5 Dec 2026). */
const DAY = 86_400_000
const now = new Date('2026-12-05T08:00:00Z')
const inDays = (d: number) => new Date(now.getTime() + d * DAY).toISOString()
const view = (v: Partial<BillingView>) =>
  ({ plan: 'free', period: null, cancelAtEnd: false, ...v }) as Pick<
    BillingView,
    'plan' | 'period' | 'cancelAtEnd' | 'renewsOn' | 'endsOn'
  >

describe('the plan cards', () => {
  it('Free: choose either plan', () => {
    expect(cardAction(view({}), 'plus', 'monthly', 0, now)).toEqual({ kind: 'pay', label: 'Choose Plus' })
    expect(cardAction(view({}), 'pro', 'yearly', 0, now)).toEqual({ kind: 'pay', label: 'Choose Pro' })
  })

  it('monthly Plus picked again after stopping: nothing more to pay now, and the day of the next payment', () => {
    const v = view({ plan: 'plus', period: 'monthly', cancelAtEnd: true, endsOn: inDays(30) })
    expect(cardAction(v, 'plus', 'monthly', 0, now)).toEqual({
      kind: 'pay',
      label: 'Choose Plus again',
      note: `Nothing more to pay now: Razorpay only checks your card or bank. Your next payment is on ${dayWords(inDays(30))}.`,
    })
  })

  it('a paid year of Plus with months left: Pro monthly is not offered, yearly is', () => {
    const v = view({ plan: 'plus', period: 'yearly', endsOn: inDays(200) })
    expect(cardAction(v, 'pro', 'monthly', 0, now)).toEqual({
      kind: 'yearly',
      note: 'You pay for Plus by the year, so go up to Pro yearly. The days of Plus you have not used come off the price.',
    })
    // Yearly: the credit line shows instead of a note.
    expect(cardAction(v, 'pro', 'yearly', 290400, now)).toEqual({ kind: 'pay', label: 'Go up to Pro' })
  })

  it('going up without a credit says plainly that Plus stops today', () => {
    const monthlyPlus = view({ plan: 'plus', period: 'monthly', renewsOn: inDays(25) })
    const note = 'Pro starts today, and your Plus stops.'
    expect(cardAction(monthlyPlus, 'pro', 'monthly', 0, now)).toEqual({
      kind: 'pay',
      label: 'Go up to Pro',
      note,
    })
    expect(cardAction(monthlyPlus, 'pro', 'yearly', 0, now)).toEqual({
      kind: 'pay',
      label: 'Go up to Pro',
      note,
    })
    // A year in its last 30 days may go up to Pro monthly.
    const lastDays = view({ plan: 'plus', period: 'yearly', endsOn: inDays(20) })
    expect(cardAction(lastDays, 'pro', 'monthly', 0, now)).toEqual({
      kind: 'pay',
      label: 'Go up to Pro',
      note,
    })
  })

  it('your own plan, and Plus while on Pro', () => {
    const renewing = view({ plan: 'plus', period: 'monthly', renewsOn: inDays(25) })
    expect(cardAction(renewing, 'plus', 'monthly', 0, now)).toEqual({ kind: 'mine' })
    const lastDays = view({ plan: 'plus', period: 'yearly', endsOn: inDays(20) })
    expect(cardAction(lastDays, 'plus', 'yearly', 0, now)).toEqual({
      kind: 'pay',
      label: 'Add a year of Plus',
    })
    const pro = view({ plan: 'pro', period: 'monthly', renewsOn: inDays(25) })
    expect(cardAction(pro, 'plus', 'monthly', 0, now)).toEqual({ kind: 'included' })
  })
})

// Staging, 5 Dec 2026: the Pro card read "₹5,000 struck, ₹1 for one year, ₹3,749 comes off": the offer's part
// was missing, so the numbers did not add up.
describe('the line under Pro’s price when days of Plus come off', () => {
  const q = (over: Partial<Quote>): Quote => ({
    listPaise: 500000,
    payPaise: 200000,
    offPaise: 0,
    creditPaise: 300000,
    from: null,
    ...over,
  })

  it('says nothing when no days come off', () => {
    expect(creditLine(q({ creditPaise: 0, payPaise: 500000 }))).toBeNull()
  })

  it('the days alone', () => {
    expect(creditLine(q({}))).toBe('₹3,000 comes off for the days of Plus you have not used.')
  })

  it('with the offer or a code, the price after it comes first, so the numbers add up', () => {
    expect(creditLine(q({ offPaise: 125000, payPaise: 75000, from: 'offer' }))).toBe(
      'With the offer, a year of Pro is ₹3,750. ₹3,000 comes off for the days of Plus you have not used.',
    )
    expect(creditLine(q({ offPaise: 50000, payPaise: 150000, from: 'coupon' }))).toBe(
      'With your code, a year of Pro is ₹4,500. ₹3,000 comes off for the days of Plus you have not used.',
    )
  })

  it('nothing to pay: the days cover all of it, and Pro starts at once', () => {
    expect(creditLine(q({ offPaise: 150000, payPaise: 0, creditPaise: 350000, from: 'offer' }))).toBe(
      'With the offer, a year of Pro is ₹3,500. The days of Plus you have not used cover all of it, so Pro starts today with nothing to pay. Days of Plus beyond that are not paid back.',
    )
  })
})

// Nothing to pay opens no payment window, so the button never says it does (review, 5 Dec 2026).
describe('the button while it works', () => {
  it('opens the payment window, or switches when there is nothing to pay', () => {
    expect(busyWords('pro', 150000)).toBe('Opening the payment window…')
    expect(busyWords('plus', 400000)).toBe('Opening the payment window…')
    expect(busyWords('pro', 0)).toBe('Switching to Pro…')
  })
})

// Going up from a Plus year, the price depends on the days left: no tap before it is known (review, 5 Dec 2026).
describe('waiting for the price', () => {
  it('Plus going up to Pro by the year waits for its price', () => {
    expect(priceNotReady(view({ plan: 'plus', period: 'yearly' }), 'pro', 'yearly', false)).toBe(true)
    expect(priceNotReady(view({ plan: 'plus', period: 'yearly' }), 'pro', 'yearly', true)).toBe(false)
  })
  it('nobody else waits', () => {
    expect(priceNotReady(view({ plan: 'free' }), 'pro', 'yearly', false)).toBe(false)
    expect(priceNotReady(view({ plan: 'plus', period: 'monthly' }), 'pro', 'yearly', false)).toBe(false)
    expect(priceNotReady(view({ plan: 'plus', period: 'yearly' }), 'plus', 'yearly', false)).toBe(false)
  })
})

describe('the amount on a receipt row', () => {
  it('says the money, or that nothing was paid', () => {
    expect(receiptAmount(399900)).toBe('₹3,999')
    expect(receiptAmount(0)).toBe('Nothing to pay')
  })
})

// Admin can close Pro (owner, 14 Dec 2026): nobody new can buy it; people on Pro still see their plan.
describe('which plan cards show', () => {
  it('shows Plus and Pro while Pro is offered', () => {
    expect(cardsShown({ plan: 'free', pro: true })).toEqual(['plus', 'pro'])
  })
  it('leaves Pro out when it is closed', () => {
    expect(cardsShown({ plan: 'free', pro: false })).toEqual(['plus'])
    expect(cardsShown({ plan: 'plus', pro: false })).toEqual(['plus'])
  })
  it('keeps Pro for an account that is on Pro', () => {
    expect(cardsShown({ plan: 'pro', pro: false })).toEqual(['plus', 'pro'])
  })
})

describe('the way in to the photo album', () => {
  it('shows while Pro is offered, and before the plan has loaded', () => {
    expect(albumOffered(undefined)).toBe(true)
    expect(albumOffered({ plan: 'free', pro: true })).toBe(true)
  })
  it('is hidden when Pro is closed, except for an account on Pro', () => {
    expect(albumOffered({ plan: 'plus', pro: false })).toBe(false)
    expect(albumOffered({ plan: 'pro', pro: false })).toBe(true)
  })
})

describe('freeDaysUsed', () => {
  it('is the share of the free days already gone, for the bar', () => {
    expect(freeDaysUsed(9, 14)).toBe(36)
    expect(freeDaysUsed(14, 14)).toBe(0)
    expect(freeDaysUsed(0, 14)).toBe(100)
  })

  it('stays between 0 and 100 whatever the server sends', () => {
    expect(freeDaysUsed(20, 14)).toBe(0)
    expect(freeDaysUsed(-2, 14)).toBe(100)
  })
})
