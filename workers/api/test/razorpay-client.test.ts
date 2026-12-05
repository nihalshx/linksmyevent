import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain script, shared with scripts/preflight.mjs
import { razorpayKeyProblems, razorpayPlanNotes } from '../../../scripts/razorpay-keys.mjs'
import {
  RazorpayError,
  razorpayFor,
  validOrderSignature,
  validSubscriptionSignature,
  validWebhook,
} from '../src/billing/razorpay'
import type { Env } from '../src/env'

/** The Razorpay client and signature checks (plan 2026-12-03-payments, Task 2). Razorpay is never called. */

const keys = { RAZORPAY_KEY_ID: 'rzp_test_abc123', RAZORPAY_KEY_SECRET: 'shh-secret' }
const env = (extra: Partial<Env> = {}) => ({ ENVIRONMENT: 'dev', ...keys, ...extra }) as Env
const hmac = (text: string, secret: string) => createHmac('sha256', secret).update(text).digest('hex')

function fake(status = 200, body: unknown = { id: 'order_1' }) {
  const calls: { url: string; method: string; headers: Headers; body: any }[] = []
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    })
    return new Response(JSON.stringify(body), { status })
  }) as typeof fetch
  return { calls, fetchImpl }
}

describe('the Razorpay client', () => {
  it('is not there without keys', () => {
    expect(razorpayFor({ ENVIRONMENT: 'dev' } as Env, fetch)).toBeNull()
    expect(razorpayFor({ ENVIRONMENT: 'dev', RAZORPAY_KEY_ID: 'rzp_test_x' } as Env, fetch)).toBeNull()
  })

  it('a stand-in address is used on a developer’s machine only, never on staging or production', async () => {
    const standIn = 'http://localhost:8799/v1'
    const dev = fake()
    await razorpayFor(env({ RAZORPAY_API_URL: standIn }), dev.fetchImpl)!.createOrder({
      amountPaise: 100,
      receipt: 'bpy_1',
      notes: { payment: 'bpy_1' },
    })
    expect(dev.calls[0]!.url).toBe('http://localhost:8799/v1/orders')
    const staging = fake()
    await razorpayFor(
      env({ ENVIRONMENT: 'staging', RAZORPAY_API_URL: standIn }),
      staging.fetchImpl,
    )!.createOrder({ amountPaise: 100, receipt: 'bpy_1', notes: { payment: 'bpy_1' } })
    expect(staging.calls[0]!.url).toBe('https://api.razorpay.com/v1/orders')
    const production = fake()
    await razorpayFor(
      env({ ENVIRONMENT: 'production', RAZORPAY_KEY_ID: 'rzp_live_abc', RAZORPAY_API_URL: standIn }),
      production.fetchImpl,
    )!.createOrder({ amountPaise: 100, receipt: 'bpy_1', notes: { payment: 'bpy_1' } })
    expect(production.calls[0]!.url).toBe('https://api.razorpay.com/v1/orders')
  })

  it('refuses test keys in production and live keys anywhere else', () => {
    expect(razorpayFor(env({ ENVIRONMENT: 'production' }), fetch)).toBeNull()
    expect(razorpayFor(env({ ENVIRONMENT: 'staging', RAZORPAY_KEY_ID: 'rzp_live_abc' }), fetch)).toBeNull()
    expect(razorpayFor(env({ ENVIRONMENT: 'dev', RAZORPAY_KEY_ID: 'rzp_live_abc' }), fetch)).toBeNull()
    expect(razorpayFor(env({ ENVIRONMENT: 'production', RAZORPAY_KEY_ID: 'rzp_live_abc' }), fetch)).not.toBe(
      null,
    )
    expect(razorpayFor(env({ ENVIRONMENT: 'staging' }), fetch)).not.toBeNull()
  })

  it('makes an order in paise, in rupees, with basic auth', async () => {
    const { calls, fetchImpl } = fake()
    const order = await razorpayFor(env(), fetchImpl)!.createOrder({
      amountPaise: 400000,
      receipt: 'bpy_1',
      notes: { payment: 'bpy_1' },
    })
    expect(order).toEqual({ id: 'order_1' })
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('https://api.razorpay.com/v1/orders')
    expect(calls[0]!.method).toBe('POST')
    expect(calls[0]!.body).toEqual({
      amount: 400000,
      currency: 'INR',
      receipt: 'bpy_1',
      notes: { payment: 'bpy_1' },
    })
    expect(calls[0]!.headers.get('authorization')).toBe(
      `Basic ${Buffer.from('rzp_test_abc123:shh-secret').toString('base64')}`,
    )
    expect(calls[0]!.headers.get('content-type')).toBe('application/json')
  })

  it('makes a monthly subscription and cancels it at the end of the month', async () => {
    const { calls, fetchImpl } = fake(200, { id: 'sub_1' })
    const rzp = razorpayFor(env(), fetchImpl)!
    expect(
      await rzp.createSubscription({ planId: 'plan_x', totalCount: 60, notes: { payment: 'bpy_2' } }),
    ).toEqual({ id: 'sub_1' })
    expect(calls[0]!.url).toBe('https://api.razorpay.com/v1/subscriptions')
    expect(calls[0]!.body).toEqual({
      plan_id: 'plan_x',
      total_count: 60,
      customer_notify: true,
      notes: { payment: 'bpy_2' },
    })
    await rzp.cancelSubscription('sub_1', true)
    expect(calls[1]!.url).toBe('https://api.razorpay.com/v1/subscriptions/sub_1/cancel')
    expect(calls[1]!.body).toEqual({ cancel_at_cycle_end: true })
  })

  it('reads a payment, an order’s payments, and refunds in full', async () => {
    const payment = { id: 'pay_1', status: 'captured', amount: 400000, order_id: 'order_1', vpa: 'a@upi' }
    const one = fake(200, payment)
    expect(await razorpayFor(env(), one.fetchImpl)!.fetchPayment('pay_1')).toEqual({
      id: 'pay_1',
      status: 'captured',
      amount: 400000,
      order_id: 'order_1',
    })
    expect(one.calls[0]!.url).toBe('https://api.razorpay.com/v1/payments/pay_1')

    const many = fake(200, { entity: 'collection', count: 1, items: [payment] })
    expect(await razorpayFor(env(), many.fetchImpl)!.orderPayments('order_1')).toEqual([
      { id: 'pay_1', status: 'captured', amount: 400000 },
    ])
    expect(many.calls[0]!.url).toBe('https://api.razorpay.com/v1/orders/order_1/payments')

    const refund = fake(200, { id: 'rfnd_1' })
    expect(await razorpayFor(env(), refund.fetchImpl)!.refund('pay_1', 400000)).toEqual({ id: 'rfnd_1' })
    expect(refund.calls[0]!.url).toBe('https://api.razorpay.com/v1/payments/pay_1/refund')
    expect(refund.calls[0]!.body).toEqual({ amount: 400000 })
  })

  it('an error from Razorpay never carries what Razorpay said', async () => {
    const { fetchImpl } = fake(500, { error: { description: 'card 4111 1111 declined for a@upi' } })
    const error = await razorpayFor(env(), fetchImpl)!
      .createOrder({ amountPaise: 100, receipt: 'r', notes: { payment: 'p' } })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(RazorpayError)
    expect((error as RazorpayError).status).toBe(500)
    expect((error as RazorpayError).message).not.toMatch(/4111|upi|declined/)
  })

  it('a Razorpay that cannot be reached is a RazorpayError too', async () => {
    const down = (async () => {
      throw new TypeError('fetch failed: connect to 10.0.0.1')
    }) as unknown as typeof fetch
    const error = await razorpayFor(env(), down)!
      .fetchPayment('pay_1')
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(RazorpayError)
    expect((error as RazorpayError).status).toBe(0)
    expect((error as RazorpayError).message).not.toMatch(/10\.0\.0\.1/)
  })
})

