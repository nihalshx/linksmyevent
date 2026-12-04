import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  capturedEvent,
  captureLogs,
  fakeRazorpay,
  hmac,
  json,
  makePage,
  openPayments,
  orderSignature,
  paymentRows,
  subscriptionRow,
  webhook,
  WEBHOOK_SECRET,
  workspaceOf,
  workspaceRow,
  type Api,
  type Client,
  type FakeRazorpay,
} from './billing-helpers'
import { testApi } from './helpers'

/** Razorpay's webhook (plan 2026-12-03-payments, Task 4): trusted only when signed, safe to get twice. */

let api: Api
let rzp: FakeRazorpay
let owner: Client
let ws: { id: string; userId: string }
let paymentId: string
let orderId: string
let razorpayPaymentId: string

const events = async () =>
  (await api.d1.prepare('SELECT id, type, done FROM webhook_events ORDER BY rowid').all()).results

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
  await openPayments(api)
  owner = await api.signIn('anu@example.com')
  await makePage(owner, 'Anu')
  ws = await workspaceOf(api, 'anu@example.com')
  const body = await json(await owner.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' }))
  paymentId = body.paymentId
  orderId = body.orderId
  razorpayPaymentId = rzp.pay(orderId, 400000)
})
afterAll(() => api.dispose())

describe('a webhook we cannot trust', () => {
  it('a wrong signature is refused: nothing changes, nothing is remembered, nothing personal is logged', async () => {
    const body = capturedEvent(razorpayPaymentId, orderId, 400000)
    for (const signature of [hmac(JSON.stringify(body), 'not-the-secret'), 'abc', '']) {
      const { result: res, logs } = await captureLogs(() =>
        webhook(api, body, { eventId: 'evt_bad', signature }),
      )
      expect(res.status).toBe(400)
      expect((await json(res)).error.code).toBe('bad_signature')
      expect(logs).not.toMatch(/payer@example\.com|someone@upi|order_T|pay_T/)
      if (signature) expect(logs).not.toContain(signature)
    }
    expect(await events()).toEqual([])
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    expect((await paymentRows(api))[0]?.status).toBe('created')
  })

  it('a body changed after signing is refused', async () => {
    const raw = JSON.stringify(capturedEvent(razorpayPaymentId, orderId, 400000))
    const res = await webhook(api, null, {
      raw: raw.replace('400000', '100'),
      signature: hmac(raw, WEBHOOK_SECRET),
    })
    expect(res.status).toBe(400)
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
  })

  it('without the webhook secret set, nothing is trusted', async () => {
    const secret = api.env.RAZORPAY_WEBHOOK_SECRET
    delete api.env.RAZORPAY_WEBHOOK_SECRET
    const body = capturedEvent(razorpayPaymentId, orderId, 400000)
    const res = await webhook(api, body, { signature: hmac(JSON.stringify(body), '') })
    expect(res.status).toBe(400)
    api.env.RAZORPAY_WEBHOOK_SECRET = secret
  })

  it('needs no session and no origin, but is still only a POST', async () => {
    const res = await api.app.request('http://localhost:8787/v1/webhooks/razorpay', {}, api.env)
    expect([401, 404]).toContain(res.status)
  })
})

describe('signed webhooks that are not ours to act on', () => {
  it('an order we never made (another shop’s) is answered and ignored', async () => {
    const res = await webhook(api, capturedEvent('pay_other', 'order_another_shop', 400000), {
      eventId: 'evt_other',
    })
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ ok: true })
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    expect(await paymentRows(api)).toHaveLength(1)
  })

  it('a signed body that is not JSON, or has no payment in it, is answered and ignored', async () => {
    for (const raw of [
      'not json at all',
      '{"event":"payment.captured"}',
      '{"event":"payment.captured","payload":{"payment":{"entity":null}}}',
      '[]',
      '"x"',
    ])
      expect((await webhook(api, null, { raw })).status, raw).toBe(200)
    expect(
      (await webhook(api, { event: 'invoice.paid', payload: {} }, { eventId: 'evt_unknown' })).status,
    ).toBe(200)
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
  })

  it('an amount that is not ours applies nothing', async () => {
    const { result: res, logs } = await captureLogs(() =>
      webhook(api, capturedEvent(razorpayPaymentId, orderId, 100), { eventId: 'evt_cheap' }),
    )
    expect(res.status).toBe(200)
    expect(logs).toContain(paymentId)
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    expect((await paymentRows(api))[0]?.status).toBe('created')
  })
})

