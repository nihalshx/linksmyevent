import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.fn()
const openCheckout = vi.fn(async () => ({ razorpayPaymentId: 'pay_1', razorpaySignature: 'sig' }))
vi.mock('../src/lib/api', () => ({ api: (...args: unknown[]) => api(...args) }))
vi.mock('../src/lib/checkout', () => ({ openCheckout: () => openCheckout() }))
const { pay } = await import('../src/lib/pay')

/** What the Plan screen is told after Razorpay's window closes with a payment. */
describe('after the payment window', () => {
  const start = {
    paymentId: 'bpy_1',
    keyId: 'k',
    amountPaise: 39900,
    name: 'L',
    description: 'd',
    prefill: {},
  }

  beforeEach(() => {
    api.mockReset()
    openCheckout.mockClear()
  })

  it('nothing to pay: the server has started the plan, and no payment window opens', async () => {
    api.mockResolvedValueOnce({ paymentId: 'bpy_1', amountPaise: 0, plan: 'pro' })
    expect(await pay({ item: 'pro' })).toEqual({ result: 'paid', plan: 'pro' })
    expect(openCheckout).not.toHaveBeenCalled()
    expect(api).toHaveBeenCalledTimes(1)
  })

  it('our server confirmed it: paid, with the plan', async () => {
    api.mockResolvedValueOnce({ ...start, orderId: 'order_1' }).mockResolvedValueOnce({ plan: 'plus' })
    expect(await pay({ item: 'plus' })).toEqual({ result: 'paid', plan: 'plus' })
  })

  it('a monthly plan picked again: auto-renew is on again, with the day of the next payment', async () => {
    api
      .mockResolvedValueOnce({ ...start, subscriptionId: 'sub_1', startsOn: '2027-01-05T08:00:00.000Z' })
      .mockResolvedValueOnce({ plan: 'plus', renewsOn: '2027-01-05T08:00:00.000Z' })
    expect(await pay({ item: 'plus', period: 'monthly' })).toEqual({
      result: 'paid',
      plan: 'plus',
      renewsOn: '2027-01-05T08:00:00.000Z',
    })
  })

  it('a bank mandate: the server waits for the month’s charge, so the screen waits and looks again', async () => {
    api.mockResolvedValueOnce({ ...start, subscriptionId: 'sub_1' }).mockResolvedValueOnce({ waiting: true })
    expect(await pay({ item: 'plus', period: 'monthly' })).toEqual({ result: 'slow' })
  })

  it('the server did not answer: the screen waits and looks again', async () => {
    api.mockResolvedValueOnce({ ...start, orderId: 'order_1' }).mockRejectedValueOnce(new Error('offline'))
    expect(await pay({ item: 'plus' })).toEqual({ result: 'slow' })
  })
})
