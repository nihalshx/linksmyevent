import { rupees } from '@linksmyevent/content'
import type { schema } from '@linksmyevent/db'
import { WORDMARK } from '@linksmyevent/ui/brand/wordmark'
import type { Env } from '../env'

/**
 * The receipt (plan 2026-12-03-payments, Task 3): a plain web page the couple can print or save as PDF. No
 * library and no script (the page's rules allow styles only). Linksmyevent is not GST-registered (owner, 3 Dec 2026), so the price is the whole price
 * and nothing about tax is shown. The code keeps the word "invoice" for the row and the number.
 */
export type Invoice = schema.InvoiceCopy

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  )

/** 4 December 2026, in India. */
export const dayWords = (iso: string | Date) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso))

const DEFAULT_SELLER = { name: 'Linksmyevent', address: '' }

/** Who the receipt is from: `BILLING_SELLER` as JSON, or just our name. */
export function sellerOf(env: Pick<Env, 'BILLING_SELLER'>): Invoice['seller'] {
  try {
    const raw = JSON.parse(env.BILLING_SELLER ?? '') as { name?: unknown; address?: unknown }
    return {
      name: typeof raw.name === 'string' && raw.name ? raw.name : DEFAULT_SELLER.name,
      address: typeof raw.address === 'string' ? raw.address : '',
    }
  } catch {
    return DEFAULT_SELLER
  }
}

/** Who paid: their name and email, or the email once when they have no name of their own. */
function paidBy(invoice: Invoice): string {
  const name = invoice.buyerName.trim()
  const email = escapeHtml(invoice.buyerEmail)
  return name && name.toLowerCase() !== invoice.buyerEmail.toLowerCase()
    ? `${escapeHtml(name)}<br>${email}`
    : email
}

/** The drawn wordmark, inline: the receipt's rules allow no font or image downloads. */
const brand = `<svg class="brand" viewBox="${WORDMARK.viewBox}" width="${Math.round(26 * WORDMARK.aspect)}" height="26" role="img" aria-label="Linksmyevent"><path fill="#5A2A10" d="${WORDMARK.links}"/><path fill="#E04500" d="${WORDMARK.my}"/><path fill="#5A2A10" d="${WORDMARK.event}"/></svg>`

/** What the payment row adds to the receipt: whether it was refunded, and the price before anything came off. */
export interface ReceiptExtras {
  refunded?: boolean
  /** The price before any offer, coupon or credit. */
  listPaise?: number
  /** Unused days of the old plan, taken off this one. */
  creditPaise?: number
}

/** A full HTML page titled "Receipt". Every value is escaped. */
export function invoicePage(invoice: Invoice, extras: ReceiptExtras = {}): string {
  const e = escapeHtml
  const amount = e(rupees(invoice.amountPaise))
  const list = extras.listPaise ?? invoice.amountPaise
  const credit = Math.max(0, extras.creditPaise ?? 0)
  const offer = Math.max(0, list - credit - invoice.amountPaise)
  const off = (label: string, paise: number) =>
    paise > 0 ? `<tr><td>${label}</td><td class="num">−${e(rupees(paise))}</td></tr>` : ''
  const lines =
    list > invoice.amountPaise
      ? `<tr><td>${e(invoice.line)}</td><td class="num">${e(rupees(list))}</td></tr>${off('Unused days of your old plan', credit)}${off('Offer or coupon', offer)}`
      : `<tr><td>${e(invoice.line)}</td><td class="num">${amount}</td></tr>`
  const note = extras.refunded
    ? 'Refunded in full through Razorpay, to the card, UPI or bank account it was paid from. Questions about this payment? Write to hello@linksmyevent.com.'
    : invoice.amountPaise === 0
      ? 'Nothing to pay: the days of your old plan you had not used covered it. Questions? Write to hello@linksmyevent.com.'
      : 'Paid in full through Razorpay. Questions about this payment? Write to hello@linksmyevent.com.'
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Receipt ${e(invoice.number)}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#FBF8F5;color:#231815;font-family:"Inter Tight",system-ui,-apple-system,"Segoe UI",Arial,sans-serif;font-size:16px;line-height:1.5}
main{max-width:640px;margin:0 auto;padding:24px 16px 48px}
.card{background:#fff;border:1px solid #F0E6DF;border-radius:24px;padding:28px 24px}
.brand{display:block;max-width:100%;height:auto;margin:0 0 20px}
.refunded{display:inline-block;margin:0 0 8px;padding:4px 12px;border-radius:999px;background:#F7E3E3;color:#8A2B2B;font-size:14px;font-weight:600}
h1{margin:0 0 4px;font-size:32px;font-weight:500;letter-spacing:-0.04em}
.muted{color:#5F534D}
dl{display:grid;grid-template-columns:1fr;gap:16px;margin:24px 0}
dt{font-size:14px;color:#5F534D}
dd{margin:0;overflow-wrap:anywhere}
table{width:100%;border-collapse:collapse;margin:8px 0 0}
th,td{text-align:left;padding:14px 0;border-top:1px solid #F0E6DF;vertical-align:top}
th{font-size:14px;font-weight:600;color:#5F534D}
.num{text-align:right;white-space:nowrap;padding-left:16px}
.total td{font-weight:700;font-size:18px}
.note{margin:24px 0 0;font-size:14px;color:#5F534D}
.keep{padding:0 8px}
@media (min-width:560px){dl{grid-template-columns:1fr 1fr}}
@media print{body{background:#fff}main{padding:0}.card{border:0;padding:0}.keep{display:none}}
</style>
</head>
<body>
<main>
<div class="card">
${brand}
${extras.refunded ? '<p class="refunded">Refunded</p>' : ''}
<h1>Receipt</h1>
<p class="muted">${e(invoice.number)} · ${e(dayWords(invoice.date))}</p>
<dl>
<div><dt>Paid by</dt><dd>${paidBy(invoice)}</dd></div>
<div><dt>Paid to</dt><dd>${e(invoice.seller.name)}${invoice.seller.address ? `<br>${e(invoice.seller.address)}` : ''}</dd></div>
</dl>
<table>
<thead><tr><th scope="col">What</th><th scope="col" class="num">Amount</th></tr></thead>
<tbody>
${lines}
<tr class="total"><td>Paid</td><td class="num">${amount}</td></tr>
</tbody>
</table>
<p class="note">${note}</p>
</div>
<p class="note keep">To keep a copy, print this page or save it as PDF from your browser’s menu.</p>
</main>
</body>
</html>`
}
