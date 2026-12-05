import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  fakeRazorpay,
  json,
  KEY_ID,
  KEY_SECRET,
  makePage,
  openPayments,
  orderSignature,
  WEBHOOK_SECRET,
  webhook,
  workspaceOf,
  workspaceRow,
  type Api,
  type Client,
  type FakeRazorpay,
} from './billing-helpers'
import { testApi } from './helpers'

/**
 * Keys pasted into the Cloudflare dashboard can carry a space or a line break at the end. Razorpay's own login
 * ignores it, so orders still work, but the signature checks would fail on every payment (found on staging,
 * 5 Dec 2026). The keys are read without it.
 */

let api: Api
let rzp: FakeRazorpay
let owner: Client
let ws: { id: string; userId: string }

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
  owner = await api.signIn('anu@example.com')
  await makePage(owner, 'Anu')
  ws = await workspaceOf(api, 'anu@example.com')
  await openPayments(api)
  Object.assign(api.env, {
    RAZORPAY_KEY_ID: ` ${KEY_ID}\n`,
    RAZORPAY_KEY_SECRET: `${KEY_SECRET}\n`,
    RAZORPAY_WEBHOOK_SECRET: `${WEBHOOK_SECRET} \r\n`,
  })
})
afterAll(() => api.dispose())

describe('keys saved with a space or a line break around them', () => {
  it('the checkout window gets the key without it', async () => {
    const res = await owner.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' })
    expect(res.status).toBe(200)
    expect((await json(res)).keyId).toBe(KEY_ID)
  })

  it('a good signature still starts the plan', async () => {
    const { paymentId, orderId } = await json(
      await owner.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' }),
    )
    const razorpayPaymentId = rzp.pay(orderId, 400000)
    const res = await owner.post('/v1/billing/confirm', {
      paymentId,
      razorpayPaymentId,
      razorpaySignature: orderSignature(orderId, razorpayPaymentId),
    })
    expect(res.status).toBe(200)
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
  })

  it('a webhook signed with the password is still taken', async () => {
    const res = await webhook(api, { event: 'payment.failed', payload: {} }, { eventId: 'evt_keys_1' })
    expect(res.status).toBe(200)
  })
})