describe('signatures', () => {
  it('the checkout’s answer for an order: order id, then payment id', async () => {
    const good = hmac('order_1|pay_1', 'shh-secret')
    expect(await validOrderSignature('order_1', 'pay_1', good, 'shh-secret')).toBe(true)
    expect(await validOrderSignature('order_2', 'pay_1', good, 'shh-secret')).toBe(false)
    expect(await validOrderSignature('order_1', 'pay_1', good, 'other-secret')).toBe(false)
    expect(await validOrderSignature('order_1', 'pay_1', '', 'shh-secret')).toBe(false)
    expect(await validOrderSignature('order_1', 'pay_1', good.toUpperCase() + 'zz', 'shh-secret')).toBe(false)
  })

  it('the checkout’s answer for a subscription: payment id, then subscription id', async () => {
    const good = hmac('pay_1|sub_1', 'shh-secret')
    expect(await validSubscriptionSignature('pay_1', 'sub_1', good, 'shh-secret')).toBe(true)
    expect(await validSubscriptionSignature('pay_1', 'sub_1', hmac('sub_1|pay_1', 'shh-secret'), 's')).toBe(
      false,
    )
  })

  it('a webhook: the raw body with the webhook secret', async () => {
    const body = '{"event":"payment.captured","payload":{"x":"ഒന്ന്"}}'
    const good = hmac(body, 'whsec')
    expect(await validWebhook(body, good, 'whsec')).toBe(true)
    expect(await validWebhook(body + ' ', good, 'whsec')).toBe(false)
    expect(await validWebhook(body, good.slice(0, -1) + (good.endsWith('0') ? '1' : '0'), 'whsec')).toBe(
      false,
    )
    expect(await validWebhook(body, '', 'whsec')).toBe(false)
    expect(await validWebhook(body, undefined, 'whsec')).toBe(false)
    expect(await validWebhook(body, good, '')).toBe(false)
  })
})