describe('the couple paid and closed the window: the webhook alone starts the plan', () => {
  it('payment.captured for our order starts Plus', async () => {
    const { result: res, logs } = await captureLogs(() =>
      webhook(api, capturedEvent(razorpayPaymentId, orderId, 400000), { eventId: 'evt_paid_1' }),
    )
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ ok: true })
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
    expect(await subscriptionRow(api, ws.id)).toMatchObject({
      plan: 'plus',
      period: 'yearly',
      status: 'active',
    })
    expect((await paymentRows(api))[0]).toMatchObject({ status: 'paid', razorpayPaymentId })
    expect(logs).not.toMatch(/anu@example\.com|payer@example\.com|someone@upi/)
    expect(await events()).toContainEqual({ id: 'evt_paid_1', type: 'payment.captured', done: 1 })
    // Nothing of what Razorpay sent is kept: only its ids.
    const dump = JSON.stringify([
      (await api.d1.prepare('SELECT * FROM billing_payments').all()).results,
      (await api.d1.prepare('SELECT * FROM webhook_events').all()).results,
    ])
    expect(dump).not.toMatch(/someone@upi|payer@example\.com/)
  })

  it('the screen shows the plan the next time it opens', async () => {
    const billing = await json(await owner.get('/v1/billing'))
    expect(billing).toMatchObject({ plan: 'plus', period: 'yearly', status: 'active' })
    expect(billing.invoices).toHaveLength(1)
  })

  it('the same event again, order.paid for the same payment, and a late confirm: one period, one receipt', async () => {
    const end = (await subscriptionRow(api, ws.id))?.currentPeriodEnd
    const mails = api.outbox.length
    const again = await webhook(api, capturedEvent(razorpayPaymentId, orderId, 400000), {
      eventId: 'evt_paid_1',
    })
    expect(again.status).toBe(200)
    const orderPaid = await webhook(
      api,
      { ...capturedEvent(razorpayPaymentId, orderId, 400000), event: 'order.paid' },
      { eventId: 'evt_paid_2' },
    )
    expect(orderPaid.status).toBe(200)
    const confirm = await owner.post('/v1/billing/confirm', {
      paymentId,
      razorpayPaymentId,
      razorpaySignature: orderSignature(orderId, razorpayPaymentId),
    })
    expect(confirm.status).toBe(200)
    expect(await json(confirm)).toEqual({ plan: 'plus' })
    expect((await subscriptionRow(api, ws.id))?.currentPeriodEnd).toBe(end)
    const rows = await paymentRows(api)
    expect(rows).toHaveLength(1)
    expect(rows[0]!.invoiceNumber).toMatch(/\/000001$/)
    expect(api.outbox).toHaveLength(mails)
    const counter = await api.d1.prepare('SELECT next FROM invoice_counters').first<{ next: number }>()
    expect(counter?.next).toBe(1)
  })
})

describe('the webhook and the checkout’s answer at the same moment', () => {
  it('one period, one receipt number', async () => {
    const other = await api.signIn('meera@example.com')
    await makePage(other, 'Meera')
    const w = await workspaceOf(api, 'meera@example.com')
    const body = await json(await other.post('/v1/billing/checkout', { item: 'pro', period: 'yearly' }))
    const paid = rzp.pay(body.orderId, 500000)
    const mails = api.outbox.length
    const [hook, confirm] = await Promise.all([
      webhook(api, capturedEvent(paid, body.orderId, 500000), { eventId: 'evt_race' }),
      other.post('/v1/billing/confirm', {
        paymentId: body.paymentId,
        razorpayPaymentId: paid,
        razorpaySignature: orderSignature(body.orderId, paid),
      }),
    ])
    expect(hook.status).toBe(200)
    expect(confirm.status).toBe(200)
    expect(await json(confirm)).toEqual({ plan: 'pro' })
    expect((await workspaceRow(api, w.id)).planId).toBe('pro')
    const rows = (await paymentRows(api)).filter((p) => p.workspaceId === w.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'paid', razorpayPaymentId: paid })
    expect(rows[0]!.invoiceNumber).toBeTruthy()
    expect(api.outbox.length - mails).toBe(1)
    const end = new Date((await subscriptionRow(api, w.id))!.currentPeriodEnd).getTime()
    expect(Math.abs(end - Date.now() - 365 * 24 * 60 * 60 * 1000)).toBeLessThan(2 * 24 * 60 * 60 * 1000)
  })
})
