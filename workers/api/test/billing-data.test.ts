import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { handleExportBatch, type ExportMessage } from '../src/data/export'
import {
  fakeRazorpay,
  json,
  makePage,
  openPayments,
  orderSignature,
  paymentRows,
  subscriptionSignature,
  workspaceOf,
  type Api,
  type Client,
  type FakeRazorpay,
} from './billing-helpers'
import { testApi } from './helpers'

/**
 * Payments in "Your data" (plan 2026-12-03-payments, Task 9): the download holds the receipts and nothing of
 * Razorpay's; deleting an account stops auto-renew first and keeps the receipt rows without the account link.
 */

let api: Api
let rzp: FakeRazorpay
let anu: Client
let ws: { id: string; userId: string }
let queued: ExportMessage[]
let subscriptionId: string

/** A queue batch with one message, as Cloudflare hands it to the consumer. */
function batch(body: ExportMessage) {
  const message = { id: 'm1', timestamp: new Date(), body, attempts: 1, ack: () => {}, retry: () => {} }
  return { queue: 'lme-exports-dev', messages: [message] } as unknown as MessageBatch<ExportMessage>
}

/** Names and one file inside a stored ZIP (central directory). */
function entries(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const end = zip.byteLength - 22
  let at = view.getUint32(end + 16, true)
  const files = new Map<string, string>()
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const len = view.getUint16(at + 28, true)
    const size = view.getUint32(at + 20, true)
    const local = view.getUint32(at + 42, true)
    const name = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + len))
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    files.set(name, new TextDecoder().decode(zip.slice(start, start + size)))
    at += 46 + len + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return files
}

async function download(who: Client) {
  const asked = await json(await who.post('/v1/me/exports'))
  await handleExportBatch(batch(queued.at(-1)!), api.env, { sendEmail: async () => {} })
  const row = (await api.db.select().from(schema.dataExports).all()).find((r) => r.id === asked.export.id)!
  return entries(new Uint8Array(await (await api.r2.get(row.r2Key!))!.arrayBuffer()))
}

beforeAll(async () => {
  rzp = fakeRazorpay()
  api = await testApi({ billingFetch: rzp.fetch })
  queued = []
  api.env.EXPORTS = {
    send: async (m: ExportMessage) => void queued.push(m),
  } as unknown as Queue<ExportMessage>
  await openPayments(api)
  anu = await api.signIn('anu@example.com')
  await makePage(anu, 'Anu')
  ws = await workspaceOf(api, 'anu@example.com')

  // Built for you, paid once (an order)…
  const page = (await api.db.select().from(schema.events).all())[0]!
  await api.db.insert(schema.buildRequests).values({
    id: 'bld_data0000001',
    workspaceId: ws.id,
    eventId: page.id,
    userId: ws.userId,
    details: { occasion: 'wedding', primary: 'Anu', secondary: 'Rahul', date: '2027-02-14' } as never,
  })
  const build = await json(
    await anu.post('/v1/billing/checkout', { item: 'build', buildRequestId: 'bld_data0000001' }),
  )
  if (!build.orderId) throw new Error(`no order: ${JSON.stringify(build)}`)
  const buildPay = rzp.pay(build.orderId, build.amountPaise)
  const paidBuild = await anu.post('/v1/billing/confirm', {
    paymentId: build.paymentId,
    razorpayPaymentId: buildPay,
    razorpayOrderId: build.orderId,
    razorpaySignature: orderSignature(build.orderId, buildPay),
  })
  if (paidBuild.status !== 200) throw new Error(`build not paid: ${JSON.stringify(await paidBuild.json())}`)

  // A payment window that was opened and closed: nothing was paid, so it is nobody's data.
  const closed = await anu.post('/v1/billing/checkout', { item: 'plus', period: 'yearly' })
  if (closed.status !== 200) throw new Error(`no window: ${JSON.stringify(await closed.json())}`)

  // …and Plus monthly, which renews by itself.
  const plan = await json(await anu.post('/v1/billing/checkout', { item: 'plus', period: 'monthly' }))
  subscriptionId = plan.subscriptionId
  const first = rzp.pay(null, 39900)
  const paid = await anu.post('/v1/billing/confirm', {
    paymentId: plan.paymentId,
    razorpayPaymentId: first,
    razorpaySubscriptionId: subscriptionId,
    razorpaySignature: subscriptionSignature(first, subscriptionId),
  })
  if (paid.status !== 200) throw new Error(`plan not paid: ${JSON.stringify(await paid.json())}`)
})
afterAll(() => api.dispose())

