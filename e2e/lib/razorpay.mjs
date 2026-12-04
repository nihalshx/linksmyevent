/**
 * A pretend Razorpay for the e2e scripts (plan 2026-12-03-payments). The real one is never called.
 *
 * - `pretendRazorpay()` starts a small local server that answers the few REST calls the API makes (orders,
 *   subscriptions, payments, refunds), and "pays" an order when the checkout stub asks.
 * - `stubCheckout(page, server)` answers the request for Razorpay's checkout script with a stub: opening the
 *   payment window pays at once and gives back a payment id and a signature made with the test secret.
 *
 * The API must run on a developer's machine with these in workers/api/.dev.vars (never real keys):
 *   RAZORPAY_KEY_ID=rzp_test_e2e
 *   RAZORPAY_KEY_SECRET=e2e-secret
 *   RAZORPAY_WEBHOOK_SECRET=e2e-hook
 *   RAZORPAY_API_URL=http://localhost:8799/v1
 * and, to try monthly plans too (the id must hold "plus" or "pro"):
 *   RAZORPAY_PLAN_PLUS_MONTHLY=plan_e2eplus
 *   RAZORPAY_PLAN_PRO_MONTHLY=plan_e2epro
 */
import { createHmac } from 'node:crypto'
import { createServer } from 'node:http'

export const KEY_SECRET = 'e2e-secret'
export const WEBHOOK_SECRET = 'e2e-hook'
export const PORT = 8799
const sign = (text, secret) => createHmac('sha256', secret).update(text).digest('hex')

export async function pretendRazorpay() {
  const orders = new Map()
  const subscriptions = new Map()
  const payments = new Map()
  const refunds = []
  let n = 0
  const id = (prefix) => `${prefix}_e2e${Date.now()}${++n}`

  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString() || '{}') : {}
    const url = new URL(req.url, `http://localhost:${PORT}`)
    const send = (status, json) => {
      res.writeHead(status, {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type',
      })
      res.end(JSON.stringify(json))
    }
    if (req.method === 'OPTIONS') return send(204, {})
    const path = url.pathname
    let m

    // ---- what the API calls ----
    if (req.method === 'POST' && path === '/v1/orders') {
      const order = { id: id('order'), amount: body.amount, currency: 'INR', status: 'created' }
      orders.set(order.id, order)
      return send(200, order)
    }
    if (req.method === 'POST' && path === '/v1/subscriptions') {
      // Like the real one, the monthly charge is the plan's own price (plan ids from .dev.vars; paise).
      const amount = /pro/.test(body.plan_id) ? 49900 : 39900
      const sub = { id: id('sub'), plan_id: body.plan_id, status: 'created', amount }
      subscriptions.set(sub.id, sub)
      return send(200, sub)
    }
    if ((m = path.match(/^\/v1\/subscriptions\/([^/]+)\/cancel$/)) && req.method === 'POST') {
      const sub = subscriptions.get(m[1])
      return sub
        ? send(200, { ...sub, status: 'active' })
        : send(400, { error: { code: 'BAD_REQUEST_ERROR' } })
    }
    if ((m = path.match(/^\/v1\/subscriptions\/([^/]+)$/)) && req.method === 'GET') {
      const sub = subscriptions.get(m[1])
      return sub ? send(200, sub) : send(400, { error: { code: 'BAD_REQUEST_ERROR' } })
    }
    if ((m = path.match(/^\/v1\/orders\/([^/]+)\/payments$/)) && req.method === 'GET') {
      const items = [...payments.values()].filter((p) => p.order_id === m[1])
      return send(200, { entity: 'collection', count: items.length, items })
    }
    if ((m = path.match(/^\/v1\/payments\/([^/]+)\/refund$/)) && req.method === 'POST') {
      const paid = payments.get(m[1])
      if (!paid) return send(400, { error: { code: 'BAD_REQUEST_ERROR' } })
      const refund = {
        id: id('rfnd'),
        payment_id: paid.id,
        amount: body.amount ?? paid.amount,
        status: 'processed',
      }
      refunds.push(refund)
      return send(200, refund)
    }
    if ((m = path.match(/^\/v1\/payments\/([^/]+)$/)) && req.method === 'GET') {
      const paid = payments.get(m[1])
      return paid ? send(200, paid) : send(400, { error: { code: 'BAD_REQUEST_ERROR' } })
    }

    // ---- what the checkout stub calls: "the couple paid" ----
    if (req.method === 'POST' && path === '/e2e/pay') {
      const order = body.order_id ? orders.get(body.order_id) : undefined
      const sub = body.subscription_id ? subscriptions.get(body.subscription_id) : undefined
      if (!order && !sub) return send(404, {})
      const paid = {
        id: id('pay'),
        amount: order ? order.amount : sub.amount,
        currency: 'INR',
        status: 'captured',
        order_id: order?.id ?? null,
      }
      payments.set(paid.id, paid)
      return send(200, {
        razorpay_payment_id: paid.id,
        razorpay_signature: order
          ? sign(`${order.id}|${paid.id}`, KEY_SECRET)
          : sign(`${paid.id}|${sub.id}`, KEY_SECRET),
      })
    }
    send(404, { error: { code: 'BAD_REQUEST_ERROR', description: 'not in the pretend Razorpay' } })
  })
  await new Promise((resolve) => server.listen(PORT, resolve))
  return {
    orders,
    payments,
    refunds,
    close: () => new Promise((resolve) => server.close(resolve)),
    /** Sends the API a signed webhook, as Razorpay would. */
    webhook: (api, event) => {
      const raw = JSON.stringify(event)
      return fetch(`${api}/v1/webhooks/razorpay`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': sign(raw, WEBHOOK_SECRET),
          'x-razorpay-event-id': `evt_e2e${Date.now()}${++n}`,
        },
        body: raw,
      })
    },
  }
}

/** Razorpay's checkout script, replaced: opening the window pays at once (or closes, with `window.__e2eClose`). */
export async function stubCheckout(page) {
  await page.route('https://checkout.razorpay.com/v1/checkout.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.Razorpay = function (options) {
        this.on = function () {}
        this.open = function () {
          if (window.__e2eClose) return options.modal.ondismiss()
          fetch('http://localhost:${PORT}/e2e/pay', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              order_id: options.order_id,
              subscription_id: options.subscription_id,
              amount: options.amount,
            }),
          })
            .then(function (r) { return r.json() })
            .then(options.handler)
        }
      }`,
    }),
  )
}
