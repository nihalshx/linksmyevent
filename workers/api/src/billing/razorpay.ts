import type { Env } from '../env'

/**
 * Razorpay's REST API through `fetch` (no SDK in the Worker), and the three signature checks
 * (plan 2026-12-03-payments, Task 2). We read only ids, a status and an amount from Razorpay's answers; nothing
 * about a card, a UPI id or a bank is kept, returned or logged, and an error never carries Razorpay's words.
 */

export interface Razorpay {
  /** The public key the checkout window opens with. */
  keyId: string
  createOrder(input: {
    amountPaise: number
    receipt: string
    notes: { payment: string }
  }): Promise<{ id: string }>
  createSubscription(input: {
    planId: string
    totalCount: 60
    notes: { payment: string }
    /** Unix seconds of the first charge, when it is not today (a month that is already paid for). */
    startAt?: number
  }): Promise<{ id: string }>
  cancelSubscription(id: string, atCycleEnd: boolean): Promise<void>
  fetchPayment(id: string): Promise<{ id: string; status: string; amount: number; order_id: string | null }>
  orderPayments(orderId: string): Promise<{ id: string; status: string; amount: number }[]>
  refund(paymentId: string, amountPaise: number): Promise<{ id: string }>
}

/** Razorpay said no, or could not be reached (`status` 0). The message never carries the response body. */
export class RazorpayError extends Error {
  constructor(readonly status: number) {
    super(status ? `Razorpay answered ${status}` : 'Razorpay could not be reached')
    this.name = 'RazorpayError'
  }
}

const BASE = 'https://api.razorpay.com/v1'
const TIMEOUT_MS = 10_000

/** A key as it was meant: without a space or line break pasted around it. Empty counts as not set. */
const cleanKey = (value: string | undefined) => value?.trim() || undefined

/**
 * The three Razorpay keys. Keys pasted into the dashboard can carry a line break: Razorpay's login ignores
 * it, but our signature checks would fail on every payment, so it is dropped here, for every reader.
 */
export function razorpayKeys(
  env: Pick<Env, 'RAZORPAY_KEY_ID' | 'RAZORPAY_KEY_SECRET' | 'RAZORPAY_WEBHOOK_SECRET'>,
) {
  return {
    keyId: cleanKey(env.RAZORPAY_KEY_ID),
    keySecret: cleanKey(env.RAZORPAY_KEY_SECRET),
    webhookSecret: cleanKey(env.RAZORPAY_WEBHOOK_SECRET),
  }
}

/** Test keys never run in production, and live keys run nowhere else. */
export function keysFit(env: Pick<Env, 'ENVIRONMENT' | 'RAZORPAY_KEY_ID'>): boolean {
  const live = cleanKey(env.RAZORPAY_KEY_ID)?.startsWith('rzp_live_') ?? false
  return env.ENVIRONMENT === 'production' ? live : !live
}

/** The client, or null when the keys are missing or are the wrong kind for this environment. */
export function razorpayFor(env: Env, fetchImpl: typeof fetch): Razorpay | null {
  const { keyId, keySecret } = razorpayKeys(env)
  if (!keyId || !keySecret || !keysFit(env)) return null
  const auth = `Basic ${btoa(`${keyId}:${keySecret}`)}`
  // Razorpay itself, always, except on a developer's machine, where the e2e's pretend Razorpay may stand in.
  const base = env.ENVIRONMENT === 'dev' && env.RAZORPAY_API_URL ? env.RAZORPAY_API_URL : BASE

  async function call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> {
    let res: Response
    try {
      res = await fetchImpl(`${base}${path}`, {
        method,
        headers: {
          Authorization: auth,
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch {
      throw new RazorpayError(0)
    }
    if (!res.ok) throw new RazorpayError(res.status)
    try {
      return await res.json()
    } catch {
      throw new RazorpayError(res.status)
    }
  }
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  const id = (v: unknown): { id: string } => {
    const found = text((v as { id?: unknown } | null)?.id)
    if (!found) throw new RazorpayError(200)
    return { id: found }
  }
  const safe = encodeURIComponent

  return {
    keyId,
    async createOrder({ amountPaise, receipt, notes }) {
      return id(await call('POST', '/orders', { amount: amountPaise, currency: 'INR', receipt, notes }))
    },
    async createSubscription({ planId, totalCount, notes, startAt }) {
      return id(
        await call('POST', '/subscriptions', {
          plan_id: planId,
          total_count: totalCount,
          customer_notify: true,
          notes,
          ...(startAt ? { start_at: startAt } : {}),
        }),
      )
    },
    async cancelSubscription(subscriptionId, atCycleEnd) {
      await call('POST', `/subscriptions/${safe(subscriptionId)}/cancel`, {
        cancel_at_cycle_end: atCycleEnd,
      })
    },
    async fetchPayment(paymentId) {
      const p = (await call('GET', `/payments/${safe(paymentId)}`)) as Record<string, unknown>
      return {
        ...id(p),
        status: text(p.status),
        amount: Number(p.amount),
        order_id: text(p.order_id) || null,
      }
    },
    async orderPayments(orderId) {
      const list = (await call('GET', `/orders/${safe(orderId)}/payments`)) as { items?: unknown }
      const items = Array.isArray(list?.items) ? (list.items as Record<string, unknown>[]) : []
      return items.map((p) => ({ ...id(p), status: text(p.status), amount: Number(p.amount) }))
    },
    async refund(paymentId, amountPaise) {
      return id(await call('POST', `/payments/${safe(paymentId)}/refund`, { amount: amountPaise }))
    },
  }
}

const encoder = new TextEncoder()

async function hmacHex(message: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)))
  return Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Compares two strings without stopping at the first difference. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function signed(message: string, signature: string | undefined, secret: string): Promise<boolean> {
  if (!signature || !secret) return false
  return sameText(await hmacHex(message, secret), signature)
}

/** The checkout's answer for an order: HMAC-SHA256 of `<our order id>|<payment id>` with the key secret. */
export function validOrderSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  return signed(`${orderId}|${paymentId}`, signature, secret)
}

/** The checkout's answer for a subscription: `<payment id>|<our subscription id>` with the key secret. */
export function validSubscriptionSignature(
  paymentId: string,
  subscriptionId: string,
  signature: string,
  secret: string,
) {
  return signed(`${paymentId}|${subscriptionId}`, signature, secret)
}

/** A webhook: HMAC-SHA256 of the raw body, exactly as it arrived, with the webhook secret. */
export function validWebhook(rawBody: string, signature: string | undefined, secret: string) {
  return signed(rawBody, signature, secret)
}
