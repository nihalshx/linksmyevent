import { saveOffer } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { runBillingDaily } from '../src/billing/daily'
import {
  captureLogs,
  DAY,
  fakeRazorpay,
  json,
  makePage,
  openPayments,
  orderSignature,
  paymentRows,
  subscriptionRow,
  subscriptionSignature,
  workspaceOf,
  workspaceRow,
  type Api,
  type Client,
  type FakeRazorpay,
} from './billing-helpers'
import { staffClient, testApi } from './helpers'

/** Admin: Payments and Coupons (plan 2026-12-03-payments, Task 8). Razorpay is a fake. */

let api: Api
let rzp: FakeRazorpay
let owner: Client
let ws: { id: string; userId: string }
let finance: Client
let support: Client
let designer: Client
let paymentId: string
let razorpayPaymentId: string

const audits = async (action: string) =>
  (
    await api.d1
      .prepare(
        'SELECT target_type AS targetType, target_id AS targetId, details FROM audit_log WHERE action = ?',
      )
      .bind(action)
      .all<{ targetType: string; targetId: string; details: string }>()
  ).results
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** A couple pays for a yearly plan through the real checkout routes. */
async function payYear(who: Client, item: 'plus' | 'pro' = 'plus', coupon?: string) {
  const body = await json(
    await who.post('/v1/billing/checkout', { item, period: 'yearly', ...(coupon ? { coupon } : {}) }),
  )
  const paid = rzp.pay(body.orderId, body.amountPaise)
  const res = await who.post('/v1/billing/confirm', {
    paymentId: body.paymentId,
    razorpayPaymentId: paid,
    razorpaySignature: orderSignature(body.orderId, paid),
  })
  expect(res.status).toBe(200)
  return {
    paymentId: body.paymentId as string,
    razorpayPaymentId: paid,
    amountPaise: body.amountPaise as number,
  }
}

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
  await openPayments(api)
  owner = await api.signIn('anu@example.com')
  await makePage(owner, 'Anu')
  ws = await workspaceOf(api, 'anu@example.com')
  finance = await staffClient(api, 'finance@linksmyevent.com', 'finance')
  support = await staffClient(api, 'support@linksmyevent.com', 'support')
  designer = await staffClient(api, 'designer@linksmyevent.com', 'designer')
  ;({ paymentId, razorpayPaymentId } = await payYear(owner))
})
afterAll(() => api.dispose())

describe('who may do what', () => {
  it('a designer reaches none of it', async () => {
    const calls: [string, () => Response | Promise<Response>][] = [
      ['list', () => designer.get('/v1/admin/payments')],
      ['refund', () => designer.post(`/v1/admin/payments/${paymentId}/refund`, { reason: 'x' })],
      ['account', () => designer.get('/v1/admin/billing/account?email=anu@example.com')],
      [
        'extend',
        () =>
          designer.post(`/v1/admin/workspaces/${ws.id}/plan`, {
            plan: 'plus',
            until: day(Date.now() + 500 * DAY),
            reason: 'x',
          }),
      ],
      ['coupons', () => designer.get('/v1/admin/coupons')],
      ['coupon create', () => designer.post('/v1/admin/coupons', {})],
      ['coupon change', () => designer.put('/v1/admin/coupons/cpn_x', {})],
      ['coupon end', () => designer.post('/v1/admin/coupons/cpn_x/end')],
    ]
    for (const [name, call] of calls) {
      const res = await call()
      expect(res.status, name).toBe(403)
      expect((await json(res)).error.code, name).toBe('not_allowed')
    }
    expect(rzp.state.refunds).toHaveLength(0)
  })

  it('support reads payments, with the email half hidden, and can change nothing', async () => {
    const list = await json(await support.get('/v1/admin/payments'))
    expect(list.payments).toHaveLength(1)
    expect(list.payments[0].email).not.toBe('anu@example.com')
    expect(list.payments[0].email).toMatch(/^a\*+@example\.com$/)
    for (const res of [
      await support.post(`/v1/admin/payments/${paymentId}/refund`, { reason: 'asked' }),
      await support.post(`/v1/admin/workspaces/${ws.id}/plan`, {
        plan: 'plus',
        until: day(Date.now() + 500 * DAY),
        reason: 'x',
      }),
      await support.post('/v1/admin/coupons', {}),
    ])
      expect(res.status).toBe(403)
  })

  it('me says what finance can do', async () => {
    const me = await json(await finance.get('/v1/admin/me'))
    expect(me.can).toMatchObject({
      'payments.read': true,
      'payments.refund': true,
      'payments.extend': true,
      'coupons.write': true,
    })
  })
})