describe('the download', () => {
  it('holds each payment: the day, what it was for, the amount and the receipt number', async () => {
    const files = await download(anu)
    expect([...files.keys()]).toContain('payments.json')
    const payments = JSON.parse(files.get('payments.json')!)
    expect(payments).toEqual([
      {
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        what: 'Built for you: our team makes your page',
        amountRupees: 1499,
        receiptNumber: expect.stringMatching(/^LME\//),
        status: 'paid',
      },
      {
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        what: 'Linksmyevent Plus, one month',
        amountRupees: 399,
        receiptNumber: expect.stringMatching(/^LME\//),
        status: 'paid',
      },
    ])
    expect(files.get('README.txt')).toContain('payments.json')
  })

  it('holds nothing of Razorpay’s: no order, payment or subscription id anywhere', async () => {
    const files = await download(anu)
    for (const [name, body] of files) {
      if (name.endsWith('.webp')) continue
      expect(body, name).not.toMatch(/order_T|pay_T|sub_T|rfnd_/)
      // The README names Razorpay as who takes the payment; no data file carries a field of theirs.
      if (name !== 'README.txt') expect(body, name).not.toMatch(/razorpay/i)
    }
  })

  it('has no payments file for someone who never paid', async () => {
    const ravi = await api.signIn('ravi@example.com')
    await makePage(ravi, 'Ravi')
    const files = await download(ravi)
    expect([...files.keys()]).not.toContain('payments.json')
    expect(files.get('README.txt')).not.toContain('payments.json')
  })
})

describe('deleting the account', () => {
  it('stops if Razorpay cannot be told to stop the monthly payment, and nothing is deleted', async () => {
    rzp.state.down = true
    const res = await anu.post('/v1/me/delete', { confirm: 'delete' })
    rzp.state.down = false
    expect(res.status).toBe(502)
    expect((await json(res)).error.code).toBe('delete_failed')
    expect((await api.db.select().from(schema.users).all()).some((u) => u.id === ws.userId)).toBe(true)
    expect((await paymentRows(api)).every((p) => p.workspaceId === ws.id)).toBe(true)
  })

  it('stops auto-renew at Razorpay at once, then deletes the account', async () => {
    const before = rzp.state.cancels.length
    const res = await anu.post('/v1/me/delete', { confirm: 'delete' })
    expect(res.status).toBe(200)
    expect(rzp.state.cancels.slice(before)).toEqual([{ id: subscriptionId, atCycleEnd: false }])
    expect((await api.db.select().from(schema.users).all()).some((u) => u.id === ws.userId)).toBe(false)
    expect(
      await api.d1.prepare('SELECT COUNT(*) AS n FROM billing_subscriptions').first<{ n: number }>(),
    ).toEqual({ n: 0 })
  })

  it('keeps the receipts, without the account link; the unpaid one is gone', async () => {
    const rows = await api.db.select().from(schema.billingPayments).all()
    expect(rows.map((r) => r.status)).toEqual(['paid', 'paid'])
    for (const row of rows) {
      expect(row.workspaceId).toBeNull()
      expect(row.userId).toBeNull()
      expect(row.buildRequestId).toBeNull()
      expect(row.invoiceNumber).toMatch(/^LME\//)
      expect(row.invoice).toMatchObject({ number: row.invoiceNumber, buyerEmail: 'anu@example.com' })
    }
  })

  it('an account that never paid is deleted without a word to Razorpay', async () => {
    const calls = rzp.state.calls.length
    const meera = await api.signIn('meera@example.com')
    await makePage(meera, 'Meera')
    expect((await meera.post('/v1/me/delete', { confirm: 'delete' })).status).toBe(200)
    expect(rzp.state.calls).toHaveLength(calls)
  })
})
