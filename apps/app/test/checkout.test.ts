import { describe, expect, it } from 'vitest'
import { razorpayOptions } from '../src/lib/checkout'

/** What Razorpay's payment window is opened with (seen on staging, 5 Dec 2026: it showed a plain "L"). */
describe('the payment window', () => {
  const base = {
    keyId: 'rzp_test_key123',
    amountPaise: 400000,
    name: 'Linksmyevent',
    description: 'Linksmyevent Plus, one year',
    prefill: { email: 'anu@example.com' },
  }

  it('shows our logo from this website, in our colour', () => {
    const options = razorpayOptions({ ...base, orderId: 'order_1' }, 'https://linksmyevent.com')
    expect(options.image).toBe('https://linksmyevent.com/logo-512.png')
    expect(options.theme).toEqual({ color: '#C2410C' })
    expect(options).toMatchObject({ key: 'rzp_test_key123', name: 'Linksmyevent', prefill: base.prefill })
  })

  it('a year or Built for you pays an order; a month starts a subscription', () => {
    expect(razorpayOptions({ ...base, orderId: 'order_1' }, 'https://x.test')).toMatchObject({
      order_id: 'order_1',
      amount: 400000,
      currency: 'INR',
    })
    const monthly = razorpayOptions({ ...base, subscriptionId: 'sub_1' }, 'https://x.test')
    expect(monthly.subscription_id).toBe('sub_1')
    expect(monthly).not.toHaveProperty('order_id')
  })
})