describe('the payments list', () => {
  it('shows what was bought, the amount, the receipt number and nothing from Razorpay', async () => {
    const res = await finance.get('/v1/admin/payments')
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(text).not.toMatch(/pay_T|order_T|someone@upi/)
    const { payments } = JSON.parse(text)
    expect(payments[0]).toMatchObject({
      id: paymentId,
      email: 'anu@example.com',
      what: 'Linksmyevent Plus, one year',
      amountPaise: 39900,
      // the full price and nothing taken off: no upgrade credit, offer or coupon
      listPaise: 39900,
      creditPaise: 0,
      status: 'paid',
      needsLook: false,
      workspaceId: ws.id,
    })
    expect(payments[0].invoiceNumber).toMatch(/^LME\//)
  })

  it('finds by email or receipt number, and by status', async () => {
    const number = (await paymentRows(api))[0]!.invoiceNumber!
    const find = async (query: string) =>
      (await json(await finance.get(`/v1/admin/payments?${query}`))).payments.length
    expect(await find('q=anu@')).toBe(1)
    expect(await find(`q=${encodeURIComponent(number)}`)).toBe(1)
    expect(await find('q=nobody')).toBe(0)
    expect(await find('status=paid')).toBe(1)
    expect(await find('status=refunded')).toBe(0)
    expect(await find('status=needs_look')).toBe(0)
    expect((await finance.get('/v1/admin/payments?status=everything')).status).toBe(400)
    // one page holds them all, so there are no older ones to show
    expect((await json(await finance.get('/v1/admin/payments'))).more).toBe(false)
  })

  it('a payment whose amount did not add up is marked "needs a look"', async () => {
    const stranger = await api.signIn('meera@example.com')
    await makePage(stranger, 'Meera')
    const body = await json(await stranger.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' }))
    const odd = rzp.pay(body.orderId, 100)
    await stranger.post('/v1/billing/confirm', {
      paymentId: body.paymentId,
      razorpayPaymentId: odd,
      razorpaySignature: orderSignature(body.orderId, odd),
    })
    const { payments } = await json(await finance.get('/v1/admin/payments?status=needs_look'))
    expect(payments).toHaveLength(1)
    expect(payments[0]).toMatchObject({ id: body.paymentId, needsLook: true, email: 'meera@example.com' })
    // "Not paid yet" is only the ones still waiting for the couple, not the ones that need a look.
    const waiting = await json(await finance.get('/v1/admin/payments?status=created'))
    expect(waiting.payments.map((p: { id: string }) => p.id)).not.toContain(body.paymentId)
    // It cannot be refunded from here: no money of ours was taken for it.
    const res = await finance.post(`/v1/admin/payments/${body.paymentId}/refund`, { reason: 'odd' })
    expect(res.status).toBe(409)
  })

  // The new look (owner, 15 Dec 2026): the screen starts with this month in four numbers.
  it('sums up this month: money in, paid back, failed and what needs a look', async () => {
    const res = await finance.get('/v1/admin/payments/summary')
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({
      monthPaise: 39900,
      lastMonthPaise: 0,
      refundedPaise: 0,
      refunds: 0,
      failed: 0,
      needsLook: 1,
    })
    expect((await designer.get('/v1/admin/payments/summary')).status).toBe(403)
  })
})

describe('a refund', () => {
  it('needs a reason', async () => {
    const res = await finance.post(`/v1/admin/payments/${paymentId}/refund`, { reason: ' ' })
    expect(res.status).toBe(400)
    expect((await json(res)).error.code).toBe('reason_needed')
  })

  it('Razorpay failing: a plain message and nothing changed', async () => {
    rzp.state.down = true
    const { result: res, logs } = await captureLogs(() =>
      finance.post(`/v1/admin/payments/${paymentId}/refund`, { reason: 'asked by the couple' }),
    )
    rzp.state.down = false
    expect(res.status).toBe(502)
    expect((await json(res)).error.code).toBe('try_again')
    expect(logs).not.toMatch(/gateway down|4111|anu@example\.com/)
    expect((await paymentRows(api)).find((p) => p.id === paymentId)?.status).toBe('paid')
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
    expect(await audits('payment.refund')).toHaveLength(0)
  })

  it('asks Razorpay once for the full amount, marks it refunded, ends the plan, and writes it down', async () => {
    const mails = api.outbox.length
    const res = await finance.post(`/v1/admin/payments/${paymentId}/refund`, {
      reason: 'asked by the couple',
    })
    expect(res.status).toBe(200)
    expect(rzp.state.refunds).toEqual([{ paymentId: razorpayPaymentId, amount: 39900 }])
    expect((await paymentRows(api)).find((p) => p.id === paymentId)?.status).toBe('refunded')
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    expect((await subscriptionRow(api, ws.id))?.status).toBe('ended')
    expect(api.outbox.slice(mails).map((m) => m.subject)).toEqual(['Your plan has ended'])
    const rows = await audits('payment.refund')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ targetType: 'payment', targetId: paymentId })
    expect(JSON.parse(rows[0]!.details)).toEqual({
      plan: 'plus',
      amountPaise: 39900,
      reason: 'asked by the couple',
    })
    expect(rows[0]!.details).not.toMatch(/anu@example\.com|pay_T|rfnd_/)
    // The couple still sees the receipt, marked refunded.
    const view = await json(await owner.get('/v1/billing'))
    expect(view.invoices[0]).toMatchObject({ refunded: true })
  })

  it('a second refund is refused', async () => {
    const res = await finance.post(`/v1/admin/payments/${paymentId}/refund`, { reason: 'again' })
    expect(res.status).toBe(409)
    expect((await json(res)).error.code).toBe('already_refunded')
    expect(rzp.state.refunds).toHaveLength(1)
    expect(await audits('payment.refund')).toHaveLength(1)
  })

  it('refunding an older receipt does not end the plan that is running now', async () => {
    const first = await payYear(owner)
    // Renewed early (inside the last 30 days), so there are two paid years.
    await api.d1
      .prepare('UPDATE billing_subscriptions SET current_period_end = ? WHERE workspace_id = ?')
      .bind(new Date(Date.now() + 10 * DAY).toISOString(), ws.id)
      .run()
    await payYear(owner)
    const res = await finance.post(`/v1/admin/payments/${first.paymentId}/refund`, { reason: 'paid twice' })
    expect(res.status).toBe(200)
    expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
  })

  it('while a monthly plan renews, the refund also stops it at Razorpay at once', async () => {
    const devi = await api.signIn('devi@example.com')
    await makePage(devi, 'Devi')
    const acct = await workspaceOf(api, 'devi@example.com')
    const body = await json(await devi.post('/v1/billing/checkout', { item: 'plus', period: 'monthly' }))
    const paid = rzp.pay(null, body.amountPaise)
    await devi.post('/v1/billing/confirm', {
      paymentId: body.paymentId,
      razorpayPaymentId: paid,
      razorpaySubscriptionId: body.subscriptionId,
      razorpaySignature: subscriptionSignature(paid, body.subscriptionId),
    })
    expect((await workspaceRow(api, acct.id)).planId).toBe('plus')
    const cancels = rzp.state.cancels.length
    const res = await finance.post(`/v1/admin/payments/${body.paymentId}/refund`, { reason: 'mistake' })
    expect(res.status).toBe(200)
    expect(rzp.state.cancels.slice(cancels)).toEqual([{ id: body.subscriptionId, atCycleEnd: false }])
    expect((await workspaceRow(api, acct.id)).planId).toBe('free')
  })
})

