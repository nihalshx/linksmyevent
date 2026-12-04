import { schema } from '@linksmyevent/db'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { addMonths } from '../src/billing/apply'
import {
  captureLogs,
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

/** Monthly plans with auto-renew (plan 2026-12-03-payments, Task 6). Razorpay is a fake. */

let api: Api
let rzp: FakeRazorpay
let owner: Client
let helper: Client
let ws: { id: string; userId: string }

const monthly = (who: Client, body: Record<string, unknown> = {}) =>
  who.post('/v1/billing/checkout', { item: 'plus', period: 'monthly', ...body })
const billing = async (who: Client = owner) => json(await who.get('/v1/billing'))
const receipts = async () => (await paymentRows(api)).filter((p) => p.status === 'paid')
/**
 * Razorpay's word arriving at a later time ("a month later"). Only the webhook runs on the pretend clock:
 * it has no session, and a signed-in call a month on would find its session ended.
 */
async function hookAt(when: Date, body: unknown, opts: { eventId?: string } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(when)
  try {
    return await webhook(api, body, opts)
  } finally {
    vi.useRealTimers()
  }
}
const HOUR = DAY / 24
const iso = (d: Date) => d.toISOString()
const plus = (isoTime: string, ms: number) => new Date(Date.parse(isoTime) + ms)

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
  await openPayments(api)
  owner = await api.signIn('anu@example.com')
  await makePage(owner, 'Anu')
  ws = await workspaceOf(api, 'anu@example.com')
  helper = await api.signIn('helper@example.com')
  const helperUser = await api.d1
    .prepare("SELECT id FROM users WHERE email = 'helper@example.com'")
    .first<{ id: string }>()
  await api.db
    .insert(schema.workspaceMembers)
    .values({ workspaceId: ws.id, userId: helperUser!.id, role: 'editor' })
})
afterEach(() => vi.useRealTimers())
afterAll(() => api.dispose())

describe('starting a monthly plan', () => {
  it('the account says monthly is offered only when both Razorpay plan ids are set', async () => {
    expect((await billing()).monthly).toBe(true)
    const kept = api.env.RAZORPAY_PLAN_PLUS_MONTHLY
    api.env.RAZORPAY_PLAN_PLUS_MONTHLY = ''
    expect((await billing()).monthly).toBe(false)
    const res = await monthly(owner)
    expect(res.status).toBe(503)
    expect((await json(res)).error.code).toBe('not_ready')
    expect(await paymentRows(api)).toHaveLength(0)
    api.env.RAZORPAY_PLAN_PLUS_MONTHLY = kept
  })

  it('a code is not for monthly plans', async () => {
    await api.db.insert(schema.coupons).values({
      id: 'cpn_half50',
      code: 'HALF50',
      pct: 50,
      plans: ['plus', 'pro'],
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2099-01-01T00:00:00.000Z',
      createdBy: 'stf_test',
    })
    const res = await monthly(owner, { coupon: 'HALF50' })
    expect(res.status).toBe(400)
    expect((await json(res)).error).toEqual({ code: 'coupon_not_for', message: 'That code is not for this.' })
    expect(rzp.state.subscriptions).toHaveLength(0)
  })

  it('only the owner starts one', async () => {
    const res = await helper.post('/v1/billing/checkout', {
      item: 'plus',
      period: 'monthly',
      workspace: ws.id,
    })
    expect(res.status).toBe(403)
  })

  it('checkout makes a subscription on this environment’s plan, for 60 months, at the full monthly price', async () => {
    const res = await monthly(owner)
    expect(res.status).toBe(200)
    const body = await json(res)
    expect(body.subscriptionId).toMatch(/^sub_T/)
    expect(body.orderId).toBeUndefined()
    expect(body.amountPaise).toBe(39900)
    expect(rzp.state.subscriptions.at(-1)).toMatchObject({
      plan_id: 'plan_plusmonthly01',
      total_count: 60,
      notes: { payment: body.paymentId },
    })
    expect(rzp.state.orders).toHaveLength(0)
    const row = (await paymentRows(api)).find((p) => p.id === body.paymentId)
    expect(row).toMatchObject({ status: 'created', amountPaise: 39900, plan: 'plus', period: 'monthly' })
    // Nothing starts until Razorpay says it is paid.
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
  })
})

