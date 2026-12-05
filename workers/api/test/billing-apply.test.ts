import { MEMORY_LIMITS, PLAN_LIMITS } from '@linksmyevent/content'
import { createPayment, getPayment, type PaymentRow } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { applyPayment } from '../src/billing/apply'
import { invoicePage } from '../src/billing/invoice'
import type { Email } from '../src/email'
import { limitsFor } from '../src/entitlements'
import { syncFreePages } from '../src/free/days'
import {
  captureLogs,
  DAY,
  json,
  kvFailsOnce,
  makePage,
  openPayments,
  paymentRows,
  subscriptionRow,
  workspaceOf,
  workspaceRow,
  type Api,
  type Client,
} from './billing-helpers'
import { testApi } from './helpers'

/** A paid payment becomes a plan (plan 2026-12-03-payments, Task 3). */

let api: Api
let owner: Client
let ws: { id: string; userId: string }
let eventId: string
const sent: Email[] = []
const deps = { sendEmail: async (_e: unknown, mail: Email) => void sent.push(mail) }
const now = new Date('2026-12-04T10:00:00.000Z')

let n = 0
const created = (over: Partial<Parameters<typeof createPayment>[1]> = {}) =>
  createPayment(api.db, {
    workspaceId: ws.id,
    userId: ws.userId,
    kind: 'plan',
    plan: 'plus',
    period: 'yearly',
    amountPaise: 400000,
    listPaise: 400000,
    razorpayOrderId: `order_apply${++n}`,
    ...over,
  })
const apply = (
  payment: PaymentRow,
  razorpayPaymentId: string | null,
  at = now,
  amountPaise = payment.amountPaise,
) => applyPayment(api.env, api.db, deps, { payment, razorpayPaymentId, amountPaise, now: at })
const snapshot = () => api.kv.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')

beforeAll(async () => {
  api = await testApi()
  await openPayments(api)
  owner = await api.signIn('anu@example.com')
  eventId = await makePage(owner, 'Anu')
  ws = await workspaceOf(api, 'anu@example.com')
  expect((await owner.post(`/v1/events/${eventId}/publish`)).status).toBe(200)
})
afterAll(() => api.dispose())

