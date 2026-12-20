import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  claimCoupon,
  claimWebhook,
  createPayment,
  ensurePersonalWorkspace,
  getPayment,
  getPaymentByOrder,
  getPaymentByRazorpayPayment,
  getSubscription,
  getSubscriptionByRazorpayId,
  markPaid,
  revertPaid,
  setInvoice,
  nextInvoiceNumber,
  releaseCoupon,
  schema,
  upsertSubscription,
  webhookDone,
  type DB,
} from '../src'
import { createTestD1 } from '../src/testing'

/** Payment tables (plan 2026-12-03-payments, Task 2). */

let db: DB
let d1: D1Database
let dispose: () => Promise<void>
let wsA: string
let wsB: string

const invoice = (number: string) => ({
  number,
  date: '2026-12-04T10:00:00.000Z',
  buyerName: 'Anu',
  buyerEmail: 'anu@example.com',
  line: 'Plus, one year',
  amountPaise: 400000,
  seller: { name: 'Linksmyevent', address: 'Kochi' },
})

beforeAll(async () => {
  const t = await createTestD1()
  db = t.db
  d1 = t.d1
  dispose = t.dispose
  await db.insert(schema.users).values([
    { id: 'usr_a', email: 'a@example.com', name: 'A' },
    { id: 'usr_b', email: 'b@example.com', name: 'B' },
  ])
  wsA = await ensurePersonalWorkspace(db, { id: 'usr_a' })
  wsB = await ensurePersonalWorkspace(db, { id: 'usr_b' })
})
afterAll(() => dispose())

describe('receipt numbers', () => {
  it('follow India’s financial year, which turns on 1 April', async () => {
    expect(await nextInvoiceNumber(db, new Date('2027-03-31T18:29:00Z'))).toBe('LME/2026-27/000001')
    expect(await nextInvoiceNumber(db, new Date('2027-03-31T18:31:00Z'))).toBe('LME/2027-28/000001')
  })

  it('never repeat, even when 20 are asked for at once', async () => {
    const at = new Date('2030-06-01T00:00:00Z')
    const numbers = await Promise.all(Array.from({ length: 20 }, () => nextInvoiceNumber(db, at)))
    expect(new Set(numbers).size).toBe(20)
    expect([...numbers].sort()).toEqual(
      Array.from({ length: 20 }, (_, i) => `LME/2030-31/${String(i + 1).padStart(6, '0')}`),
    )
  })
})

describe('payments', () => {
  it('are found by our id, the order and Razorpay’s payment id', async () => {
    const p = await createPayment(db, {
      workspaceId: wsA,
      userId: 'usr_a',
      kind: 'plan',
      plan: 'plus',
      period: 'yearly',
      amountPaise: 400000,
      listPaise: 400000,
      razorpayOrderId: 'order_1',
    })
    expect(p.id).toMatch(/^bpy_/)
    expect(p.status).toBe('created')
    expect((await getPayment(db, p.id))?.id).toBe(p.id)
    expect((await getPaymentByOrder(db, 'order_1'))?.id).toBe(p.id)
    expect(await getPaymentByOrder(db, 'order_none')).toBeUndefined()
    expect(await getPaymentByRazorpayPayment(db, 'pay_1')).toBeUndefined()
  })

  it('are marked paid once: true for the call that changed it, false after', async () => {
    const p = (await getPaymentByOrder(db, 'order_1'))!
    const paidAt = new Date('2026-12-04T10:00:00Z')
    const paid = { razorpayPaymentId: 'pay_1', paidAt }
    expect(await markPaid(db, p.id, paid)).toBe(true)
    expect(await markPaid(db, p.id, paid)).toBe(false)
    await setInvoice(db, p.id, {
      invoiceNumber: 'LME/2026-27/000777',
      invoice: invoice('LME/2026-27/000777'),
    })
    const after = (await getPaymentByRazorpayPayment(db, 'pay_1'))!
    expect(after.status).toBe('paid')
    expect(after.invoiceNumber).toBe('LME/2026-27/000777')
    expect(after.invoice?.buyerName).toBe('Anu')
    expect(after.paidAt?.toISOString()).toBe(paidAt.toISOString())
  })

  it('one Razorpay payment never pays two of our payments', async () => {
    const other = await createPayment(db, {
      workspaceId: wsB,
      userId: 'usr_b',
      kind: 'plan',
      plan: 'plus',
      period: 'yearly',
      amountPaise: 400000,
      listPaise: 400000,
      razorpayOrderId: 'order_2',
    })
    expect(await markPaid(db, other.id, { razorpayPaymentId: 'pay_1', paidAt: new Date() })).toBe(false)
    expect((await getPayment(db, other.id))?.status).toBe('created')
  })

  it('put back to waiting, a payment keeps its receipt number for the next try, not its receipt', async () => {
    const p = (await getPaymentByOrder(db, 'order_1'))!
    await revertPaid(db, p.id)
    const back = (await getPayment(db, p.id))!
    expect(back).toMatchObject({ status: 'created', razorpayPaymentId: null, invoice: null })
    expect(back.invoiceNumber).toBe('LME/2026-27/000777')
    expect(await markPaid(db, p.id, { razorpayPaymentId: 'pay_1', paidAt: new Date() })).toBe(true)
  })
})