describe('a monthly plan, month by month', () => {
  let paymentId: string
  let subscriptionId: string
  let first: string
  /** The end of the first paid month, the second, and the third. */
  let end0: string
  let end1: string
  let end2: string

  beforeAll(async () => {
    const body = await json(await monthly(owner))
    paymentId = body.paymentId
    subscriptionId = body.subscriptionId
    first = rzp.pay(null, 39900)
  })

  it('an order signature, or a signature for another subscription, is not taken', async () => {
    for (const razorpaySignature of [
      orderSignature(subscriptionId, first),
      subscriptionSignature(first, 'sub_someoneelse'),
    ]) {
      const res = await owner.post('/v1/billing/confirm', {
        paymentId,
        razorpayPaymentId: first,
        razorpaySubscriptionId: 'sub_someoneelse',
        razorpaySignature,
      })
      expect(res.status).toBe(400)
      expect((await json(res)).error.code).toBe('bad_signature')
    }
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
  })

  it('a good subscription signature starts Plus for a month', async () => {
    const started = Date.now()
    const { result: res, logs } = await captureLogs(() =>
      owner.post('/v1/billing/confirm', {
        paymentId,
        razorpayPaymentId: first,
        razorpaySubscriptionId: subscriptionId,
        razorpaySignature: subscriptionSignature(first, subscriptionId),
      }),
    )
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ plan: 'plus' })
    expect(logs).not.toMatch(/anu@example\.com|someone@upi/)
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
    const sub = await subscriptionRow(api, ws.id)
    expect(sub).toMatchObject({
      plan: 'plus',
      period: 'monthly',
      status: 'active',
      razorpaySubscriptionId: subscriptionId,
      cancelAtEnd: 0,
    })
    end0 = sub!.currentPeriodEnd
    // One calendar month from the moment it was paid.
    const month = Date.parse(iso(addMonths(new Date(started), 1)))
    expect(Date.parse(end0)).toBeGreaterThanOrEqual(month)
    expect(Date.parse(end0)).toBeLessThan(month + 60_000)
    const view = await billing()
    expect(view).toMatchObject({ plan: 'plus', period: 'monthly', renewsOn: end0 })
    expect(view.endsOn).toBeUndefined()
    expect(view.invoices).toHaveLength(1)
    expect(view.invoices[0].line).toBe('Linksmyevent Plus, one month')
  })

  it('Razorpay’s own word about the first charge changes nothing more', async () => {
    for (const type of ['subscription.activated', 'subscription.charged']) {
      const res = await webhook(
        api,
        subscriptionEvent(type, subscriptionId, { id: first, amount: 39900 }, { payment: paymentId }),
      )
      expect(res.status).toBe(200)
    }
    expect(await receipts()).toHaveLength(1)
    expect((await subscriptionRow(api, ws.id))?.currentPeriodEnd).toBe(end0)
  })

  it('buying the same monthly plan again is refused while it renews', async () => {
    const res = await monthly(owner)
    expect(res.status).toBe(409)
    expect((await json(res)).error.code).toBe('have_it')
  })

  it('a charge a month later moves the end one more month and makes a second receipt, once', async () => {
    const when = plus(end0, -HOUR)
    end1 = iso(addMonths(new Date(end0), 1))
    const second = rzp.pay(null, 39900)
    const event = subscriptionEvent('subscription.charged', subscriptionId, { id: second, amount: 39900 })
    const before = api.outbox.length
    expect((await hookAt(when, event, { eventId: 'evt_feb' })).status).toBe(200)
    expect(await subscriptionRow(api, ws.id)).toMatchObject({ status: 'active', currentPeriodEnd: end1 })
    const paid = await receipts()
    expect(paid).toHaveLength(2)
    expect(paid[1]).toMatchObject({ amountPaise: 39900, plan: 'plus', period: 'monthly', workspaceId: ws.id })
    expect(new Set(paid.map((p) => p.invoiceNumber)).size).toBe(2)
    expect(api.outbox.slice(before).map((m) => m.subject)).toEqual(['Your Linksmyevent receipt'])

    // The same event again, and the same charge under a new event id: nothing more.
    expect((await hookAt(when, event, { eventId: 'evt_feb' })).status).toBe(200)
    expect((await hookAt(when, event, { eventId: 'evt_feb_again' })).status).toBe(200)
    expect(await receipts()).toHaveLength(2)
    expect(await paymentRows(api)).toHaveLength((await receipts()).length + 1) // + the unpaid try above
    expect((await subscriptionRow(api, ws.id))?.currentPeriodEnd).toBe(end1)
    expect(api.outbox.length).toBe(before + 1)
  })

  it('a charge of the wrong amount starts nothing and waits for our team', async () => {
    const odd = rzp.pay(null, 100)
    const res = await hookAt(
      plus(end0, DAY),
      subscriptionEvent('subscription.charged', subscriptionId, { id: odd, amount: 100 }),
    )
    expect(res.status).toBe(200)
    expect(await receipts()).toHaveLength(2)
    const waiting = (await paymentRows(api)).find((p) => p.razorpayPaymentId === odd)
    expect(waiting).toMatchObject({ status: 'created', workspaceId: ws.id })
    expect((await subscriptionRow(api, ws.id))?.currentPeriodEnd).toBe(end1)
  })

  it('a missed payment: still Plus for 7 days, and one email', async () => {
    const missedAt = plus(end1, HOUR)
    const graceUntil = iso(plus(end1, HOUR + 7 * DAY))
    const before = api.outbox.length
    const event = subscriptionEvent('subscription.pending', subscriptionId)
    const { result: res, logs } = await captureLogs(() => hookAt(missedAt, event, { eventId: 'evt_pending' }))
    expect(res.status).toBe(200)
    expect(logs).not.toMatch(/anu@example\.com/)
    expect(await subscriptionRow(api, ws.id)).toMatchObject({ status: 'past_due', graceUntil })
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
    const sent = api.outbox.slice(before)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({
      to: 'anu@example.com',
      subject: 'We could not take this month’s payment',
    })
    const view = await billing()
    expect(view).toMatchObject({ plan: 'plus', status: 'past_due', graceUntil })

    // Razorpay says it again, then gives up trying: no second email, the 7 days do not start again.
    const later = plus(end1, 2 * DAY)
    await hookAt(later, subscriptionEvent('subscription.pending', subscriptionId), { eventId: 'evt_p2' })
    await hookAt(later, subscriptionEvent('subscription.halted', subscriptionId), { eventId: 'evt_h1' })
    expect((await subscriptionRow(api, ws.id))?.graceUntil).toBe(graceUntil)
    expect(api.outbox.length).toBe(before + 1)
  })

  it('a charge during those days clears it', async () => {
    const when = plus(end1, 3 * DAY)
    // a month after the later of now and the old end
    end2 = iso(addMonths(when, 1))
    const third = rzp.pay(null, 39900)
    await hookAt(
      when,
      subscriptionEvent('subscription.charged', subscriptionId, { id: third, amount: 39900 }),
    )
    expect(await subscriptionRow(api, ws.id)).toMatchObject({
      status: 'active',
      graceUntil: null,
      currentPeriodEnd: end2,
    })
    expect(await receipts()).toHaveLength(3)
  })

  it('halted with no warning before it is treated as a missed payment too', async () => {
    const when = plus(end2, HOUR)
    const before = api.outbox.length
    await hookAt(when, subscriptionEvent('subscription.halted', subscriptionId))
    expect((await subscriptionRow(api, ws.id))?.status).toBe('past_due')
    expect(api.outbox.length).toBe(before + 1)
    const fourth = rzp.pay(null, 39900)
    await hookAt(
      plus(end2, 2 * HOUR),
      subscriptionEvent('subscription.charged', subscriptionId, { id: fourth, amount: 39900 }),
    )
    expect((await subscriptionRow(api, ws.id))?.status).toBe('active')
  })

  it('a subscription that is not ours is answered and ignored', async () => {
    const rows = (await paymentRows(api)).length
    const res = await webhook(
      api,
      subscriptionEvent('subscription.charged', 'sub_notours', { id: 'pay_notours', amount: 39900 }),
    )
    expect(res.status).toBe(200)
    expect(await paymentRows(api)).toHaveLength(rows)
  })

  describe('stopping auto-renew', () => {
    it('a helper cannot', async () => {
      const res = await helper.post('/v1/billing/cancel', { workspace: ws.id })
      expect(res.status).toBe(403)
      expect(rzp.state.cancels).toHaveLength(0)
    })

    it('Razorpay not answering: a plain message and nothing changed', async () => {
      rzp.state.down = true
      const res = await owner.post('/v1/billing/cancel', {})
      rzp.state.down = false
      expect(res.status).toBe(502)
      expect((await json(res)).error.code).toBe('try_again')
      expect((await subscriptionRow(api, ws.id))?.cancelAtEnd).toBe(0)
    })

    it('the plan stays until the end of the month it is paid for', async () => {
      const end = (await subscriptionRow(api, ws.id))!.currentPeriodEnd
      const res = await owner.post('/v1/billing/cancel', {})
      expect(res.status).toBe(200)
      expect(await json(res)).toEqual({ endsOn: end })
      expect(rzp.state.cancels).toEqual([{ id: subscriptionId, atCycleEnd: true }])
      expect(await subscriptionRow(api, ws.id)).toMatchObject({ cancelAtEnd: 1, status: 'active' })
      expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
      const view = await billing()
      expect(view).toMatchObject({ plan: 'plus', cancelAtEnd: true, endsOn: end })
      expect(view.renewsOn).toBeUndefined()
    })

    it('stopping twice asks Razorpay once', async () => {
      const res = await owner.post('/v1/billing/cancel', {})
      expect(res.status).toBe(200)
      expect(rzp.state.cancels).toHaveLength(1)
    })

    it('it cannot be turned back on: the screen offers the plan again', async () => {
      const res = await owner.post('/v1/billing/resume', {})
      expect(res.status).toBe(409)
      expect((await json(res)).error.code).toBe('pick_again')
      // And picking it again is allowed now.
      const again = await monthly(owner)
      expect(again.status).toBe(200)
    })

    it('Razorpay saying "cancelled" or "completed" marks the same thing', async () => {
      await api.d1
        .prepare('UPDATE billing_subscriptions SET cancel_at_end = 0 WHERE workspace_id = ?')
        .bind(ws.id)
        .run()
      await webhook(api, subscriptionEvent('subscription.cancelled', subscriptionId))
      expect(await subscriptionRow(api, ws.id)).toMatchObject({ cancelAtEnd: 1, status: 'active' })
      expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
    })
  })
})