// A refund undoes only what that payment bought (found on staging, 5 Dec 2026: refunding a Plus → Pro upgrade
// dropped the couple to Free, though their Plus year was paid for).
describe('a refund of a payment that replaced a running plan', () => {
  it('an upgrade refunded: back to Plus until its own end, with Plus limits, and no "plan ended" email', async () => {
    const kiran = await api.signIn('kiran@example.com')
    const pages = [await makePage(kiran, 'Kiran')]
    const acct = await workspaceOf(api, 'kiran@example.com')
    await payYear(kiran, 'plus')
    const plusEnd = (await subscriptionRow(api, acct.id))!.currentPeriodEnd
    const pro = await payYear(kiran, 'pro')
    for (let i = 0; i < 3; i++) pages.push(await makePage(kiran, `Kiran ${i}`))
    for (const id of pages) expect((await kiran.post(`/v1/events/${id}/publish`)).status).toBe(200)

    const list = await json(await finance.get('/v1/admin/payments?q=kiran'))
    expect(list.payments.find((p: { id: string }) => p.id === pro.paymentId).backTo).toEqual({
      plan: 'plus',
      until: plusEnd,
    })

    const mails = api.outbox.length
    const res = await finance.post(`/v1/admin/payments/${pro.paymentId}/refund`, { reason: 'changed mind' })
    expect(res.status).toBe(200)
    expect(await workspaceRow(api, acct.id)).toEqual({ planId: 'plus', paidUntil: plusEnd })
    expect(await subscriptionRow(api, acct.id)).toMatchObject({
      plan: 'plus',
      period: 'yearly',
      status: 'active',
      currentPeriodEnd: plusEnd,
    })
    expect(api.outbox.slice(mails).map((m) => m.subject)).not.toContain('Your plan has ended')
    // Plus has room for 1 live page: the newest stays, the others go offline until a bigger plan.
    const live = await api.d1
      .prepare("SELECT COUNT(*) AS n FROM events WHERE workspace_id = ? AND status = 'live'")
      .bind(acct.id)
      .first<{ n: number }>()
    expect(live!.n).toBe(1)
  })

  // A paid upgrade took ₹3,999-odd off for the unused days of Plus: refunding that Plus payment while Pro
  // stands would hand back days the couple already spent on Pro (review, 5 Dec 2026).
  it('the Plus payment whose unused days paid for an upgrade waits until that upgrade is refunded', async () => {
    const neha = await api.signIn('neha@example.com')
    await makePage(neha, 'Neha')
    const acct = await workspaceOf(api, 'neha@example.com')
    const plus = await payYear(neha, 'plus')
    const pro = await payYear(neha, 'pro')
    const refunds = rzp.state.refunds.length

    const res = await finance.post(`/v1/admin/payments/${plus.paymentId}/refund`, { reason: 'asked' })
    expect(res.status).toBe(409)
    const { error } = await json(res)
    expect(error.code).toBe('upgrade_first')
    expect(error.message).toMatch(
      /^This payment’s unused days paid for the upgrade to Pro on \d{1,2} \w+ \d{4}\. Refund that upgrade first\.$/,
    )
    expect(rzp.state.refunds).toHaveLength(refunds)
    expect((await paymentRows(api)).find((p) => p.id === plus.paymentId)?.status).toBe('paid')
    expect((await workspaceRow(api, acct.id)).planId).toBe('pro')

    expect(
      (await finance.post(`/v1/admin/payments/${pro.paymentId}/refund`, { reason: 'asked' })).status,
    ).toBe(200)
    expect(
      (await finance.post(`/v1/admin/payments/${plus.paymentId}/refund`, { reason: 'asked' })).status,
    ).toBe(200)
    expect((await workspaceRow(api, acct.id)).planId).toBe('free')
  })

  it('an early renewal refunded: the plan keeps the year already paid, to its old end', async () => {
    const leela = await api.signIn('leela@example.com')
    await makePage(leela, 'Leela')
    const acct = await workspaceOf(api, 'leela@example.com')
    await payYear(leela, 'plus')
    const oldEnd = new Date(Date.now() + 10 * DAY).toISOString()
    await api.d1
      .prepare('UPDATE billing_subscriptions SET current_period_end = ? WHERE workspace_id = ?')
      .bind(oldEnd, acct.id)
      .run()
    const renewal = await payYear(leela, 'plus')
    expect((await subscriptionRow(api, acct.id))!.currentPeriodEnd > oldEnd).toBe(true)
    const res = await finance.post(`/v1/admin/payments/${renewal.paymentId}/refund`, { reason: 'paid twice' })
    expect(res.status).toBe(200)
    expect((await workspaceRow(api, acct.id)).planId).toBe('plus')
    expect(await subscriptionRow(api, acct.id)).toMatchObject({ status: 'active', currentPeriodEnd: oldEnd })
  })
})

