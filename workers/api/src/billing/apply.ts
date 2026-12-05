import { isPlanId, planLimits, rupees, type PaidPlan } from '@linksmyevent/content'
import {
  albumUsage,
  getPayment,
  getSubscription,
  getUser,
  getWorkspace,
  isFlagOn,
  latestPageVersion,
  markPaid,
  nextInvoiceNumber,
  noteRazorpayPayment,
  planDomains,
  planPages,
  revertPaid,
  setBuildPaid,
  setInvoice,
  setDomainPaused,
  setEventStatus,
  setOfflineByPlan,
  setWorkspacePlan,
  updateSubscription,
  upsertSubscription,
  type DB,
  type PaymentRow,
  type ReplacedPlan,
} from '@linksmyevent/db'
import { kvKeys, removeSnapshot, writeSnapshot, type PublishedSnapshot } from '@linksmyevent/renderer'
import { accountLink, planEndedEmail, receiptEmail, type SendEmail } from '../email'
import type { Env } from '../env'
import { errorLabel } from '../errors'
import { loadBundle, snapshotWishes } from '../routes/events'
import { sellerOf, type Invoice } from './invoice'
import { razorpayFor } from './razorpay'

/**
 * Turning a paid Razorpay payment into a plan (plan 2026-12-03-payments, Task 3). `applyPayment` is reached
 * two ways, the checkout's answer and Razorpay's webhook, sometimes at the same moment, and is safe to run
 * twice. `workspaces.plan_id` stays the plan every limit reads. Logs carry our own ids only.
 */

export interface BillingDeps {
  sendEmail: SendEmail
}

export type BillingPeriod = 'yearly' | 'monthly' | 'gift'

/** One calendar year on. */
export function addYear(from: Date): Date {
  return addMonths(from, 12)
}

/** `months` calendar months on; the 31st of a short month becomes its last day. */
export function addMonths(from: Date, months: number): Date {
  const to = new Date(from)
  const day = to.getUTCDate()
  to.setUTCDate(1)
  to.setUTCMonth(to.getUTCMonth() + months)
  const last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate()
  to.setUTCDate(Math.min(day, last))
  return to
}

const PLAN_NAMES: Record<PaidPlan, string> = { plus: 'Plus', pro: 'Pro' }
export const planName = (plan: string) => (plan === 'pro' ? 'Pro' : plan === 'plus' ? 'Plus' : 'Free')

/** What the receipt says was bought. */
export function paymentLine(payment: Pick<PaymentRow, 'kind' | 'plan' | 'period'>): string {
  if (payment.kind === 'build') return 'Built for you: our team makes your page'
  const plan = PLAN_NAMES[payment.plan ?? 'plus']
  return `Linksmyevent ${plan}, ${payment.period === 'monthly' ? 'one month' : 'one year'}`
}

/**
 * When a plan payment's period ends, from `replaced` (the plan it took over, as it was before the first try).
 * Yearly: a year from now, or from that plan's end when the same plan is renewed early. Monthly: a month after
 * the later of now and that end. Never read from the account as it is now: a try that stopped half way has
 * already written its new end there, and a second try would add a second year. Going up with nothing to pay
 * is a switch, never a renewal: it always runs from now, so two taps at once cannot add a second free year.
 */
function periodEnd(payment: PaymentRow, replaced: ReplacedPlan | null, now: Date): string {
  const from =
    payment.amountPaise > 0 && replaced?.plan === payment.plan && Date.parse(replaced.until) > +now
      ? new Date(replaced.until)
      : now
  return (payment.period === 'monthly' ? addMonths(from, 1) : addYear(from)).toISOString()
}

/** The plan a plan payment takes over from: the account's plan while it still has days left. */
async function runningPlanOf(db: DB, payment: PaymentRow, now: Date): Promise<ReplacedPlan | null> {
  if (payment.kind !== 'plan' || !payment.workspaceId) return null
  const sub = await getSubscription(db, payment.workspaceId)
  if (!sub || sub.status === 'ended' || !(Date.parse(sub.currentPeriodEnd) > now.getTime())) return null
  return { plan: sub.plan, period: sub.period, until: sub.currentPeriodEnd }
}