describe('going from Plus monthly up to Pro monthly', () => {
  let stranger: Client
  let other: { id: string; userId: string }
  let plusSub: string

  beforeAll(async () => {
    stranger = await api.signIn('meera@example.com')
    await makePage(stranger, 'Meera')
    other = await workspaceOf(api, 'meera@example.com')
    const plus = await json(await monthly(stranger))
    plusSub = plus.subscriptionId
    const paid = rzp.pay(null, 39900)
    await stranger.post('/v1/billing/confirm', {
      paymentId: plus.paymentId,
      razorpayPaymentId: paid,
      razorpaySubscriptionId: plusSub,
      razorpaySignature: subscriptionSignature(paid, plusSub),
    })
    expect((await workspaceRow(api, other.id)).planId).toBe('plus')
  })

  it('the old auto-renew is stopped at once, after the first Pro charge', async () => {
    const cancels = rzp.state.cancels.length
    const pro = await json(await monthly(stranger, { item: 'pro' }))
    expect(pro.amountPaise).toBe(49900)
    expect(rzp.state.subscriptions.at(-1)?.plan_id).toBe('plan_promonthly001')
    // Not before Pro is paid.
    expect(rzp.state.cancels).toHaveLength(cancels)
    const paid = rzp.pay(null, 49900)
    // This time Razorpay's webhook arrives first.
    await webhook(
      api,
      subscriptionEvent(
        'subscription.charged',
        pro.subscriptionId,
        { id: paid, amount: 49900 },
        { payment: pro.paymentId },
      ),
    )
    expect((await workspaceRow(api, other.id)).planId).toBe('pro')
    expect(await subscriptionRow(api, other.id)).toMatchObject({
      plan: 'pro',
      period: 'monthly',
      razorpaySubscriptionId: pro.subscriptionId,
    })
    expect(rzp.state.cancels.slice(cancels)).toEqual([{ id: plusSub, atCycleEnd: false }])
    // The checkout's answer, arriving second, agrees and changes nothing.
    const res = await stranger.post('/v1/billing/confirm', {
      paymentId: pro.paymentId,
      razorpayPaymentId: paid,
      razorpaySubscriptionId: pro.subscriptionId,
      razorpaySignature: subscriptionSignature(paid, pro.subscriptionId),
    })
    expect(await json(res)).toEqual({ plan: 'pro' })
    expect(rzp.state.cancels).toHaveLength(cancels + 1)
  })

  it('a late charge from the old subscription starts nothing and waits for our team', async () => {
    const stray = rzp.pay(null, 39900)
    const res = await webhook(
      api,
      subscriptionEvent('subscription.charged', plusSub, { id: stray, amount: 39900 }),
    )
    expect(res.status).toBe(200)
    expect((await workspaceRow(api, other.id)).planId).toBe('pro')
    const row = (await paymentRows(api)).find((p) => p.razorpayPaymentId === stray)
    expect(row).toMatchObject({ status: 'created', workspaceId: other.id, plan: 'plus' })
    // Its "cancelled" does not touch the Pro plan.
    await webhook(api, subscriptionEvent('subscription.cancelled', plusSub))
    expect((await subscriptionRow(api, other.id))?.cancelAtEnd).toBe(0)
  })

  it('a yearly plan cannot be swapped for the same plan monthly while it runs', async () => {
    const third = await api.signIn('devi@example.com')
    await makePage(third, 'Devi')
    const yearly = await json(await third.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' }))
    const paid = rzp.pay(yearly.orderId, 400000)
    await third.post('/v1/billing/confirm', {
      paymentId: yearly.paymentId,
      razorpayPaymentId: paid,
      razorpaySignature: orderSignature(yearly.orderId, paid),
    })
    const res = await monthly(third)
    expect(res.status).toBe(409)
    expect((await json(res)).error.code).toBe('have_it')
  })
})