// The unused days of Plus covered all of Pro, so nothing was paid; our team can still undo it (review, 5 Dec 2026).
describe('an upgrade with nothing to pay', () => {
  let acct: { id: string; userId: string }
  let plus: { paymentId: string }
  let pro: string
  let plusEnd: string

  beforeAll(async () => {
    const maya = await api.signIn('maya@example.com')
    await makePage(maya, 'Maya')
    acct = await workspaceOf(api, 'maya@example.com')
    plus = await payYear(maya, 'plus')
    plusEnd = (await subscriptionRow(api, acct.id))!.currentPeriodEnd
    await saveOffer(
      api.db,
      {
        id: 'ofr_undo',
        name: 'Season offer',
        barLine: '96% off Pro',
        popupTitle: 'Season offer',
        popupWords: '',
        popupMediaId: null,
        plusPct: 0,
        proPct: 96,
        startsAt: '2026-01-01T00:00:00.000Z',
        endsAt: '2099-01-01T00:00:00.000Z',
        endedAt: null,
        show: { bar: true, popup: false, plans: true },
      } as Parameters<typeof saveOffer>[1],
      'stf_test',
    )
    const body = await json(await maya.post('/v1/billing/checkout', { item: 'pro', period: 'yearly' }))
    await api.d1.prepare('DELETE FROM offers').run()
    expect(body).toMatchObject({ amountPaise: 0, plan: 'pro' })
    pro = body.paymentId
  })

  it('the Plus payment that paid for it is not refunded while Pro stands', async () => {
    const res = await finance.post(`/v1/admin/payments/${plus.paymentId}/refund`, { reason: 'asked' })
    expect(res.status).toBe(409)
    expect((await json(res)).error).toMatchObject({
      code: 'upgrade_first',
      message: expect.stringMatching(/Undo that upgrade first\.$/),
    })
    expect((await workspaceRow(api, acct.id)).planId).toBe('pro')
  })

  it('undoing it moves no money, goes back to Plus until its own end, and is written down', async () => {
    const refunds = rzp.state.refunds.length
    const mails = api.outbox.length
    const res = await finance.post(`/v1/admin/payments/${pro}/refund`, { reason: 'wanted to stay on Plus' })
    expect(res.status).toBe(200)
    expect(rzp.state.refunds).toHaveLength(refunds)
    expect((await paymentRows(api)).find((p) => p.id === pro)?.status).toBe('refunded')
    expect(await workspaceRow(api, acct.id)).toEqual({ planId: 'plus', paidUntil: plusEnd })
    expect(await subscriptionRow(api, acct.id)).toMatchObject({
      plan: 'plus',
      status: 'active',
      currentPeriodEnd: plusEnd,
    })
    expect(api.outbox.slice(mails)).toHaveLength(0)
    const rows = (await audits('payment.undo')).filter((r) => r.targetId === pro)
    expect(rows).toHaveLength(1)
    expect(JSON.parse(rows[0]!.details)).toEqual({
      plan: 'pro',
      amountPaise: 0,
      reason: 'wanted to stay on Plus',
    })
    expect((await audits('payment.refund')).some((r) => r.targetId === pro)).toBe(false)
  })

  it('then the Plus payment is refunded as usual', async () => {
    const res = await finance.post(`/v1/admin/payments/${plus.paymentId}/refund`, { reason: 'asked' })
    expect(res.status).toBe(200)
    expect((await workspaceRow(api, acct.id)).planId).toBe('free')
  })
})