/**
 * Marks our payment paid, gives it a receipt number, starts or renews the plan (or releases the Built-for-you
 * request to our team), and emails the receipt. Safe to call twice: the second call is `'already'`.
 *
 * `'amount_mismatch'`: Razorpay's amount is not ours. Nothing is applied and the payment stays waiting; it
 * shows in admin Payments as "Needs a look".
 */
export async function applyPayment(
  env: Env,
  db: DB,
  deps: BillingDeps,
  input: {
    payment: PaymentRow
    /** Null when there was nothing to pay: the unused days of Plus covered all of Pro. */
    razorpayPaymentId: string | null
    amountPaise: number
    now: Date
    /** Monthly: Razorpay's subscription this charge belongs to. */
    razorpaySubscriptionId?: string
  },
): Promise<'applied' | 'already' | 'amount_mismatch'> {
  const { now } = input
  const payment = await getPayment(db, input.payment.id)
  if (!payment || payment.status === 'paid' || payment.status === 'refunded') return 'already'
  if (input.amountPaise !== payment.amountPaise) {
    console.error('billing_amount_mismatch', payment.id)
    // Razorpay's payment id on a payment that still waits is what admin shows as "Needs a look".
    if (input.razorpayPaymentId) await noteRazorpayPayment(db, payment.id, input.razorpayPaymentId)
    return 'amount_mismatch'
  }
  // Only one caller gets past here for a payment, however many arrive together. The receipt number is taken
  // after, so a caller that finds it already paid never uses one up.
  const mine = await markPaid(db, payment.id, { razorpayPaymentId: input.razorpayPaymentId, paidAt: now })
  if (!mine) return 'already'

  const buyer = payment.userId ? await getUser(db, payment.userId) : undefined
  let invoice: Invoice
  try {
    // A payment put back to waiting by a failed try keeps its number, so none is skipped.
    const number = payment.invoiceNumber ?? (await nextInvoiceNumber(db, now))
    invoice = {
      number,
      date: now.toISOString(),
      buyerName: buyer?.name ?? '',
      buyerEmail: buyer?.email ?? '',
      line: paymentLine(payment),
      amountPaise: payment.amountPaise,
      seller: sellerOf(env),
    }
    // A retry (the payment kept its number) keeps what the first try saw: by now the plan may be half started.
    const replaced = payment.invoiceNumber ? payment.replaced : await runningPlanOf(db, payment, now)
    await setInvoice(db, payment.id, { invoiceNumber: number, invoice, replaced })
    if (payment.kind === 'build') {
      if (payment.buildRequestId) await setBuildPaid(db, payment.buildRequestId, now)
    } else if (payment.workspaceId && payment.plan && payment.period) {
      await startPlan(
        env,
        db,
        payment.workspaceId,
        payment.plan,
        payment.period,
        periodEnd(payment, replaced, now),
        now,
        payment.period === 'monthly'
          ? { razorpaySubscriptionId: input.razorpaySubscriptionId ?? payment.razorpaySubscriptionId }
          : {},
      )
    }
  } catch (error) {
    // The money is in but the plan did not start: put the payment back to waiting, so the next try (Razorpay
    // sends the webhook again, and the daily job looks too) does all of it.
    await revertPaid(db, payment.id)
    console.error('billing_apply_failed', payment.id, errorLabel(error))
    throw error
  }

  if (buyer?.email) {
    try {
      await deps.sendEmail(
        env,
        receiptEmail(buyer.email, {
          line: invoice.line,
          amount: rupees(invoice.amountPaise),
          number: invoice.number,
          url: `${accountLink(env, '/more/plan')}?receipt=${payment.id}`,
          nothingPaid: invoice.amountPaise === 0,
        }),
      )
    } catch {
      // The plan has started and the receipt is in the account; the email is a courtesy.
      console.error('billing_receipt_email_failed', payment.id)
    }
  }
  return 'applied'
}