describe('a paid Plus year', () => {
  let payment: PaymentRow

  it('a wrong amount applies nothing, and is logged by our id only', async () => {
    payment = await created()
    const { result, logs } = await captureLogs(() => apply(payment, 'pay_wrong', now, 100))
    expect(result).toBe('amount_mismatch')
    expect(logs).toContain(payment.id)
    expect(logs).not.toMatch(/anu@example\.com|pay_wrong/)
    expect((await workspaceRow(api, ws.id)).planId).toBe('free')
    expect((await getPayment(api.db, payment.id))?.status).toBe('created')
    expect(sent).toHaveLength(0)
  })

  it('starts the plan, writes the receipt and emails it', async () => {
    expect((await snapshot())?.freeUntil).toBeTruthy()
    expect(await apply(payment, 'pay_1')).toBe('applied')
    expect(await workspaceRow(api, ws.id)).toEqual({ planId: 'plus', paidUntil: '2027-12-04T10:00:00.000Z' })
    expect(await subscriptionRow(api, ws.id)).toMatchObject({
      plan: 'plus',
      period: 'yearly',
      status: 'active',
      currentPeriodEnd: '2027-12-04T10:00:00.000Z',
      cancelAtEnd: 0,
    })
    const paid = (await getPayment(api.db, payment.id))!
    expect(paid.status).toBe('paid')
    expect(paid.invoiceNumber).toBe('LME/2026-27/000001')
    expect(paid.invoice).toEqual({
      number: 'LME/2026-27/000001',
      date: now.toISOString(),
      buyerName: paid.invoice!.buyerName,
      buyerEmail: 'anu@example.com',
      line: 'Linksmyevent Plus, one year',
      amountPaise: 400000,
      seller: { name: 'Linksmyevent', address: 'Kochi, Kerala, India' },
    })
    // The live page is a Plus page at once: no badge, no 30 days.
    expect(await snapshot()).toMatchObject({ plan: 'plus', status: 'live' })
    expect((await snapshot())?.freeUntil).toBeUndefined()
    expect(await limitsFor(api.db, ws.id)).toEqual(PLAN_LIMITS.plus)
  })

  it('the email goes to the owner, with the amount and the receipt link and nothing else personal', () => {
    expect(sent).toHaveLength(1)
    const mail = sent[0]!
    expect(mail.to).toBe('anu@example.com')
    expect(mail.subject).toBe('Your Linksmyevent receipt')
    expect(mail.text).toContain('₹4,000')
    expect(mail.text).toContain('LME/2026-27/000001')
    expect(mail.text).toContain(`http://localhost:5173/account/more/plan?receipt=${payment.id}`)
    expect(mail.text).not.toMatch(/anu@example\.com|Anu|pay_1|order_/)
  })

  it('applied again changes nothing: one email, one number, the same end', async () => {
    expect(await apply(payment, 'pay_1', new Date(now.getTime() + DAY))).toBe('already')
    expect(sent).toHaveLength(1)
    expect((await getPayment(api.db, payment.id))?.invoiceNumber).toBe('LME/2026-27/000001')
    expect((await subscriptionRow(api, ws.id))?.currentPeriodEnd).toBe('2027-12-04T10:00:00.000Z')
  })

  it('renewing the same plan 10 days early adds a year to the old end', async () => {
    const renew = await created()
    const early = new Date('2027-11-24T10:00:00.000Z')
    expect(await apply(renew, 'pay_2', early)).toBe('applied')
    expect((await subscriptionRow(api, ws.id))?.currentPeriodEnd).toBe('2028-12-04T10:00:00.000Z')
    expect((await workspaceRow(api, ws.id)).paidUntil).toBe('2028-12-04T10:00:00.000Z')
    expect((await getPayment(api.db, renew.id))?.invoiceNumber).toBe('LME/2027-28/000001')
  })

  it('going up to Pro starts a Pro year from today', async () => {
    const pro = await created({ plan: 'pro', amountPaise: 300000, listPaise: 500000, creditPaise: 200000 })
    const at = new Date('2027-12-01T10:00:00.000Z')
    expect(await apply(pro, 'pay_3', at)).toBe('applied')
    expect(await subscriptionRow(api, ws.id)).toMatchObject({
      plan: 'pro',
      currentPeriodEnd: '2028-12-01T10:00:00.000Z',
    })
    expect((await snapshot())?.plan).toBe('pro')
    expect(await limitsFor(api.db, ws.id)).toEqual(PLAN_LIMITS.pro)
  })

  // The unused days of Plus covered all of Pro: no Razorpay payment, and the switch is never a renewal, so two
  // taps at once cannot add a second free year.
  it('going up with nothing to pay starts a year from today, however often it is applied', async () => {
    const at = new Date('2027-12-02T10:00:00.000Z')
    for (const _ of [1, 2]) {
      const free = await created({ plan: 'pro', amountPaise: 0, listPaise: 500000, creditPaise: 350000 })
      expect(await apply(free, null, at)).toBe('applied')
      expect(await getPayment(api.db, free.id)).toMatchObject({ status: 'paid', razorpayPaymentId: null })
      expect((await subscriptionRow(api, ws.id))?.currentPeriodEnd).toBe('2028-12-02T10:00:00.000Z')
    }
  })

  it('its email says nothing was paid, never "we received ₹0"', () => {
    const mail = sent.at(-1)!
    expect(mail.text).toContain('Nothing to pay: the days of your old plan you had not used covered it.')
    expect(mail.text).not.toContain('We received')
    expect(mail.text).toContain('LME/2027-28/')
  })
})

describe('two answers at the same moment', () => {
  it('one applies, one finds it already done: one period, one receipt number', async () => {
    const other = await api.signIn('meera@example.com')
    await makePage(other, 'Meera')
    const w = await workspaceOf(api, 'meera@example.com')
    const payment = await created({ workspaceId: w.id, userId: w.userId })
    const before = sent.length
    const results = await Promise.all([apply(payment, 'pay_race'), apply(payment, 'pay_race')])
    expect([...results].sort()).toEqual(['already', 'applied'])
    expect((await subscriptionRow(api, w.id))?.currentPeriodEnd).toBe('2027-12-04T10:00:00.000Z')
    const rows = (await paymentRows(api)).filter((p) => p.workspaceId === w.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'paid', razorpayPaymentId: 'pay_race' })
    expect(rows[0]!.invoiceNumber).toMatch(/^LME\/2026-27\/\d{6}$/)
    expect(sent.length - before).toBe(1)
  })

  // Razorpay sends "payment captured" and "order paid" together for every payment (seen on staging,
  // 5 Dec 2026): receipt numbers must still run on with no gaps.
  it('the answer that finds it done uses up no receipt number', async () => {
    const other = await api.signIn('ravi@example.com')
    await makePage(other, 'Ravi')
    const w = await workspaceOf(api, 'ravi@example.com')
    const first = await created({ workspaceId: w.id, userId: w.userId })
    await Promise.all([apply(first, 'pay_gap1'), apply(first, 'pay_gap1'), apply(first, 'pay_gap1')])
    const second = await created({ workspaceId: w.id, userId: w.userId, plan: 'pro', amountPaise: 500000 })
    expect(await apply(second, 'pay_gap2')).toBe('applied')
    const number = async (id: string) => Number((await getPayment(api.db, id))!.invoiceNumber!.slice(-6))
    expect(await number(second.id)).toBe((await number(first.id)) + 1)
  })
})

