import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  fakeRazorpay,
  json,
  makePage,
  openPayments,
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
 * A monthly plan paid by bank mandate (EMandate), as seen on staging on 5 Dec 2026: the payment the checkout
 * window hands back is the mandate's own small sign-up payment, not the month's ₹399. The month's charge
 * reaches us seconds later as `subscription.charged`. The sign-up payment must not be taken for a wrong amount.
 */

let api: Api
let rzp: FakeRazorpay
let owner: Client
let ws: { id: string; userId: string }

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
  await openPayments(api)
  owner = await api.signIn('meera@example.com')
  await makePage(owner, 'Meera')
  ws = await workspaceOf(api, 'meera@example.com')
})
afterAll(() => api.dispose())

describe('a monthly plan paid by bank mandate', () => {
  let paymentId: string
  let subscriptionId: string
  let signUp: string

  beforeAll(async () => {
    const body = await json(await owner.post('/v1/billing/checkout', { item: 'plus', period: 'monthly' }))
    paymentId = body.paymentId
    subscriptionId = body.subscriptionId
    signUp = rzp.pay(null, 100)
  })

  const confirm = () =>
    owner.post('/v1/billing/confirm', {
      paymentId,
      razorpayPaymentId: signUp,
      razorpaySubscriptionId: subscriptionId,
      razorpaySignature: subscriptionSignature(signUp, subscriptionId),
    })

  it('the window’s answer is the mandate sign-up: we wait for the month’s charge, and nothing needs a look', async () => {
    const res = await confirm()
    expect(res.status).toBe(202)
    expect(await json(res)).toEqual({ waiting: true })
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    // Admin's "Needs a look" is a waiting payment that carries a Razorpay payment: this one carries none.
    const row = (await paymentRows(api)).find((p) => p.id === paymentId)
    expect(row).toMatchObject({ status: 'created', razorpayPaymentId: null })
  })

  it('the month’s charge then pays that same payment: one receipt, one month', async () => {
    const charge = rzp.pay(null, 39900)
    for (const type of ['subscription.activated', 'subscription.charged']) {
      const res = await webhook(
        api,
        subscriptionEvent(type, subscriptionId, { id: charge, amount: 39900 }, { payment: paymentId }),
      )
      expect(res.status).toBe(200)
    }
    const paid = (await paymentRows(api)).filter((p) => p.status === 'paid')
    expect(paid).toHaveLength(1)
    expect(paid[0]).toMatchObject({ id: paymentId, razorpayPaymentId: charge })
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
    const sub = await subscriptionRow(api, ws.id)
    expect(sub).toMatchObject({ plan: 'plus', period: 'monthly', status: 'active' })
    const month = Date.parse(sub!.currentPeriodEnd) - Date.now()
    expect(month).toBeGreaterThan(27 * 86_400_000)
    expect(month).toBeLessThan(32 * 86_400_000)
  })

  it('the window’s answer arriving after the charge is simply "paid"', async () => {
    const res = await confirm()
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ plan: 'plus' })
    expect((await paymentRows(api)).filter((p) => p.status === 'paid')).toHaveLength(1)
  })
})