describe('before deploying', () => {
  it('production refuses test keys and staging refuses live keys', () => {
    expect(razorpayKeyProblems('production', 'rzp_test_abc')).toHaveLength(1)
    expect(razorpayKeyProblems('staging', 'rzp_live_abc')).toHaveLength(1)
    expect(razorpayKeyProblems('production', 'rzp_live_abc')).toEqual([])
    expect(razorpayKeyProblems('staging', 'rzp_test_abc')).toEqual([])
    // No key yet: payments are simply not open.
    expect(razorpayKeyProblems('production', undefined)).toEqual([])
    expect(razorpayKeyProblems('production', 'something-else')).toHaveLength(1)
  })

  it('monthly plans: missing ids only warn; production never reuses the staging (test) plans', () => {
    const staging = {
      RAZORPAY_PLAN_PLUS_MONTHLY: 'plan_test_plus',
      RAZORPAY_PLAN_PRO_MONTHLY: 'plan_test_pro',
    }
    const none = razorpayPlanNotes(
      'production',
      { RAZORPAY_PLAN_PLUS_MONTHLY: '', RAZORPAY_PLAN_PRO_MONTHLY: '' },
      staging,
    )
    expect(none.problems).toEqual([])
    expect(none.warnings).toEqual([expect.stringContaining('monthly')])
    const copied = razorpayPlanNotes('production', staging, staging)
    expect(copied.problems).toHaveLength(2)
    const live = { RAZORPAY_PLAN_PLUS_MONTHLY: 'plan_live_plus', RAZORPAY_PLAN_PRO_MONTHLY: 'plan_live_pro' }
    expect(razorpayPlanNotes('production', live, staging)).toEqual({ problems: [], warnings: [] })
    // One id without the other: monthly stays off, so say which is missing.
    const half = razorpayPlanNotes('production', { ...live, RAZORPAY_PLAN_PRO_MONTHLY: '' }, staging)
    expect(half.warnings).toEqual([expect.stringContaining('RAZORPAY_PLAN_PRO_MONTHLY')])
    expect(razorpayPlanNotes('staging', staging, staging)).toEqual({ problems: [], warnings: [] })
  })
})
