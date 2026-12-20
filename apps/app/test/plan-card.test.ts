import { describe, expect, it } from 'vitest'
import type { BillingView } from '../src/lib/billing'
import { dayWords } from '../src/lib/pay'
import { cardAction, freeDaysUsed, receiptAmount } from '../src/lib/plan-card'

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
  it('Free: choose Plus', () => {
    expect(cardAction(view({}), 'plus', 'yearly', now)).toEqual({ kind: 'pay', label: 'Choose Plus' })
  })

  it('monthly Plus picked again after stopping: nothing more to pay now, and the day of the next payment', () => {
    const v = view({ plan: 'plus', period: 'monthly', cancelAtEnd: true, endsOn: inDays(30) })
    expect(cardAction(v, 'plus', 'monthly', now)).toEqual({
      kind: 'pay',
      label: 'Choose Plus again',
      note: `Nothing more to pay now: Razorpay only checks your card or bank. Your next payment is on ${dayWords(inDays(30))}.`,
    })
  })

  it('your own plan, and one more year in its last 30 days', () => {
    const renewing = view({ plan: 'plus', period: 'monthly', renewsOn: inDays(25) })
    expect(cardAction(renewing, 'plus', 'monthly', now)).toEqual({ kind: 'mine' })
    const year = view({ plan: 'plus', period: 'yearly', endsOn: inDays(200) })
    expect(cardAction(year, 'plus', 'yearly', now)).toEqual({ kind: 'mine' })
    const lastDays = view({ plan: 'plus', period: 'yearly', endsOn: inDays(20) })
    expect(cardAction(lastDays, 'plus', 'yearly', now)).toEqual({
      kind: 'pay',
      label: 'Add a year of Plus',
    })
  })
})

describe('the amount on a receipt row', () => {
  it('says the money, or that nothing was paid', () => {
    expect(receiptAmount(399900)).toBe('₹3,999')
    expect(receiptAmount(0)).toBe('Nothing to pay')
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