describe('giving a plan', () => {
  let gift: { id: string; userId: string }
  const until = day(Date.now() + 60 * DAY)

  beforeAll(async () => {
    const who = await api.signIn('gift@example.com')
    await makePage(who, 'Gift')
    gift = await workspaceOf(api, 'gift@example.com')
  })

  it('the account is found by its email', async () => {
    const res = await finance.get('/v1/admin/billing/account?email=GIFT@example.com')
    expect(res.status).toBe(200)
    expect(await json(res)).toMatchObject({ workspaceId: gift.id, plan: 'free' })
    expect((await finance.get('/v1/admin/billing/account?email=nobody@example.com')).status).toBe(404)
  })

  it('needs a plan, a day in the future and a reason', async () => {
    const send = (body: Record<string, unknown>) => finance.post(`/v1/admin/workspaces/${gift.id}/plan`, body)
    expect((await send({ plan: 'plus', until, reason: '' })).status).toBe(400)
    expect((await send({ plan: 'free', until, reason: 'x' })).status).toBe(400)
    expect((await send({ plan: 'plus', until: 'soon', reason: 'x' })).status).toBe(400)
    expect((await send({ plan: 'plus', until: day(Date.now() - DAY), reason: 'x' })).status).toBe(400)
    expect(
      (await finance.post('/v1/admin/workspaces/wsp_nosuch/plan', { plan: 'plus', until, reason: 'x' }))
        .status,
    ).toBe(404)
    expect((await workspaceRow(api, gift.id)).planId).toBe('free')
  })

  it('sets Plus until that day, with no payment and no receipt', async () => {
    const rows = (await paymentRows(api)).length
    const res = await finance.post(`/v1/admin/workspaces/${gift.id}/plan`, {
      plan: 'plus',
      until,
      reason: 'a thank-you for the feedback',
    })
    expect(res.status).toBe(200)
    expect((await workspaceRow(api, gift.id)).planId).toBe('plus')
    const sub = await subscriptionRow(api, gift.id)
    expect(sub).toMatchObject({ plan: 'plus', period: 'gift', status: 'active' })
    expect(sub!.currentPeriodEnd.slice(0, 10)).toBe(until)
    expect(await paymentRows(api)).toHaveLength(rows)
    const audit = (await audits('plan.extend')).at(-1)!
    expect(audit).toMatchObject({ targetType: 'workspace', targetId: gift.id })
    expect(JSON.parse(audit.details)).toEqual({ plan: 'plus', until, reason: 'a thank-you for the feedback' })
  })

  it('never shortens', async () => {
    const res = await finance.post(`/v1/admin/workspaces/${gift.id}/plan`, {
      plan: 'plus',
      until: day(Date.now() + 30 * DAY),
      reason: 'oops',
    })
    expect(res.status).toBe(400)
    expect((await json(res)).error.code).toBe('shorter')
    expect((await subscriptionRow(api, gift.id))!.currentPeriodEnd.slice(0, 10)).toBe(until)
  })

  it('lasts through the daily job until that day, then ends like any plan', async () => {
    const end = Date.parse((await subscriptionRow(api, gift.id))!.currentPeriodEnd)
    const deps = { sendEmail: async () => {}, fetch: rzp.fetch }
    await runBillingDaily(api.env, deps, new Date(end - DAY))
    expect((await workspaceRow(api, gift.id)).planId).toBe('plus')
    await runBillingDaily(api.env, deps, new Date(end + DAY))
    expect((await workspaceRow(api, gift.id)).planId).toBe('free')
  })

  it('an account that pays monthly is not given one over it', async () => {
    const who = await api.signIn('monthly@example.com')
    await makePage(who, 'Monthly')
    const acct = await workspaceOf(api, 'monthly@example.com')
    const body = await json(await who.post('/v1/billing/checkout', { item: 'plus', period: 'monthly' }))
    const paid = rzp.pay(null, body.amountPaise)
    await who.post('/v1/billing/confirm', {
      paymentId: body.paymentId,
      razorpayPaymentId: paid,
      razorpaySubscriptionId: body.subscriptionId,
      razorpaySignature: subscriptionSignature(paid, body.subscriptionId),
    })
    const res = await finance.post(`/v1/admin/workspaces/${acct.id}/plan`, {
      plan: 'pro',
      until: day(Date.now() + 90 * DAY),
      reason: 'x',
    })
    expect(res.status).toBe(409)
    expect((await subscriptionRow(api, acct.id))?.period).toBe('monthly')
  })
})