describe('the plan period', () => {
  it('is one row per account, written again on each change', async () => {
    expect(await getSubscription(db, wsA)).toBeUndefined()
    await upsertSubscription(db, {
      workspaceId: wsA,
      plan: 'plus',
      period: 'monthly',
      status: 'active',
      currentPeriodEnd: '2027-01-04T10:00:00.000Z',
      razorpaySubscriptionId: 'sub_1',
    })
    const first = (await getSubscription(db, wsA))!
    expect(first.id).toMatch(/^bsb_/)
    expect(first.cancelAtEnd).toBe(false)
    await upsertSubscription(db, {
      workspaceId: wsA,
      plan: 'plus',
      period: 'monthly',
      status: 'past_due',
      currentPeriodEnd: '2027-02-04T10:00:00.000Z',
      razorpaySubscriptionId: 'sub_1',
      graceUntil: '2027-02-11T10:00:00.000Z',
    })
    const second = (await getSubscriptionByRazorpayId(db, 'sub_1'))!
    expect(second.id).toBe(first.id)
    expect(second).toMatchObject({ plan: 'plus', status: 'past_due', graceUntil: '2027-02-11T10:00:00.000Z' })
    expect(await getSubscriptionByRazorpayId(db, 'sub_other')).toBeUndefined()
  })
})

describe('coupons', () => {
  const coupon = (id: string, maxUses: number | null) =>
    db.insert(schema.coupons).values({
      id,
      code: id.toUpperCase().replace('_', ''),
      pct: 50,
      plans: ['plus'],
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2028-01-01T00:00:00.000Z',
      maxUses,
      createdBy: 'stf_1',
    })
  const state = async (id: string) => ({
    used: (await d1.prepare('SELECT used FROM coupons WHERE id = ?').bind(id).first<{ used: number }>())!
      .used,
    uses: (
      await d1.prepare('SELECT workspace_id FROM coupon_uses WHERE coupon_id = ?').bind(id).all<{
        workspace_id: string
      }>()
    ).results.map((r) => r.workspace_id),
  })

  it('with one use left, two accounts at the same moment: one gets it', async () => {
    await coupon('cpn_one', 1)
    const got = await Promise.all([
      claimCoupon(db, 'cpn_one', wsA, 'bpy_a'),
      claimCoupon(db, 'cpn_one', wsB, 'bpy_b'),
    ])
    expect(got.filter(Boolean)).toHaveLength(1)
    const s = await state('cpn_one')
    expect(s.used).toBe(1)
    expect(s.uses).toEqual([got[0] ? wsA : wsB])
  })

  it('the same account cannot use a code twice', async () => {
    await coupon('cpn_many', null)
    expect(await claimCoupon(db, 'cpn_many', wsA, 'bpy_c')).toBe(true)
    expect(await claimCoupon(db, 'cpn_many', wsA, 'bpy_d')).toBe(false)
    expect(await state('cpn_many')).toEqual({ used: 1, uses: [wsA] })
  })

  it('a code our team ended is not given', async () => {
    await coupon('cpn_ended', null)
    await d1.prepare("UPDATE coupons SET ended_at = '2026-06-01T00:00:00.000Z' WHERE id = 'cpn_ended'").run()
    expect(await claimCoupon(db, 'cpn_ended', wsB, 'bpy_e')).toBe(false)
    expect((await state('cpn_ended')).uses).toEqual([])
  })

  it('a use is given back when the payment is never made', async () => {
    await releaseCoupon(db, 'cpn_many', wsA)
    expect(await state('cpn_many')).toEqual({ used: 0, uses: [] })
    // Giving back what was never taken changes nothing.
    await releaseCoupon(db, 'cpn_many', wsA)
    expect((await state('cpn_many')).used).toBe(0)
    expect(await claimCoupon(db, 'cpn_many', wsA, 'bpy_f')).toBe(true)
  })
})

describe('webhooks', () => {
  it('are claimed until done, then never again', async () => {
    expect(await claimWebhook(db, 'evt_rzp_1', 'payment.captured')).toBe(true)
    // Not done yet (the first try failed half way): Razorpay's retry may do the work.
    expect(await claimWebhook(db, 'evt_rzp_1', 'payment.captured')).toBe(true)
    await webhookDone(db, 'evt_rzp_1')
    expect(await claimWebhook(db, 'evt_rzp_1', 'payment.captured')).toBe(false)
    const rows = (await d1.prepare('SELECT * FROM webhook_events').all()).results
    expect(rows).toHaveLength(1)
    expect(Object.keys(rows[0]!).sort()).toEqual(['done', 'id', 'received_at', 'type'])
  })
})
