import { createHmac } from 'node:crypto'
import { vi } from 'vitest'
import type { testApi } from './helpers'

/** Shared by the payment tests (plan 2026-12-03-payments). Razorpay is always a fake: nothing leaves the test. */

export type Api = Awaited<ReturnType<typeof testApi>>
export type Client = Awaited<ReturnType<Api['signIn']>>
export const json = async (res: Response) => (await res.json()) as any
export const DAY = 24 * 60 * 60 * 1000

export const KEY_ID = 'rzp_test_key123'
export const KEY_SECRET = 'test-key-secret'
export const WEBHOOK_SECRET = 'test-webhook-secret'
export const hmac = (text: string, secret: string) => createHmac('sha256', secret).update(text).digest('hex')

/** Gives the test API Razorpay test keys and turns payments on (limits on too, as when payments are open). */
export async function openPayments(api: Api, { betaUnlimited = false } = {}) {
  Object.assign(api.env, {
    RAZORPAY_KEY_ID: KEY_ID,
    RAZORPAY_KEY_SECRET: KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
    RAZORPAY_PLAN_PLUS_MONTHLY: 'plan_plusmonthly01',
    RAZORPAY_PLAN_PRO_MONTHLY: 'plan_promonthly001',
    BILLING_SELLER: JSON.stringify({ name: 'Linksmyevent', address: 'Kochi, Kerala, India' }),
  })
  await setFlag(api, 'payments_on', true)
  await setFlag(api, 'beta_unlimited', betaUnlimited)
}

export async function setFlag(api: Api, key: string, enabled: boolean) {
  await api.d1
    .prepare(
      "INSERT INTO feature_flags (key, enabled, rules) VALUES (?1, ?2, '{}') ON CONFLICT(key) DO UPDATE SET enabled = ?2",
    )
    .bind(key, enabled ? 1 : 0)
    .run()
}

interface FakeOrder {
  id: string
  amount: number
  receipt: string
  notes: { payment: string }
}
interface FakePayment {
  id: string
  status: string
  amount: number
  order_id: string | null
}

/** A stand-in for api.razorpay.com: remembers what was asked, answers like Razorpay, and can be "down". */
export function fakeRazorpay() {
  const state = {
    down: false,
    calls: [] as { method: string; path: string; body: any }[],
    orders: [] as FakeOrder[],
    subscriptions: [] as { id: string; plan_id: string; total_count: number; notes: { payment: string } }[],
    cancels: [] as { id: string; atCycleEnd: boolean }[],
    refunds: [] as { paymentId: string; amount: number }[],
    payments: new Map<string, FakePayment>(),
  }
  let n = 0
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    if (url.hostname !== 'api.razorpay.com') throw new Error(`unexpected host ${url.hostname}`)
    const path = url.pathname.replace('/v1', '')
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    state.calls.push({ method, path, body })
    if (state.down)
      return new Response(JSON.stringify({ error: { description: 'gateway down: card 4111' } }), {
        status: 502,
      })
    const ok = (data: unknown) => new Response(JSON.stringify(data), { status: 200 })
    let m: RegExpMatchArray | null
    if (method === 'POST' && path === '/orders') {
      const order = { id: `order_T${++n}`, ...body }
      state.orders.push(order)
      return ok(order)
    }
    if (method === 'POST' && path === '/subscriptions') {
      const sub = { id: `sub_T${++n}`, ...body }
      state.subscriptions.push(sub)
      return ok(sub)
    }
    if (method === 'POST' && (m = path.match(/^\/subscriptions\/([^/]+)\/cancel$/))) {
      state.cancels.push({ id: m[1]!, atCycleEnd: Boolean(body?.cancel_at_cycle_end) })
      return ok({ id: m[1], status: 'cancelled' })
    }
    if (method === 'GET' && (m = path.match(/^\/payments\/([^/]+)$/))) {
      const p = state.payments.get(m[1]!)
      // What Razorpay really sends has much more in it; we must never keep it.
      return p
        ? ok({ ...p, vpa: 'someone@upi', email: 'payer@example.com' })
        : new Response('{}', { status: 400 })
    }
    if (method === 'GET' && (m = path.match(/^\/orders\/([^/]+)\/payments$/))) {
      const items = [...state.payments.values()].filter((p) => p.order_id === m![1])
      return ok({ entity: 'collection', count: items.length, items })
    }
    if (method === 'POST' && (m = path.match(/^\/payments\/([^/]+)\/refund$/))) {
      state.refunds.push({ paymentId: m[1]!, amount: body.amount })
      return ok({ id: `rfnd_T${++n}`, payment_id: m[1], amount: body.amount })
    }
    return new Response('{}', { status: 404 })
  }) as typeof fetch

  return {
    state,
    fetch: fetchImpl,
    /** The couple "pays" in the checkout window: Razorpay now has a captured payment for that order. */
    pay(orderId: string | null, amount: number, status = 'captured') {
      const id = `pay_T${++n}`
      state.payments.set(id, { id, status, amount, order_id: orderId })
      return id
    },
  }
}
export type FakeRazorpay = ReturnType<typeof fakeRazorpay>

export const orderSignature = (orderId: string, paymentId: string) =>
  hmac(`${orderId}|${paymentId}`, KEY_SECRET)
export const subscriptionSignature = (paymentId: string, subscriptionId: string) =>
  hmac(`${paymentId}|${subscriptionId}`, KEY_SECRET)

