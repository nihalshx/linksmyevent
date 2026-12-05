import { describe, expect, it } from 'vitest'
import type { BillingView } from '../src/lib/billing'
import { dayWords } from '../src/lib/pay'
import { cardAction } from '../src/lib/plan-card'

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