describe('coupons', () => {
  const body = (over: Record<string, unknown> = {}) => ({
    code: 'plus50',
    pct: 50,
    offPaise: null,
    plans: ['plus'],
    startsAt: '2026-01-01T00:00:00.000Z',
    endsAt: '2099-01-01T00:00:00.000Z',
    maxUses: null,
    ...over,
  })
  let id: string

  it('a code typed in small letters is stored in capitals', async () => {
    const res = await finance.post('/v1/admin/coupons', body())
    expect(res.status).toBe(200)
    const { coupon } = await json(res)
    expect(coupon).toMatchObject({ code: 'PLUS50', pct: 50, used: 0, endedAt: null })
    id = coupon.id
    expect(id).toMatch(/^cpn_/)
    expect(JSON.parse((await audits('coupon.create'))[0]!.details)).toEqual({ code: 'PLUS50' })
  })

  it('the same code twice is refused', async () => {
    const res = await finance.post('/v1/admin/coupons', body({ code: 'PLUS50' }))
    expect(res.status).toBe(409)
    expect((await json(res)).error.code).toBe('code_taken')
  })

  it('a code that makes no sense is refused in plain words', async () => {
    for (const bad of [
      body({ code: 'a b' }),
      body({ code: 'BOTH', offPaise: 10000 }),
      body({ code: 'NONE', pct: null }),
      body({ code: 'BACK', endsAt: '2025-01-01T00:00:00.000Z' }),
      body({ code: 'WHAT', plans: [] }),
    ]) {
      const res = await finance.post('/v1/admin/coupons', bad)
      expect(res.status, String(bad.code)).toBe(400)
      expect((await json(res)).error.message).toBeTruthy()
    }
  })

  it('the list shows it, and it can be changed (not its code)', async () => {
    const res = await finance.put(`/v1/admin/coupons/${id}`, body({ code: 'OTHER', pct: 25, maxUses: 5 }))
    expect(res.status).toBe(200)
    const { coupons } = await json(await finance.get('/v1/admin/coupons'))
    expect(coupons.find((c: { id: string }) => c.id === id)).toMatchObject({
      code: 'PLUS50',
      pct: 25,
      maxUses: 5,
    })
    expect(await audits('coupon.update')).toHaveLength(1)
  })

  it('a couple pays with it, and the list counts the use', async () => {
    const who = await api.signIn('coupon@example.com')
    await makePage(who, 'Coupon')
    const paid = await payYear(who, 'plus', 'plus50')
    expect(paid.amountPaise).toBe(29900)
    const { coupons } = await json(await finance.get('/v1/admin/coupons'))
    expect(coupons.find((c: { id: string }) => c.id === id).used).toBe(1)
  })

  it('ending it stops it at checkout at once', async () => {
    const res = await finance.post(`/v1/admin/coupons/${id}/end`)
    expect(res.status).toBe(200)
    expect((await json(res)).coupon.endedAt).toBeTruthy()
    const who = await api.signIn('late@example.com')
    await makePage(who, 'Late')
    const checkout = await who.post('/v1/billing/checkout', {
      item: 'plus',
      period: 'yearly',
      coupon: 'PLUS50',
    })
    expect(checkout.status).toBe(400)
    expect((await json(checkout)).error.code).toBe('coupon_ended')
    expect(await audits('coupon.end')).toHaveLength(1)
    expect((await finance.post('/v1/admin/coupons/cpn_nosuch/end')).status).toBe(404)
  })
})

