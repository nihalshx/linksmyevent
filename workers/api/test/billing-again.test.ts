import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { addMonths } from '../src/billing/apply'
import { runBillingDaily } from '../src/billing/daily'
import {
  DAY,
  fakeRazorpay,
  json,
  makePage,
  openPayments,
  orderSignature,
  paymentRows,
  subscriptionEvent,
  subscriptionRow,
  subscriptionSignature,
  webhook,
  workspaceOf,
  workspaceRow,
  type Api,
  type Client,
  type FakeRazorpay,
} from './billing-helpers'
import { testApi } from './helpers'

/**
 * A monthly plan picked again after auto-renew was stopped, and going up to Pro from a paid year (seen on
 * staging, 5 Dec 2026). Picking the same month again must not take money for a month that is already paid
 * for: the new auto-renew starts when the paid month ends, and the screen's "Renews on" is the day Razorpay
 * really takes the next payment. A paid year of Plus is never thrown away by going up to Pro monthly.
 */

let api: Api
let rzp: FakeRazorpay

const monthly = (who: Client, body: Record<string, unknown> = {}) =>
  who.post('/v1/billing/checkout', { item: 'plus', period: 'monthly', ...body })
const billing = async (who: Client) => json(await who.get('/v1/billing'))
/** Razorpay's word arriving at a later time. Only the webhook runs on the pretend clock. */
async function hookAt(when: Date, body: unknown) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(when)
  try {
    return await webhook(api, body)
  } finally {
    vi.useRealTimers()
  }
}
const daily = (now: Date) =>
  runBillingDaily(api.env, { sendEmail: async () => undefined, fetch: rzp.fetch }, now)

/** A couple on monthly Plus, paid for this month, who then stops auto-renew. */
async function stoppedMonthly(email: string, name: string) {
  const who = await api.signIn(email)
  await makePage(who, name)
  const ws = await workspaceOf(api, email)
  const start = await json(await monthly(who))
  const paid = rzp.pay(null, 39900)
  await who.post('/v1/billing/confirm', {
    paymentId: start.paymentId,
    razorpayPaymentId: paid,
    razorpaySubscriptionId: start.subscriptionId,
    razorpaySignature: subscriptionSignature(paid, start.subscriptionId),
  })
  expect((await who.post('/v1/billing/cancel', {})).status).toBe(200)
  const sub = await subscriptionRow(api, ws.id)
  expect(sub).toMatchObject({ plan: 'plus', cancelAtEnd: 1 })
  return { who, ws, oldSub: start.subscriptionId as string, end: sub!.currentPeriodEnd }
}

/** The checkout window's answer for a subscription that starts later: Razorpay's small card check. */
const confirmCheck = (who: Client, start: { paymentId: string; subscriptionId: string }, check: string) =>
  who.post('/v1/billing/confirm', {
    paymentId: start.paymentId,
    razorpayPaymentId: check,
    razorpaySubscriptionId: start.subscriptionId,
    razorpaySignature: subscriptionSignature(check, start.subscriptionId),
  })

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
  await openPayments(api)
})
afterEach(() => vi.useRealTimers())
afterAll(() => api.dispose())

describe('picking monthly again after stopping auto-renew', () => {
  let who: Client
  let ws: { id: string }
  let oldSub: string
  let end: string
  let start: { paymentId: string; subscriptionId: string; startsOn?: string; description: string }

  beforeAll(async () => {
    ;({ who, ws, oldSub, end } = await stoppedMonthly('anu@example.com', 'Anu'))
  })

  it('the new auto-renew starts when the paid month ends: nothing is taken for that month again', async () => {
    const res = await monthly(who)
    expect(res.status).toBe(200)
    start = await json(res)
    expect(start.startsOn).toBe(end)
    expect(start.description).toContain('from')
    const made = rzp.state.subscriptions.find((s) => s.id === start.subscriptionId) as unknown as {
      start_at?: number
    }
    expect(made.start_at).toBe(Math.floor(Date.parse(end) / 1000))
  })

  it('the window’s answer (a small check of the card) turns auto-renew back on, with the same end', async () => {
    const check = rzp.pay(null, 500)
    const res = await confirmCheck(who, start, check)
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ plan: 'plus', renewsOn: end })
    expect(await subscriptionRow(api, ws.id)).toMatchObject({
      plan: 'plus',
      period: 'monthly',
      status: 'active',
      cancelAtEnd: 0,
      currentPeriodEnd: end,
      razorpaySubscriptionId: start.subscriptionId,
    })
    const view = await billing(who)
    expect(view.renewsOn).toBe(end)
    expect(view.endsOn).toBeUndefined()
    // No new receipt today, and nothing for our team to look at: the month's charge will pay this payment.
    const row = (await paymentRows(api)).find((p) => p.id === start.paymentId)
    expect(row).toMatchObject({ status: 'created', razorpayPaymentId: null })
    // The same answer again changes nothing.
    expect(await json(await confirmCheck(who, start, check))).toEqual({ plan: 'plus', renewsOn: end })
  })

  it('the old subscription ending at its month’s end changes nothing', async () => {
    for (const type of ['subscription.cancelled', 'subscription.completed'])
      expect((await webhook(api, subscriptionEvent(type, oldSub))).status).toBe(200)
    expect((await subscriptionRow(api, ws.id))?.cancelAtEnd).toBe(0)
  })

  it('the daily job does not give up that payment, or end the plan, before the new auto-renew starts', async () => {
    await daily(new Date(Date.parse(end) - DAY))
    const row = (await paymentRows(api)).find((p) => p.id === start.paymentId)
    expect(row?.status).toBe('created')
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
  })

  it('on the day, Razorpay’s first charge pays that payment and moves the end a month on', async () => {
    const charge = rzp.pay(null, 39900)
    const cancels = rzp.state.cancels.length
    const at = new Date(Date.parse(end) + 60_000)
    for (const type of ['subscription.activated', 'subscription.charged'])
      expect(
        (
          await hookAt(
            at,
            subscriptionEvent(
              type,
              start.subscriptionId,
              { id: charge, amount: 39900 },
              { payment: start.paymentId },
            ),
          )
        ).status,
      ).toBe(200)
    const row = (await paymentRows(api)).find((p) => p.id === start.paymentId)
    expect(row).toMatchObject({ status: 'paid', razorpayPaymentId: charge })
    const sub = await subscriptionRow(api, ws.id)
    expect(sub).toMatchObject({ plan: 'plus', status: 'active', cancelAtEnd: 0 })
    expect(Date.parse(sub!.currentPeriodEnd)).toBe(addMonths(at, 1).getTime())
    // Nothing else is stopped: the subscription that charged is the one we follow.
    expect(rzp.state.cancels).toHaveLength(cancels)
  })
})