/**
 * Starts or renews a plan until `until`. Sets the plan every limit reads, marks the account as having had a
 * plan, and undoes what an ended plan took away, where that is still possible: pages taken offline come back
 * (as many as the plan has room for), own addresses answer again, a waiting album delete is called off, and
 * every live page shows as a page of this plan at once.
 */
export async function startPlan(
  env: Env,
  db: DB,
  workspaceId: string,
  plan: PaidPlan,
  period: BillingPeriod,
  until: string,
  now: Date,
  opts: { razorpaySubscriptionId?: string | null } = {},
): Promise<void> {
  await upsertSubscription(db, {
    workspaceId,
    plan,
    period,
    status: 'active',
    currentPeriodEnd: until,
    cancelAtEnd: false,
    graceUntil: null,
    reminded: 0,
    albumDeleteAt: null,
    albumWarned: 0,
    ...(period === 'monthly'
      ? opts.razorpaySubscriptionId
        ? { razorpaySubscriptionId: opts.razorpaySubscriptionId }
        : {}
      : { razorpaySubscriptionId: null }),
  })
  await setWorkspacePlan(db, workspaceId, plan, until)
  await restorePages(env, db, workspaceId, plan, now)
  await refreshLivePages(env, db, workspaceId)
  // Own addresses that stopped with the old plan answer again.
  const live = new Set((await planPages(db, workspaceId)).filter((p) => p.status === 'live').map((p) => p.id))
  for (const d of await planDomains(db, workspaceId)) {
    if (!d.pausedByPlan) continue
    await setDomainPaused(db, d.id, false)
    if (d.status === 'active' && live.has(d.eventId)) await env.KV.put(kvKeys.host(d.hostname), d.eventId)
  }
}

/** Pages an ended plan took offline go live again as they were, newest first, while the plan has room. */
async function restorePages(env: Env, db: DB, workspaceId: string, plan: PaidPlan, now: Date) {
  const pages = await planPages(db, workspaceId)
  const room = planLimits(plan, await isFlagOn(db, 'beta_unlimited')).livePages
  let live = pages.filter((p) => p.status === 'live').length
  for (const page of pages) {
    if (!page.offlineByPlan || page.status !== 'unpublished') continue
    if (room !== null && live >= room) break
    // What guests saw before it went offline. A design that is gone stays offline: publishing again from
    // the account runs the normal checks.
    const version = await latestPageVersion(db, page.id)
    if (!version || !(await loadBundle(env, version.templateId, version.templateVersion))) continue
    await writeSnapshot(env.KV, {
      eventId: page.id,
      workspaceId,
      slug: page.slug,
      status: 'live',
      content: version.content,
      templateId: version.templateId,
      templateVersion: version.templateVersion,
      plan,
      publishedAt: now.toISOString(),
      ...(page.passwordHash ? { passwordHash: page.passwordHash } : {}),
      wishes: await snapshotWishes(db, page.id),
    })
    await setEventStatus(db, page.id, 'live')
    await setOfflineByPlan(db, page.id, false)
    live++
  }
}

/** Every live page of the account carries its plan as it is now, and no Free end date unless Free's 30 days apply. */
export async function refreshLivePages(env: Env, db: DB, workspaceId: string) {
  const workspace = await getWorkspace(db, workspaceId)
  const plan: PublishedSnapshot['plan'] = isPlanId(workspace?.planId) ? workspace.planId : 'free'
  for (const page of await planPages(db, workspaceId)) {
    if (page.status !== 'live') continue
    const snap = await env.KV.get<PublishedSnapshot>(kvKeys.published(page.id), 'json')
    if (!snap || snap.status !== 'live') continue
    if (snap.plan === plan && snap.freeUntil === undefined) continue
    const { freeUntil: _old, ...rest } = snap
    await env.KV.put(kvKeys.published(page.id), JSON.stringify({ ...rest, plan }))
  }
}