// The first thing the owner wants from admin: how much came in and how many people (owner, 6 Dec 2026).
const indiaDay = (d: Date) => new Date(+d + 5.5 * 3_600_000).toISOString().slice(0, 10)

describe('the overview shows money and plans', () => {
  it('finance sees what came in after refunds, today and this month, and the plans running now', async () => {
    const { money } = await json(await finance.get('/v1/admin/overview'))
    const rows = await api.d1
      .prepare('SELECT status, amount_paise AS amountPaise FROM billing_payments WHERE paid_at IS NOT NULL')
      .all<{ status: string; amountPaise: number }>()
    const sum = (status: string) =>
      rows.results.filter((p) => p.status === status).reduce((n, p) => n + p.amountPaise, 0)
    const sales = rows.results.filter((p) => p.status === 'paid' && p.amountPaise > 0).length
    expect(sum('paid')).toBeGreaterThan(0)
    expect(sum('refunded')).toBeGreaterThan(0)
    // Every payment in this file was made just now, so today, this month and all time agree.
    expect(money).toEqual({
      keptPaise: sum('paid'),
      refundedPaise: sum('refunded'),
      monthPaise: sum('paid'),
      todayPaise: sum('paid'),
      sales,
      salesToday: sales,
      plus: expect.any(Number),
      pro: expect.any(Number),
      lastMonthPaise: 0,
      days: expect.any(Array),
    })
    // Thirty days for the chart, oldest first, ending today (India date); empty days are 0.
    expect(money.days).toHaveLength(30)
    expect(money.days.at(-1)).toEqual({ day: indiaDay(new Date()), paise: sum('paid') })
    expect(money.days[0]).toEqual({ day: indiaDay(new Date(Date.now() - 29 * 86_400_000)), paise: 0 })
    const plans = await api.d1
      .prepare("SELECT plan, COUNT(*) AS n FROM billing_subscriptions WHERE status != 'ended' GROUP BY plan")
      .all<{ plan: string; n: number }>()
    const running = (plan: string) => plans.results.find((p) => p.plan === plan)?.n ?? 0
    expect(money.plus).toBe(running('plus'))
    expect(money.pro).toBe(running('pro'))
    expect(money.plus + money.pro).toBeGreaterThan(0)
  })

  it('a designer sees no money', async () => {
    const body = await json(await designer.get('/v1/admin/overview'))
    expect(body.money).toBeNull()
    expect(body.stats.users).toBeGreaterThan(0)
  })
})