describe('stopping a picked-again auto-renew before it starts', () => {
  it('Razorpay stops it at once (it has no month yet), and the plan still runs to its paid end', async () => {
    const { who, ws, end } = await stoppedMonthly('meera@example.com', 'Meera')
    const start = await json(await monthly(who))
    await confirmCheck(who, start, rzp.pay(null, 500))
    expect((await subscriptionRow(api, ws.id))?.cancelAtEnd).toBe(0)
    const res = await who.post('/v1/billing/cancel', {})
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ endsOn: end })
    expect(rzp.state.cancels.at(-1)).toEqual({ id: start.subscriptionId, atCycleEnd: false })
    expect(await subscriptionRow(api, ws.id)).toMatchObject({ cancelAtEnd: 1, currentPeriodEnd: end })
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
  })
})

describe('when the window’s answer never reaches us', () => {
  it('Razorpay’s "authenticated" turns auto-renew back on all the same', async () => {
    const { who, ws, end } = await stoppedMonthly('devi@example.com', 'Devi')
    const start = await json(await monthly(who))
    const res = await webhook(api, subscriptionEvent('subscription.authenticated', start.subscriptionId))
    expect(res.status).toBe(200)
    expect(await subscriptionRow(api, ws.id)).toMatchObject({
      cancelAtEnd: 0,
      currentPeriodEnd: end,
      razorpaySubscriptionId: start.subscriptionId,
    })
  })

  it('without it, the first charge on the day still carries the plan on', async () => {
    const { who, ws, end } = await stoppedMonthly('kavya@example.com', 'Kavya')
    const start = await json(await monthly(who))
    await daily(new Date(Date.parse(end) - DAY))
    const charge = rzp.pay(null, 39900)
    const at = new Date(Date.parse(end) + 60_000)
    await hookAt(
      at,
      subscriptionEvent(
        'subscription.charged',
        start.subscriptionId,
        { id: charge, amount: 39900 },
        {
          payment: start.paymentId,
        },
      ),
    )
    expect(await subscriptionRow(api, ws.id)).toMatchObject({
      plan: 'plus',
      cancelAtEnd: 0,
      razorpaySubscriptionId: start.subscriptionId,
    })
    expect(Date.parse((await subscriptionRow(api, ws.id))!.currentPeriodEnd)).toBe(addMonths(at, 1).getTime())
  })
})

describe('going up to Pro from a paid year of Plus', () => {
  let who: Client
  let ws: { id: string }

  beforeAll(async () => {
    who = await api.signIn('riya@example.com')
    await makePage(who, 'Riya')
    ws = await workspaceOf(api, 'riya@example.com')
    const year = await json(await who.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' }))
    const paid = rzp.pay(year.orderId, 400000)
    await who.post('/v1/billing/confirm', {
      paymentId: year.paymentId,
      razorpayPaymentId: paid,
      razorpaySignature: orderSignature(year.orderId, paid),
    })
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
  })

  it('monthly is refused while the year has more than 30 days: yearly takes the unused days off', async () => {
    const res = await monthly(who, { item: 'pro' })
    expect(res.status).toBe(409)
    const body = await json(res)
    expect(body.error.code).toBe('pay_yearly')
    expect(body.error.message).toMatch(/yearly/i)
    // Yearly is open, with the unused days of Plus off.
    const quote = await json(await who.post('/v1/billing/quote', { item: 'pro', period: 'yearly' }))
    expect(quote.creditPaise).toBeGreaterThan(0)
  })

  it('in the year’s last 30 days monthly Pro is open', async () => {
    const soon = new Date(Date.now() + 20 * DAY).toISOString()
    await api.d1
      .prepare('UPDATE billing_subscriptions SET current_period_end = ? WHERE workspace_id = ?')
      .bind(soon, ws.id)
      .run()
    const res = await monthly(who, { item: 'pro' })
    expect(res.status).toBe(200)
    // Pro starts today: no later start.
    const made = rzp.state.subscriptions.at(-1) as unknown as { start_at?: number }
    expect(made.start_at).toBeUndefined()
  })
})
