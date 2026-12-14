import { claimCoupon, createPayment, saveOffer, schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  captureLogs,
  fakeRazorpay,
  json,
  KEY_ID,
  kvFailsOnce,
  makePage,
  openPayments,
  orderSignature,
  paymentRows,
  setFlag,
  subscriptionRow,
  workspaceOf,
  workspaceRow,
  type Api,
  type Client,
  type FakeRazorpay,
} from './billing-helpers'
import { staffClient, testApi } from './helpers'

/** Pay for a year with Razorpay: quote, checkout, confirm (plan 2026-12-03-payments, Task 4). */

let api: Api
let rzp: FakeRazorpay
let owner: Client
let helper: Client
let stranger: Client
let ws: { id: string; userId: string }

const offer = (over: Record<string, unknown> = {}) =>
  saveOffer(
    api.db,
    {
      id: 'ofr_launch',
      name: 'Launch offer',
      barLine: '30% off Plus',
      popupTitle: 'Launch offer',
      popupWords: '',
      popupMediaId: null,
      plusPct: 30,
      proPct: 20,
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2099-01-01T00:00:00.000Z',
      endedAt: null,
      show: { bar: true, popup: false, plans: true },
      ...over,
    } as Parameters<typeof saveOffer>[1],
    'stf_test',
  )
const endOffer = () => api.d1.prepare('DELETE FROM offers').run()
const coupon = (code: string, over: Partial<typeof schema.coupons.$inferInsert> = {}) =>
  api.db.insert(schema.coupons).values({
    id: `cpn_${code.toLowerCase()}`,
    code,
    pct: 50,
    plans: ['plus', 'pro'],
    startsAt: '2026-01-01T00:00:00.000Z',
    endsAt: '2099-01-01T00:00:00.000Z',
    createdBy: 'stf_test',
    ...over,
  })
const couponUsed = async (code: string) =>
  (await api.d1.prepare('SELECT used FROM coupons WHERE code = ?').bind(code).first<{ used: number }>())!.used
const checkout = (who: Client, body: Record<string, unknown> = {}) =>
  who.post('/v1/billing/checkout', { item: 'plus', period: 'yearly', ...body })

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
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
  stranger = await api.signIn('meera@example.com')
  await makePage(stranger, 'Meera')
})
afterAll(() => api.dispose())

describe('while payments are off (as today)', () => {
  it('the account says so and nothing can be bought', async () => {
    const billing = await json(await owner.get('/v1/billing'))
    expect(billing).toMatchObject({ on: false, plan: 'free', canPay: false, invoices: [], memory: false })
    const res = await checkout(owner)
    expect(res.status).toBe(503)
    expect((await json(res)).error).toEqual({ code: 'not_ready', message: 'Payments are not open yet.' })
    expect(rzp.state.calls).toHaveLength(0)
  })

  it('the switch alone is not enough: the keys must be there too', async () => {
    await setFlag(api, 'payments_on', true)
    expect((await json(await owner.get('/v1/billing'))).on).toBe(false)
    expect((await checkout(owner)).status).toBe(503)
    await setFlag(api, 'payments_on', false)
  })
})