// The first try wrote the new end, then stopped; the webhook or the daily job tries again (review, 5 Dec 2026).
describe('a try that stops half way, tried again', () => {
  async function account(email: string, name: string) {
    const client = await api.signIn(email)
    const page = await makePage(client, name)
    expect((await client.post(`/v1/events/${page}/publish`)).status).toBe(200)
    const w = await workspaceOf(api, email)
    const plus = await created({ workspaceId: w.id, userId: w.userId })
    expect(await apply(plus, `pay_${name}1`)).toBe('applied')
    return w
  }
  const halfThenAgain = async (payment: PaymentRow, id: string, at: Date) => {
    await expect(
      applyPayment({ ...api.env, KV: kvFailsOnce(api.env.KV) }, api.db, deps, {
        payment,
        razorpayPaymentId: id,
        amountPaise: payment.amountPaise,
        now: at,
      }),
    ).rejects.toThrow('KV down')
    expect((await getPayment(api.db, payment.id))?.status).toBe('created')
    expect(await apply(payment, id, new Date(at.getTime() + DAY))).toBe('applied')
  }

  it('an early renewal adds one year to the old end, not two', async () => {
    const w = await account('kiran@example.com', 'Kiran')
    const renew = await created({ workspaceId: w.id, userId: w.userId })
    await halfThenAgain(renew, 'pay_Kiran2', new Date('2027-11-24T10:00:00.000Z'))
    expect((await subscriptionRow(api, w.id))?.currentPeriodEnd).toBe('2028-12-04T10:00:00.000Z')
    expect((await workspaceRow(api, w.id)).paidUntil).toBe('2028-12-04T10:00:00.000Z')
  })

  it('going up to Pro gives one Pro year, not two', async () => {
    const w = await account('lata@example.com', 'Lata')
    const pro = await created({
      workspaceId: w.id,
      userId: w.userId,
      plan: 'pro',
      amountPaise: 300000,
      listPaise: 500000,
      creditPaise: 200000,
    })
    await halfThenAgain(pro, 'pay_Lata2', new Date('2027-06-01T10:00:00.000Z'))
    expect(await subscriptionRow(api, w.id)).toMatchObject({
      plan: 'pro',
      currentPeriodEnd: '2028-06-02T10:00:00.000Z',
    })
  })
})

describe('Built for you', () => {
  it('a paid request is released to our team, and the plan is not touched', async () => {
    const couple = await api.signIn('built@example.com')
    const res = await couple.post('/v1/builds', {
      occasion: 'wedding',
      primary: 'Diya',
      secondary: 'Arun',
      date: '2027-02-14',
      functions: 'Wedding 14 Feb 10:30 am, Bolgatty Palace, Kochi.',
      about: 'We met at college.',
      design: 'choose',
    })
    const { build } = await json(res)
    const w = await workspaceOf(api, 'built@example.com')
    const payment = await created({
      workspaceId: w.id,
      userId: w.userId,
      kind: 'build',
      plan: null,
      period: null,
      buildRequestId: build.id,
      amountPaise: 149900,
      listPaise: 149900,
    })
    expect(await apply(payment, 'pay_build')).toBe('applied')
    const row = await api.d1
      .prepare('SELECT paid_at AS paidAt FROM build_requests WHERE id = ?')
      .bind(build.id)
      .first<{ paidAt: string | null }>()
    expect(row?.paidAt).toBe(now.toISOString())
    expect(await workspaceRow(api, w.id)).toEqual({ planId: 'free', paidUntil: null })
    expect(await subscriptionRow(api, w.id)).toBeNull()
    expect((await getPayment(api.db, payment.id))?.invoice?.line).toBe(
      'Built for you: our team makes your page',
    )
    expect(sent.at(-1)?.text).toContain('₹1,499')
  })
})