/** A Pro album is kept this long after the plan ends, then its photos are deleted. */
export const ALBUM_KEPT_DAYS = 90

/**
 * Ends the account's plan (Task 7): back to Free's limits, in memory mode. Nothing is deleted here.
 *
 * - Live pages beyond what Free has room for (the newest stays) go offline, marked so a new plan brings
 *   them back. The page that stays is a Free page that is never paused.
 * - Own addresses stop answering, and are kept.
 * - An account with album photos (it was Pro) gets a day, 90 days on, when the album's photos are deleted.
 * - A monthly plan Razorpay is still trying to charge is stopped there.
 * - One email says what stays and what is kept.
 *
 * `backTo` (a refund of a payment that took over a running plan): the account goes back to that plan until
 * its own end instead, with that plan's limits, the same way, and no email; nothing renews it. Album photos
 * from a Pro it leaves wait for that plan to end.
 *
 * Safe to run twice: a plan that has already ended is left alone.
 */
export async function endPlan(
  env: Env,
  db: DB,
  deps: BillingDeps & { fetch?: typeof fetch },
  workspaceId: string,
  now: Date,
  backTo?: ReplacedPlan,
): Promise<void> {
  const sub = await getSubscription(db, workspaceId)
  if (sub?.status === 'ended') return
  const workspace = await getWorkspace(db, workspaceId)

  // No more charges for a plan that is over.
  if (sub?.razorpaySubscriptionId && !sub.cancelAtEnd && deps.fetch) {
    try {
      await razorpayFor(env, deps.fetch)?.cancelSubscription(sub.razorpaySubscriptionId, false)
    } catch {
      console.error('billing_end_cancel_failed', workspaceId)
    }
  }

  const plan = backTo?.plan ?? 'free'
  await setWorkspacePlan(db, workspaceId, plan, backTo?.until)
  const limits = planLimits(plan, await isFlagOn(db, 'beta_unlimited'), true)
  const pages = await planPages(db, workspaceId)
  let live = 0
  for (const page of pages) {
    if (page.status !== 'live') continue
    live++
    if (limits.livePages === null || live <= limits.livePages) continue
    await removeSnapshot(env.KV, page.id, page.slug)
    await setEventStatus(db, page.id, 'unpublished')
    await setOfflineByPlan(db, page.id, true)
  }
  await refreshLivePages(env, db, workspaceId)
  if (!limits.ownDomain)
    for (const d of await planDomains(db, workspaceId)) {
      await setDomainPaused(db, d.id, true)
      await env.KV.delete(kvKeys.host(d.hostname))
    }

  if (backTo) {
    await upsertSubscription(db, {
      workspaceId,
      plan: backTo.plan,
      period: backTo.period,
      status: 'active',
      currentPeriodEnd: backTo.until,
      // Any Razorpay renewal was stopped above: this plan ends on its day.
      cancelAtEnd: backTo.period === 'monthly',
      razorpaySubscriptionId: null,
      graceUntil: null,
      reminded: 0,
      albumDeleteAt: null,
      albumWarned: 0,
    })
    return
  }

  let album = false
  if (!limits.album) {
    for (const page of pages) if ((await albumUsage(db, page.id)).photos > 0) album = true
  }
  await updateSubscription(db, workspaceId, {
    status: 'ended',
    cancelAtEnd: false,
    graceUntil: null,
    ...(album
      ? {
          albumDeleteAt: new Date(now.getTime() + ALBUM_KEPT_DAYS * 24 * 60 * 60 * 1000).toISOString(),
          albumWarned: ALBUM_KEPT_DAYS,
        }
      : {}),
  })

  const owner = workspace ? await getUser(db, workspace.ownerUserId) : undefined
  if (owner?.email) {
    try {
      await deps.sendEmail(env, planEndedEmail(owner.email, { album, url: accountLink(env, '/more/plan') }))
    } catch {
      console.error('billing_ended_email_failed', workspaceId)
    }
  }
}