/** Posts a webhook as Razorpay does: no session, no origin, the raw body signed. */
export function webhook(
  api: Api,
  body: unknown,
  opts: { eventId?: string; signature?: string; raw?: string } = {},
) {
  const raw = opts.raw ?? JSON.stringify(body)
  return api.app.request(
    'http://localhost:8787/v1/webhooks/razorpay',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-razorpay-signature': opts.signature ?? hmac(raw, WEBHOOK_SECRET),
        ...(opts.eventId ? { 'x-razorpay-event-id': opts.eventId } : {}),
      },
      body: raw,
    },
    api.env,
  )
}

export const capturedEvent = (paymentId: string, orderId: string, amount: number) => ({
  entity: 'event',
  event: 'payment.captured',
  payload: {
    payment: {
      entity: {
        id: paymentId,
        order_id: orderId,
        amount,
        status: 'captured',
        email: 'payer@example.com',
        vpa: 'someone@upi',
      },
    },
  },
})

export const subscriptionEvent = (
  event: string,
  subscriptionId: string,
  payment?: { id: string; amount: number },
  notes: Record<string, string> = {},
) => ({
  entity: 'event',
  event,
  payload: {
    subscription: { entity: { id: subscriptionId, status: event.split('.')[1], notes } },
    ...(payment ? { payment: { entity: { ...payment, status: 'captured', vpa: 'someone@upi' } } } : {}),
  },
})

/** A page with one function, ready to publish. */
export async function makePage(owner: Client, primary: string, functions = 1) {
  const created = await json(
    await owner.post('/v1/events', {
      occasion: 'wedding',
      primary,
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
  )
  const content = created.event.content
  content.functions = Array.from({ length: functions }, (_, i) => ({
    id: `fn_function000${i}`,
    name: `Function ${i + 1}`,
    startsAt: '2027-02-14T10:30:00+05:30',
    venueName: 'Bolgatty',
    rsvpEnabled: true,
  }))
  await owner.put(`/v1/events/${created.event.id}/content`, { content })
  return created.event.id as string
}

export async function workspaceOf(api: Api, email: string) {
  const row = await api.d1
    .prepare(
      'SELECT w.id AS id, u.id AS userId FROM workspaces w JOIN users u ON u.id = w.owner_user_id WHERE u.email = ?',
    )
    .bind(email)
    .first<{ id: string; userId: string }>()
  return row!
}

export const workspaceRow = async (api: Api, id: string) =>
  (await api.d1
    .prepare('SELECT plan_id AS planId, paid_until AS paidUntil FROM workspaces WHERE id = ?')
    .bind(id)
    .first<{ planId: string; paidUntil: string | null }>())!

export const subscriptionRow = async (api: Api, workspaceId: string) =>
  await api.d1
    .prepare(
      `SELECT plan, period, status, current_period_end AS currentPeriodEnd, cancel_at_end AS cancelAtEnd,
              grace_until AS graceUntil, reminded, razorpay_subscription_id AS razorpaySubscriptionId,
              album_delete_at AS albumDeleteAt, album_warned AS albumWarned
       FROM billing_subscriptions WHERE workspace_id = ?`,
    )
    .bind(workspaceId)
    .first<{
      plan: string
      period: string
      status: string
      currentPeriodEnd: string
      cancelAtEnd: number
      graceUntil: string | null
      reminded: number
      razorpaySubscriptionId: string | null
      albumDeleteAt: string | null
      albumWarned: number
    }>()

export const paymentRows = async (api: Api) =>
  (
    await api.d1
      .prepare(
        `SELECT id, status, amount_paise AS amountPaise, invoice_number AS invoiceNumber, kind, plan, period,
                razorpay_payment_id AS razorpayPaymentId, workspace_id AS workspaceId, coupon_id AS couponId
         FROM billing_payments ORDER BY created_at, rowid`,
      )
      .all<{
        id: string
        status: string
        amountPaise: number
        invoiceNumber: string | null
        kind: string
        plan: string | null
        period: string | null
        razorpayPaymentId: string | null
        workspaceId: string | null
        couponId: string | null
      }>()
  ).results

/**
 * Everything written to the console while `work` runs, as one string. Payment code may log our own ids only:
 * tests check that no email address, signature or Razorpay body ever shows up here.
 */
export async function captureLogs<T>(work: () => T | Promise<T>): Promise<{ result: T; logs: string }> {
  const lines: string[] = []
  const spies = (['log', 'info', 'warn', 'error'] as const).map((level) =>
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      lines.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '))
    }),
  )
  try {
    return { result: await work(), logs: lines.join('\n') }
  } finally {
    for (const s of spies) s.mockRestore()
  }
}

/**
 * The same KV, with the first read of a published page failing: a try that stops after the plan was written
 * (startPlan writes the plan, then brings the live pages up to date).
 */
export function kvFailsOnce(kv: KVNamespace): KVNamespace {
  let failed = false
  const get = (key: string, ...rest: unknown[]) => {
    if (failed || !key.startsWith('pub:')) return (kv.get as (...a: unknown[]) => unknown)(key, ...rest)
    failed = true
    return Promise.reject(new Error('KV down'))
  }
  return {
    get,
    put: kv.put.bind(kv),
    delete: kv.delete.bind(kv),
    list: kv.list.bind(kv),
    getWithMetadata: kv.getWithMetadata.bind(kv),
  } as unknown as KVNamespace
}