describe('with payments on', () => {
  beforeAll(() => openPayments(api))

  it('Plan and billing shows the plan and the prices, worked out on the server', async () => {
    const billing = await json(await owner.get('/v1/billing'))
    expect(billing).toMatchObject({
      on: true,
      plan: 'free',
      period: null,
      status: null,
      canPay: true,
      memory: false,
      offer: null,
      invoices: [],
      prices: {
        plus: { monthly: 39900, yearly: 39900, yearlyNow: 39900 },
        pro: { monthly: 49900, yearly: 500000, yearlyNow: 500000 },
        build: { list: 149900, now: 149900 },
      },
    })
  })

  // Owner, 14 Dec 2026: staff can close Pro (its photo album costs storage), without touching who has it.
  it('Pro can be closed: it is not offered and cannot be bought, and Plus still can', async () => {
    expect((await json(await owner.get('/v1/billing'))).pro).toBe(true)
    await setFlag(api, 'pro_closed', true)
    try {
      expect((await json(await owner.get('/v1/billing'))).pro).toBe(false)
      const before = (await paymentRows(api)).length
      const res = await checkout(owner, { item: 'pro' })
      expect(res.status).toBe(409)
      expect((await json(res)).error).toEqual({ code: 'pro_closed', message: 'Pro isn’t offered right now.' })
      expect(await paymentRows(api)).toHaveLength(before)
      expect(rzp.state.orders).toHaveLength(0)
    } finally {
      await setFlag(api, 'pro_closed', false)
    }
  })

  it('a helper reads the plan of the account they help, and cannot pay or see receipts', async () => {
    const billing = await json(await helper.get(`/v1/billing?workspace=${ws.id}`))
    expect(billing).toMatchObject({ on: true, plan: 'free', canPay: false, invoices: [] })
    for (const res of [
      await checkout(helper, { workspace: ws.id }),
      await helper.post('/v1/billing/confirm', {
        workspace: ws.id,
        paymentId: 'bpy_x',
        razorpayPaymentId: 'pay_x',
        razorpaySignature: 'x',
      }),
    ]) {
      expect(res.status).toBe(403)
      expect((await json(res)).error).toEqual({
        code: 'owner_only',
        message: 'Only the account owner can pay.',
      })
    }
    // Someone who is not in the account at all cannot even read it.
    expect((await stranger.get(`/v1/billing?workspace=${ws.id}`)).status).toBe(404)
    expect(rzp.state.orders).toHaveLength(0)
  })

  it('the browser never sends a price', async () => {
    const res = await checkout(owner, { amountPaise: 100, payPaise: 100 })
    expect(res.status).toBe(200)
    expect(rzp.state.orders.at(-1)?.amount).toBe(39900)
  })

  it('checkout makes an order for the full price and a payment that waits', async () => {
    const before = rzp.state.orders.length
    const res = await checkout(owner)
    expect(res.status).toBe(200)
    const body = await json(res)
    const order = rzp.state.orders.at(-1)!
    expect(rzp.state.orders).toHaveLength(before + 1)
    expect(order).toMatchObject({ amount: 39900, currency: 'INR', receipt: body.paymentId })
    expect(order.notes).toEqual({ payment: body.paymentId })
    expect(body).toEqual({
      paymentId: expect.stringMatching(/^bpy_/),
      keyId: KEY_ID,
      orderId: order.id,
      amountPaise: 39900,
      name: 'Linksmyevent',
      description: 'Linksmyevent Plus, one year',
      prefill: { email: 'anu@example.com' },
    })
    const row = (await paymentRows(api)).find((p) => p.id === body.paymentId)!
    expect(row).toMatchObject({ status: 'created', amountPaise: 39900, plan: 'plus', period: 'yearly' })
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
  })

  it('a running offer comes off, and the quote says the same as the checkout', async () => {
    await offer()
    const quote = await json(await owner.post('/v1/billing/quote', { item: 'plus', period: 'yearly' }))
    expect(quote).toEqual({
      listPaise: 39900,
      payPaise: 27900,
      offPaise: 12000,
      creditPaise: 0,
      from: 'offer',
    })
    expect((await json(await checkout(owner))).amountPaise).toBe(27900)
    expect(rzp.state.orders.at(-1)?.amount).toBe(27900)
    const billing = await json(await owner.get('/v1/billing'))
    expect(billing.offer).toEqual({ name: 'Launch offer', endsAt: '2099-01-01T00:00:00.000Z' })
    expect(billing.prices.plus.yearlyNow).toBe(27900)
    expect(billing.prices.pro.yearlyNow).toBe(400000)
    // Monthly is always the full price.
    expect(billing.prices.plus.monthly).toBe(39900)
  })

  it('a bigger coupon wins over the offer and is claimed; a smaller one is not used up', async () => {
    await coupon('HALF50')
    await coupon('TINY', { pct: null, offPaise: 5000 })
    const quote = await json(
      await owner.post('/v1/billing/quote', { item: 'plus', period: 'yearly', coupon: 'half50' }),
    )
    expect(quote).toMatchObject({ payPaise: 20000, offPaise: 19900, from: 'coupon' })
    expect(await couponUsed('HALF50')).toBe(0) // a quote takes nothing

    const small = await json(await checkout(owner, { coupon: 'TINY' }))
    expect(small.amountPaise).toBe(27900)
    expect(await couponUsed('TINY')).toBe(0)

    const res = await json(await checkout(owner, { coupon: ' half50 ' }))
    expect(res.amountPaise).toBe(20000)
    expect(rzp.state.orders.at(-1)?.amount).toBe(20000)
    expect(await couponUsed('HALF50')).toBe(1)
    expect((await paymentRows(api)).find((p) => p.id === res.paymentId)?.couponId).toBe('cpn_half50')
    await endOffer()
  })

  it('closing the payment window and trying again with the same code works, and takes one use', async () => {
    // HALF50 is held by the payment above, which was never paid.
    const again = await checkout(owner, { coupon: 'HALF50' })
    expect(again.status).toBe(200)
    expect((await json(again)).amountPaise).toBe(20000)
    expect(await couponUsed('HALF50')).toBe(1)
    const quote = await json(
      await owner.post('/v1/billing/quote', { item: 'plus', period: 'yearly', coupon: 'HALF50' }),
    )
    expect(quote).toMatchObject({ payPaise: 20000, from: 'coupon' })
    expect(quote.couponError).toBeUndefined()
  })

  it('coupon problems are said in plain words', async () => {
    // A code this account has paid with once.
    await coupon('ONCE50')
    const paid = await createPayment(api.db, {
      workspaceId: ws.id,
      userId: ws.userId,
      kind: 'plan',
      plan: 'plus',
      period: 'yearly',
      buildRequestId: null,
      amountPaise: 20000,
      listPaise: 39900,
      couponId: 'cpn_once50',
      offerId: null,
      creditPaise: 0,
    })
    expect(await claimCoupon(api.db, 'cpn_once50', ws.id, paid.id)).toBe(true)
    await api.d1.prepare("UPDATE billing_payments SET status = 'paid' WHERE id = ?").bind(paid.id).run()
    await coupon('OLDONE', { endsAt: '2026-02-01T00:00:00.000Z' })
    await coupon('STOPPED', { endedAt: '2026-06-01T00:00:00.000Z' })
    await coupon('BUILDONLY', { plans: ['build'] })
    await coupon('GONE', { maxUses: 1, used: 1 })
    const cases: [string, string, string][] = [
      ['NOSUCH', 'coupon_unknown', 'We don’t know that code.'],
      ['OLDONE', 'coupon_ended', 'That code has ended.'],
      ['STOPPED', 'coupon_ended', 'That code has ended.'],
      ['GONE', 'coupon_ended', 'That code has ended.'],
      ['ONCE50', 'coupon_used', 'You have already used that code.'],
      ['BUILDONLY', 'coupon_not_for', 'That code is not for this.'],
    ]
    for (const [code, error, message] of cases) {
      const res = await checkout(owner, { coupon: code })
      expect(res.status, code).toBe(400)
      expect((await json(res)).error).toEqual({ code: error, message })
      // The quote says the same thing, with the full price, so the screen can show both.
      const quote = await json(
        await owner.post('/v1/billing/quote', { item: 'plus', period: 'yearly', coupon: code }),
      )
      expect(quote).toMatchObject({ payPaise: 39900, couponError: { code: error, message } })
    }
  })

  it('Razorpay down: a plain message, no claimed coupon, no half-made payment, and trying again works', async () => {
    await coupon('RETRY10', { pct: 10 })
    const before = (await paymentRows(api)).length
    rzp.state.down = true
    const { result: res, logs } = await captureLogs(() => checkout(owner, { coupon: 'RETRY10' }))
    expect(res.status).toBe(502)
    expect((await json(res)).error).toEqual({
      code: 'try_again',
      message: 'We could not reach the payment window. Please try again.',
    })
    expect(logs).not.toMatch(/4111|gateway down|anu@example\.com/)
    expect(await couponUsed('RETRY10')).toBe(0)
    expect(await paymentRows(api)).toHaveLength(before)
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    rzp.state.down = false
    const again = await checkout(owner, { coupon: 'RETRY10' })
    expect(again.status).toBe(200)
    expect((await json(again)).amountPaise).toBe(35900)
  })

  it('bad requests are refused in plain words', async () => {
    expect((await checkout(owner, { item: 'business' })).status).toBe(400)
    expect((await checkout(owner, { period: 'weekly' })).status).toBe(400)
    expect((await owner.post('/v1/billing/quote', {})).status).toBe(400)
  })

  describe('confirm: the checkout window’s answer', () => {
    let paymentId: string
    let orderId: string
    let razorpayPaymentId: string

    beforeAll(async () => {
      const body = await json(await checkout(owner))
      paymentId = body.paymentId
      orderId = body.orderId
      razorpayPaymentId = rzp.pay(orderId, 39900)
    })

    it('a wrong signature changes nothing', async () => {
      const { result: res, logs } = await captureLogs(() =>
        owner.post('/v1/billing/confirm', {
          paymentId,
          razorpayPaymentId,
          razorpaySignature: orderSignature('order_other', razorpayPaymentId),
        }),
      )
      expect(res.status).toBe(400)
      expect((await json(res)).error.code).toBe('bad_signature')
      expect((await workspaceRow(api, ws.id)).planId).toBe('free')
      expect(logs).not.toContain(orderSignature('order_other', razorpayPaymentId))
    })

    it('another account cannot confirm it', async () => {
      const res = await stranger.post('/v1/billing/confirm', {
        paymentId,
        razorpayPaymentId,
        razorpaySignature: orderSignature(orderId, razorpayPaymentId),
      })
      expect(res.status).toBe(404)
      expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    })

    it('a payment Razorpay does not show as paid for this order is not taken', async () => {
      const unpaid = rzp.pay(orderId, 39900, 'failed')
      const res = await owner.post('/v1/billing/confirm', {
        paymentId,
        razorpayPaymentId: unpaid,
        razorpaySignature: orderSignature(orderId, unpaid),
      })
      expect(res.status).toBe(400)
      expect((await json(res)).error.code).toBe('not_paid')
      const elsewhere = rzp.pay('order_someone_elses', 39900)
      const res2 = await owner.post('/v1/billing/confirm', {
        paymentId,
        razorpayPaymentId: elsewhere,
        razorpaySignature: orderSignature(orderId, elsewhere),
      })
      expect(res2.status).toBe(400)
      expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    })

    it('a good signature starts Plus', async () => {
      const { result: res, logs } = await captureLogs(() =>
        owner.post('/v1/billing/confirm', {
          paymentId,
          razorpayPaymentId,
          razorpaySignature: orderSignature(orderId, razorpayPaymentId),
        }),
      )
      expect(res.status).toBe(200)
      expect(await json(res)).toEqual({ plan: 'plus' })
      expect((await workspaceRow(api, ws.id)).planId).toBe('plus')
      expect((await subscriptionRow(api, ws.id))?.status).toBe('active')
      expect(logs).not.toMatch(/anu@example\.com|someone@upi|payer@example\.com/)
      expect(logs).not.toContain(orderSignature(orderId, razorpayPaymentId))
      expect(api.outbox.at(-1)?.subject).toBe('Your Linksmyevent receipt')
    })

    it('confirming again answers the same and changes nothing', async () => {
      const mails = api.outbox.length
      const end = (await subscriptionRow(api, ws.id))?.currentPeriodEnd
      const res = await owner.post('/v1/billing/confirm', {
        paymentId,
        razorpayPaymentId,
        razorpaySignature: orderSignature(orderId, razorpayPaymentId),
      })
      expect(res.status).toBe(200)
      expect(await json(res)).toEqual({ plan: 'plus' })
      expect((await subscriptionRow(api, ws.id))?.currentPeriodEnd).toBe(end)
      expect(api.outbox).toHaveLength(mails)
    })

    it('the screen shows the plan, the end date and the receipt', async () => {
      const billing = await json(await owner.get('/v1/billing'))
      expect(billing).toMatchObject({ plan: 'plus', period: 'yearly', status: 'active', cancelAtEnd: false })
      expect(billing.endsOn).toBe((await subscriptionRow(api, ws.id))?.currentPeriodEnd)
      expect(billing.renewsOn).toBeUndefined()
      expect(billing.invoices).toEqual([
        {
          id: paymentId,
          number: expect.stringMatching(/^LME\/\d{4}-\d{2}\/000001$/),
          date: expect.any(String),
          line: 'Linksmyevent Plus, one year',
          amountPaise: 39900,
          refunded: false,
        },
      ])
      // The helper still sees the plan, and still no receipts.
      const theirs = await json(await helper.get(`/v1/billing?workspace=${ws.id}`))
      expect(theirs).toMatchObject({ plan: 'plus', canPay: false, invoices: [] })
    })

    it('the receipt opens as a page for the owner only', async () => {
      const res = await owner.get(`/v1/billing/invoices/${paymentId}`)
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toContain('text/html')
      expect(res.headers.get('cache-control')).toBe('private, no-store')
      expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; style-src 'unsafe-inline'")
      const html = await res.text()
      expect(html).toContain('Receipt')
      expect(html).toContain('LME/')
      expect(html).toContain('₹399')
      expect((await stranger.get(`/v1/billing/invoices/${paymentId}`)).status).toBe(404)
      expect((await helper.get(`/v1/billing/invoices/${paymentId}`)).status).toBe(404)
      expect((await owner.get('/v1/billing/invoices/bpy_none')).status).toBe(404)
    })

    it('buying the plan you have is refused until its last 30 days', async () => {
      const res = await checkout(owner)
      expect(res.status).toBe(409)
      const { error } = await json(res)
      expect(error.code).toBe('have_it')
      expect(error.message).toMatch(/^You already have Plus until \d{1,2} [A-Z][a-z]+ \d{4}\.$/)
      // 29 days before the end, renewing is open.
      const soon = new Date(Date.now() + 29 * 24 * 60 * 60 * 1000).toISOString()
      await api.d1
        .prepare('UPDATE billing_subscriptions SET current_period_end = ? WHERE workspace_id = ?')
        .bind(soon, ws.id)
        .run()
      expect((await checkout(owner)).status).toBe(200)
    })

    it('going up to Pro takes the unused days of Plus off the price', async () => {
      const end = new Date(Date.now() + 200 * 24 * 60 * 60 * 1000).toISOString()
      await api.d1
        .prepare('UPDATE billing_subscriptions SET current_period_end = ? WHERE workspace_id = ?')
        .bind(end, ws.id)
        .run()
      const quote = await json(await owner.post('/v1/billing/quote', { item: 'pro', period: 'yearly' }))
      expect(quote.listPaise).toBe(500000)
      expect(quote.creditPaise).toBeGreaterThan(39000)
      expect(quote.creditPaise).toBeLessThanOrEqual(39900)
      expect(quote.creditPaise % 100).toBe(0)
      expect(quote.payPaise).toBe(500000 - quote.creditPaise)
      const body = await json(await checkout(owner, { item: 'pro' }))
      expect(body.amountPaise).toBe(quote.payPaise)
      expect(body.description).toBe('Linksmyevent Pro, one year')
    })

    // Found on staging (5 Dec 2026): an offer that started after Plus was paid brought Pro below what was
    // left of Plus, and the card said "₹1 for one year". With Plus at ₹399 a year (owner, 14 Dec 2026) only
    // a very large offer does that, so the test saves one straight to the database.
    it('when the unused days of Plus cover Pro, going up costs nothing and opens no payment window', async () => {
      await endOffer()
      await offer({ proPct: 96 })
      const quote = await json(await owner.post('/v1/billing/quote', { item: 'pro', period: 'yearly' }))
      expect(quote).toEqual({
        listPaise: 500000,
        payPaise: 0,
        offPaise: 480000,
        creditPaise: 20000,
        from: 'offer',
      })
      // A code changes nothing here, so it is not used up: it stays for another day.
      await coupon('PRO60', { pct: 60, plans: ['pro'] })
      const coded = await json(
        await owner.post('/v1/billing/quote', { item: 'pro', period: 'yearly', coupon: 'PRO60' }),
      )
      expect(coded).toEqual(quote)
      const orders = rzp.state.orders.length
      const res = await checkout(owner, { item: 'pro', coupon: 'PRO60' })
      expect(res.status).toBe(200)
      const body = await json(res)
      expect(body).toEqual({ paymentId: expect.stringMatching(/^bpy_/), amountPaise: 0, plan: 'pro' })
      expect(await couponUsed('PRO60')).toBe(0)
      expect((await paymentRows(api)).find((p) => p.id === body.paymentId)?.couponId).toBeNull()
      expect(rzp.state.orders).toHaveLength(orders)
      const billing = await json(await owner.get('/v1/billing'))
      expect(billing.plan).toBe('pro')
      expect(billing.invoices[0]).toMatchObject({ id: body.paymentId, amountPaise: 0 })
      // Going up again is refused: Pro is there. (Undoing it is admin's: admin-billing.test.ts.)
      expect((await checkout(owner, { item: 'pro' })).status).toBe(409)
      await endOffer()
    })

    // The switch stopped half way (the daily job finishes it): the couple is told in words about their plan,
    // never about a payment window that was not opened.
    it('a switch with nothing to pay that fails says so plainly, and that nothing was charged', async () => {
      const ravi = await api.signIn('ravi@example.com')
      const page = await makePage(ravi, 'Ravi')
      expect((await ravi.post(`/v1/events/${page}/publish`)).status).toBe(200)
      const plus = await json(await checkout(ravi))
      const paid = rzp.pay(plus.orderId, plus.amountPaise)
      const confirmed = await ravi.post('/v1/billing/confirm', {
        paymentId: plus.paymentId,
        razorpayPaymentId: paid,
        razorpaySignature: orderSignature(plus.orderId, paid),
      })
      expect(confirmed.status).toBe(200)
      await offer({ proPct: 96 })
      const kv = api.env.KV
      api.env.KV = kvFailsOnce(kv)
      const { result: res, logs } = await captureLogs(() => checkout(ravi, { item: 'pro' }))
      api.env.KV = kv
      await endOffer()
      expect(res.status).toBe(502)
      expect((await json(res)).error).toEqual({
        code: 'try_again',
        message:
          'Something went wrong while switching your plan. Nothing was charged. Please try again in a minute.',
      })
      expect(logs).not.toMatch(/ravi@example\.com/)
    })
  })

  describe('Built for you is paid at checkout', () => {
    let buildId: string
    let builder: Client

    beforeAll(async () => {
      builder = await staffClient(api, 'dee@linksmyevent.com', 'designer')
      const res = await stranger.post('/v1/builds', {
        occasion: 'wedding',
        primary: 'Meera',
        secondary: 'Arjun',
        date: '2027-03-10',
        functions: 'Wedding 10 March 10:30 am, Bolgatty Palace, Kochi.',
        about: 'We met at work.',
        design: 'choose',
      })
      buildId = (await json(res)).build.id
    })

    it('our team’s queue does not show a request until it is paid', async () => {
      expect((await json(await builder.get('/v1/admin/builds'))).builds).toEqual([])
      expect((await builder.post(`/v1/admin/builds/${buildId}/start`)).status).toBe(404)
    })

    it('only the person who asked can pay for it, at ₹1,499', async () => {
      expect(
        (await checkout(owner, { item: 'build', period: undefined, buildRequestId: buildId })).status,
      ).toBe(404)
      const res = await stranger.post('/v1/billing/checkout', { item: 'build', buildRequestId: buildId })
      expect(res.status).toBe(200)
      const body = await json(res)
      expect(body.amountPaise).toBe(149900)
      expect(body.description).toBe('Built for you: our team makes your page')
      const paid = rzp.pay(body.orderId, 149900)
      const done = await stranger.post('/v1/billing/confirm', {
        paymentId: body.paymentId,
        razorpayPaymentId: paid,
        razorpaySignature: orderSignature(body.orderId, paid),
      })
      expect(done.status).toBe(200)
      expect(await json(done)).toEqual({ plan: 'free' })
      const { builds } = await json(await builder.get('/v1/admin/builds'))
      expect(builds).toHaveLength(1)
      expect(builds[0]).toMatchObject({ id: buildId, paid: true })
      // Paying twice for the same request is refused.
      const again = await stranger.post('/v1/billing/checkout', { item: 'build', buildRequestId: buildId })
      expect(again.status).toBe(409)
      expect((await json(again)).error.code).toBe('have_it')
    })

    it('with payments off the queue shows every request, as today', async () => {
      await api.d1.prepare('UPDATE build_requests SET paid_at = NULL').run()
      await setFlag(api, 'payments_on', false)
      expect((await json(await builder.get('/v1/admin/builds'))).builds).toHaveLength(1)
      await setFlag(api, 'payments_on', true)
    })
  })

  it('starting a payment is rate limited per account', async () => {
    const keys: string[] = []
    api.env.BILLING_LIMITER = {
      limit: async ({ key }) => {
        keys.push(key)
        return { success: false }
      },
    }
    const res = await checkout(stranger)
    expect(res.status).toBe(429)
    expect((await json(res)).error.code).toBe('slow_down')
    expect(keys).toEqual([(await workspaceOf(api, 'meera@example.com')).id])
    delete api.env.BILLING_LIMITER
  })
})