describe('the receipt page', () => {
  const invoice = {
    number: 'LME/2026-27/000001',
    date: '2026-12-04T10:00:00.000Z',
    buyerName: 'Anu <script>alert(1)</script>',
    buyerEmail: 'anu@example.com',
    line: 'Linksmyevent Plus, one year',
    amountPaise: 400000,
    seller: { name: 'Linksmyevent', address: 'Kochi, Kerala, India' },
  }

  it('says Receipt, shows the amount, and has no tax lines', () => {
    const html = invoicePage(invoice)
    expect(html).toContain('<title>Receipt LME/2026-27/000001</title>')
    expect(html).toMatch(/<h1[^>]*>Receipt<\/h1>/)
    expect(html.match(/₹4,000/g)).toHaveLength(2) // the line and the total paid
    expect(html).not.toMatch(/gst|tax/i)
    expect(html).toContain('4 December 2026')
    expect(html).toContain('Kochi, Kerala, India')
  })

  it('a buyer with no name of their own, or their email as name, is shown once by email', () => {
    for (const buyerName of ['', 'anu@example.com']) {
      const html = invoicePage({ ...invoice, buyerName })
      expect(html.match(/anu@example\.com/g)).toHaveLength(1)
    }
    expect(invoicePage(invoice)).toContain('anu@example.com')
  })

  it('escapes every value', () => {
    const html = invoicePage(invoice)
    expect(html).not.toContain('<script>')
    expect(html).toContain('Anu &lt;script&gt;alert(1)&lt;/script&gt;')
  })

  it('shows paise only when there are some', () => {
    expect(invoicePage({ ...invoice, amountPaise: 33450 })).toContain('₹334.50')
  })

  it('a refunded payment says it was refunded, not paid in full', () => {
    const html = invoicePage(invoice, { refunded: true })
    expect(html).toContain('Refunded')
    expect(html).not.toContain('Paid in full')
    expect(invoicePage(invoice)).toContain('Paid in full')
  })

  it('an upgrade shows the full price and what was taken off', () => {
    // Pro ₹4,000 less ₹1,500 of unused Plus days less a ₹499 coupon: ₹2,001 paid.
    const html = invoicePage({ ...invoice, amountPaise: 200100 }, { listPaise: 400000, creditPaise: 150000 })
    expect(html).toContain('₹4,000')
    expect(html).toContain('Unused days of your old plan')
    expect(html).toContain('−₹1,500')
    expect(html).toContain('Offer or coupon')
    expect(html).toContain('−₹499')
    expect(html).toContain('₹2,001')
    // Nothing taken off: no extra lines.
    expect(invoicePage(invoice, { listPaise: 400000, creditPaise: 0 })).not.toContain('Unused days')
  })

  it('an upgrade with nothing to pay shows how, and never says it was paid through Razorpay', () => {
    // Pro ₹5,000 less a ₹1,500 offer less ₹3,500 of unused Plus days: ₹0.
    const html = invoicePage({ ...invoice, amountPaise: 0 }, { listPaise: 500000, creditPaise: 350000 })
    expect(html).toContain('−₹3,500')
    expect(html).toContain('−₹1,500')
    expect(html).toContain('₹0')
    expect(html).toContain('Nothing to pay: the days of your old plan you had not used covered it.')
    expect(html).not.toContain('Paid in full')
  })
})

describe('after a plan: memory mode', () => {
  it('a Free account that had a plan has Free’s limits, but its page is never paused', async () => {
    await api.d1.prepare("UPDATE workspaces SET plan_id = 'free' WHERE id = ?").bind(ws.id).run()
    expect(await limitsFor(api.db, ws.id)).toEqual(MEMORY_LIMITS)
    const result = await syncFreePages(api.env, deps, new Date('2029-01-01T00:00:00Z'))
    expect(result.reminded).toBe(0)
    const snap = await snapshot()
    expect(snap?.plan).toBe('free')
    expect(snap?.freeUntil).toBeUndefined()
    const view = (await json(await owner.get(`/v1/events/${eventId}`))).event
    expect(view.free ?? null).toBeNull()
  })
})
