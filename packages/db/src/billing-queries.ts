import { newId } from '@linksmyevent/content'
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm'
import type { DB } from './queries'
import * as schema from './schema'
import type { InvoiceCopy, PaymentStatus, ReplacedPlan } from './schema'

/**
 * Every query for plans and payments (plan 2026-12-03-payments). Money is paise; nothing here holds a card
 * number, a UPI id or anything Razorpay sent besides its ids.
 */

export type PaymentRow = typeof schema.billingPayments.$inferSelect
export type { ReplacedPlan }
export type SubscriptionRow = typeof schema.billingSubscriptions.$inferSelect
export type CouponRow = typeof schema.coupons.$inferSelect

/** The D1 database under Drizzle, for the few statements that must run as one batch (a transaction). */
const client = (db: DB) => (db as unknown as { $client: D1Database }).$client

// ---------------------------------------------------------------- receipt numbers

/** India's financial year for a moment: "2026-27" from 1 April 2026 to 31 March 2027, India time. */
export function financialYear(now: Date): string {
  const india = new Date(now.getTime() + 5.5 * 60 * 60 * 1000)
  const start = india.getUTCMonth() >= 3 ? india.getUTCFullYear() : india.getUTCFullYear() - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

/** The next receipt number, `LME/2026-27/000001`. One statement, so two payments never share a number. */
export async function nextInvoiceNumber(db: DB, now: Date): Promise<string> {
  const year = financialYear(now)
  const row = await db.get<{ next: number }>(sql`
    INSERT INTO invoice_counters (year, next) VALUES (${year}, 1)
    ON CONFLICT(year) DO UPDATE SET next = next + 1
    RETURNING next`)
  return `LME/${year}/${String(row.next).padStart(6, '0')}`
}

// ---------------------------------------------------------------- payments

export async function createPayment(
  db: DB,
  row: Omit<typeof schema.billingPayments.$inferInsert, 'id'> & { id?: string },
): Promise<PaymentRow> {
  return db
    .insert(schema.billingPayments)
    .values({ id: newId('bpy'), ...row })
    .returning()
    .get()
}

export async function getPayment(db: DB, id: string) {
  return db.select().from(schema.billingPayments).where(eq(schema.billingPayments.id, id)).get()
}

export async function getPaymentByOrder(db: DB, orderId: string) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(eq(schema.billingPayments.razorpayOrderId, orderId))
    .get()
}

export async function getPaymentByRazorpayPayment(db: DB, razorpayPaymentId: string) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(eq(schema.billingPayments.razorpayPaymentId, razorpayPaymentId))
    .get()
}

/** The payment waiting for a monthly subscription's first charge. */
export async function getCreatedPaymentBySubscription(db: DB, razorpaySubscriptionId: string) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(
      and(
        eq(schema.billingPayments.razorpaySubscriptionId, razorpaySubscriptionId),
        eq(schema.billingPayments.status, 'created'),
        // A waiting payment that already carries a Razorpay payment is one our team must look at, not this.
        isNull(schema.billingPayments.razorpayPaymentId),
      ),
    )
    .orderBy(schema.billingPayments.createdAt)
    .get()
}

/** The newest payment of ours, in any state, for a Razorpay subscription: whose it is and for which plan. */
export async function latestPaymentBySubscription(db: DB, razorpaySubscriptionId: string) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(eq(schema.billingPayments.razorpaySubscriptionId, razorpaySubscriptionId))
    .orderBy(desc(schema.billingPayments.createdAt))
    .get()
}

/** Sets Razorpay's order or subscription id on a payment we just made. */
export async function setPaymentRazorpayIds(
  db: DB,
  id: string,
  ids: { razorpayOrderId?: string; razorpaySubscriptionId?: string },
) {
  await db.update(schema.billingPayments).set(ids).where(eq(schema.billingPayments.id, id))
}

/**
 * Marks a payment paid. True only for the call that changed it: a second call, or a Razorpay payment that
 * already paid another of our payments, gets false and changes nothing. A payment we gave up waiting for
 * (`failed`, after 3 days) can still be paid: the money came, so the couple gets what they paid for.
 *
 * The receipt is written after, with `setInvoice`, by the call that got true: Razorpay sends two messages
 * for every payment at the same moment, and a receipt number taken by the losing call would leave a gap.
 */
export async function markPaid(
  db: DB,
  id: string,
  /** No Razorpay payment when there was nothing to pay (the unused days of Plus covered Pro). */
  paid: { razorpayPaymentId: string | null; paidAt: Date },
): Promise<boolean> {
  try {
    const res = await db
      .update(schema.billingPayments)
      .set({ status: 'paid', ...paid })
      .where(
        and(eq(schema.billingPayments.id, id), inArray(schema.billingPayments.status, ['created', 'failed'])),
      )
      .run()
    return res.meta.changes > 0
  } catch {
    // The unique index on Razorpay's payment id: that payment is already ours, on another row.
    return false
  }
}

/**
 * The receipt of a paid payment: its number and the copy the receipt page shows; for a plan, also the plan it
 * took over from (null when there was none), so a refund can put that back.
 */
export async function setInvoice(
  db: DB,
  id: string,
  receipt: { invoiceNumber: string; invoice: InvoiceCopy; replaced?: ReplacedPlan | null },
): Promise<void> {
  await db.update(schema.billingPayments).set(receipt).where(eq(schema.billingPayments.id, id))
}

export async function setPaymentStatus(
  db: DB,
  id: string,
  from: PaymentStatus,
  to: PaymentStatus,
  extra: { razorpayRefundId?: string } = {},
): Promise<boolean> {
  const res = await db
    .update(schema.billingPayments)
    .set({ status: to, ...extra })
    .where(and(eq(schema.billingPayments.id, id), eq(schema.billingPayments.status, from)))
    .run()
  return res.meta.changes > 0
}

/**
 * Notes Razorpay's payment id on a payment that stays waiting (the amounts did not match). Admin lists these
 * as "Needs a look". Does nothing if that Razorpay payment is already on another row.
 */
export async function noteRazorpayPayment(db: DB, id: string, razorpayPaymentId: string): Promise<void> {
  try {
    await db
      .update(schema.billingPayments)
      .set({ razorpayPaymentId })
      .where(and(eq(schema.billingPayments.id, id), eq(schema.billingPayments.status, 'created')))
  } catch {
    // the unique index: already noted elsewhere
  }
}

/**
 * A paid payment whose plan could not be started goes back to waiting, so the next try does all of it. It
 * keeps its receipt number for that try, so no number is skipped; the receipt itself waits until then.
 */
export async function revertPaid(db: DB, id: string): Promise<void> {
  await db
    .update(schema.billingPayments)
    .set({ status: 'created', razorpayPaymentId: null, paidAt: null, invoice: null })
    .where(and(eq(schema.billingPayments.id, id), eq(schema.billingPayments.status, 'paid')))
}

export async function deletePayment(db: DB, id: string) {
  await db
    .delete(schema.billingPayments)
    .where(and(eq(schema.billingPayments.id, id), eq(schema.billingPayments.status, 'created')))
}

/** An account's paid and refunded payments, newest first (its receipts). */
export async function listPaidPayments(db: DB, workspaceId: string) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(and(eq(schema.billingPayments.workspaceId, workspaceId), isNotNull(schema.billingPayments.paidAt)))
    .orderBy(desc(schema.billingPayments.paidAt))
    .all()
}

/** The newest paid plan payment of an account: what the running period was bought with. */
export async function latestPlanPayment(db: DB, workspaceId: string) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(
      and(
        eq(schema.billingPayments.workspaceId, workspaceId),
        eq(schema.billingPayments.kind, 'plan'),
        eq(schema.billingPayments.status, 'paid'),
      ),
    )
    .orderBy(desc(schema.billingPayments.paidAt))
    .get()
}

/**
 * The account's last paid plan payment before `before`. For an upgrade paid at `before`, this is the payment
 * whose unused days came off its price (the checkout takes them from the latest paid plan payment).
 */
export async function planPaymentBefore(db: DB, workspaceId: string, before: Date) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(
      and(
        eq(schema.billingPayments.workspaceId, workspaceId),
        eq(schema.billingPayments.kind, 'plan'),
        eq(schema.billingPayments.status, 'paid'),
        lt(schema.billingPayments.paidAt, before),
      ),
    )
    .orderBy(desc(schema.billingPayments.paidAt))
    .get()
}

/** Payments still waiting: made between `from` and `to`. For the daily check. */
export async function createdPaymentsBetween(db: DB, from: Date, to: Date) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(
      and(
        eq(schema.billingPayments.status, 'created'),
        gt(schema.billingPayments.createdAt, from),
        lte(schema.billingPayments.createdAt, to),
      ),
    )
    .all()
}

export async function createdPaymentsBefore(db: DB, before: Date) {
  return db
    .select()
    .from(schema.billingPayments)
    .where(and(eq(schema.billingPayments.status, 'created'), lte(schema.billingPayments.createdAt, before)))
    .all()
}

// ---------------------------------------------------------------- the plan period

export async function getSubscription(db: DB, workspaceId: string) {
  return db
    .select()
    .from(schema.billingSubscriptions)
    .where(eq(schema.billingSubscriptions.workspaceId, workspaceId))
    .get()
}

export async function getSubscriptionByRazorpayId(db: DB, razorpaySubscriptionId: string) {
  return db
    .select()
    .from(schema.billingSubscriptions)
    .where(eq(schema.billingSubscriptions.razorpaySubscriptionId, razorpaySubscriptionId))
    .get()
}

type SubscriptionWrite = Omit<
  typeof schema.billingSubscriptions.$inferInsert,
  'id' | 'createdAt' | 'updatedAt'
>

/** One row per account: made the first time, changed after. Fields left out keep their value. */
export async function upsertSubscription(db: DB, row: SubscriptionWrite): Promise<void> {
  const { workspaceId: _workspaceId, ...rest } = row
  await db
    .insert(schema.billingSubscriptions)
    .values({ id: newId('bsb'), ...row })
    .onConflictDoUpdate({
      target: schema.billingSubscriptions.workspaceId,
      set: { ...rest, updatedAt: new Date() },
    })
}

export async function updateSubscription(
  db: DB,
  workspaceId: string,
  set: Partial<Omit<SubscriptionWrite, 'workspaceId'>>,
) {
  await db
    .update(schema.billingSubscriptions)
    .set({ ...set, updatedAt: new Date() })
    .where(eq(schema.billingSubscriptions.workspaceId, workspaceId))
}

/** Plan periods that are not ended yet, for the daily job. */
export async function openSubscriptions(db: DB) {
  return db
    .select()
    .from(schema.billingSubscriptions)
    .where(sql`${schema.billingSubscriptions.status} != 'ended'`)
    .all()
}

/** Ended Pro accounts whose album is waiting to be deleted. */
export async function subscriptionsWithAlbumDelete(db: DB) {
  return db
    .select()
    .from(schema.billingSubscriptions)
    .where(isNotNull(schema.billingSubscriptions.albumDeleteAt))
    .all()
}

/** Sets the account's plan; `paidUntil` (when given) marks "had a plan" and is never cleared. */
export async function setWorkspacePlan(
  db: DB,
  workspaceId: string,
  planId: 'free' | 'plus' | 'pro',
  paidUntil?: string,
) {
  await db
    .update(schema.workspaces)
    .set(paidUntil ? { planId, paidUntil } : { planId })
    .where(eq(schema.workspaces.id, workspaceId))
}

// ---------------------------------------------------------------- coupons

export async function getCouponByCode(db: DB, code: string) {
  return db.select().from(schema.coupons).where(eq(schema.coupons.code, code.trim().toUpperCase())).get()
}

export async function getCoupon(db: DB, id: string) {
  return db.select().from(schema.coupons).where(eq(schema.coupons.id, id)).get()
}

export async function listCoupons(db: DB) {
  return db.select().from(schema.coupons).orderBy(desc(schema.coupons.createdAt)).all()
}

/** The payment status behind this account's use of a code: undefined when it has no use. */
async function couponUseStatus(db: DB, couponId: string, workspaceId: string) {
  return db
    .select({ status: schema.billingPayments.status })
    .from(schema.couponUses)
    .leftJoin(schema.billingPayments, eq(schema.billingPayments.id, schema.couponUses.paymentId))
    .where(and(eq(schema.couponUses.couponId, couponId), eq(schema.couponUses.workspaceId, workspaceId)))
    .get()
}

/**
 * This account has paid with the code before. A use held by a payment that still waits (the couple closed
 * the payment window) does not count: they may try again with the same code.
 */
export async function hasUsedCoupon(db: DB, couponId: string, workspaceId: string) {
  const use = await couponUseStatus(db, couponId, workspaceId)
  return Boolean(use) && use!.status !== 'created'
}

/** Gives back a use that a still-waiting payment holds, so a new try with the same code can take it. */
export async function releaseWaitingCoupon(db: DB, couponId: string, workspaceId: string): Promise<void> {
  const use = await couponUseStatus(db, couponId, workspaceId)
  if (use?.status === 'created') await releaseCoupon(db, couponId, workspaceId)
}

/**
 * Takes one use of a code for an account. One batch (a transaction): the use is written only while the code
 * has uses left and is not ended, and the count goes up only for the use this call wrote. False, and no use
 * row, when the code is used up, ended, or this account has used it before.
 */
export async function claimCoupon(
  db: DB,
  couponId: string,
  workspaceId: string,
  paymentId: string,
): Promise<boolean> {
  const d1 = client(db)
  try {
    const [insert] = await d1.batch([
      d1
        .prepare(
          `INSERT INTO coupon_uses (coupon_id, workspace_id, payment_id)
           SELECT ?1, ?2, ?3
           WHERE EXISTS (
             SELECT 1 FROM coupons
             WHERE id = ?1 AND ended_at IS NULL AND (max_uses IS NULL OR used < max_uses)
           )`,
        )
        .bind(couponId, workspaceId, paymentId),
      d1
        .prepare(
          `UPDATE coupons SET used = used + 1
           WHERE id = ?1 AND EXISTS (
             SELECT 1 FROM coupon_uses WHERE coupon_id = ?1 AND workspace_id = ?2 AND payment_id = ?3
           )`,
        )
        .bind(couponId, workspaceId, paymentId),
    ])
    return (insert?.meta.changes ?? 0) > 0
  } catch {
    // This account already has a use of this code.
    return false
  }
}

/** Gives a use back when the payment was never made. Nothing changes when there was no use. */
export async function releaseCoupon(
  db: DB,
  couponId: string,
  workspaceId: string,
  /** Only when this payment holds the use (a newer try may have taken it over). */
  paymentId: string | null = null,
): Promise<void> {
  const d1 = client(db)
  await d1.batch([
    d1
      .prepare(
        `UPDATE coupons SET used = MAX(0, used - 1)
         WHERE id = ?1 AND EXISTS (
           SELECT 1 FROM coupon_uses
           WHERE coupon_id = ?1 AND workspace_id = ?2 AND (?3 IS NULL OR payment_id = ?3)
         )`,
      )
      .bind(couponId, workspaceId, paymentId),
    d1
      .prepare(
        'DELETE FROM coupon_uses WHERE coupon_id = ?1 AND workspace_id = ?2 AND (?3 IS NULL OR payment_id = ?3)',
      )
      .bind(couponId, workspaceId, paymentId),
  ])
}

// ---------------------------------------------------------------- webhooks

/**
 * Notes that a Razorpay event arrived. False when the same event was already handled to the end; an event
 * whose first try stopped half way may be tried again (the work itself is safe to repeat).
 */
export async function claimWebhook(db: DB, id: string, type: string): Promise<boolean> {
  await db.insert(schema.webhookEvents).values({ id, type, receivedAt: new Date() }).onConflictDoNothing()
  const row = await db
    .select({ done: schema.webhookEvents.done })
    .from(schema.webhookEvents)
    .where(eq(schema.webhookEvents.id, id))
    .get()
  return !row?.done
}

export async function webhookDone(db: DB, id: string): Promise<void> {
  await db.update(schema.webhookEvents).set({ done: true }).where(eq(schema.webhookEvents.id, id))
}

/** Old event ids are no use after Razorpay stops retrying (a day); the nightly clean-up drops them. */
export async function pruneWebhookEvents(db: DB, before: Date) {
  await db.delete(schema.webhookEvents).where(lt(schema.webhookEvents.receivedAt, before))
}

// ---------------------------------------------------------------- pages, addresses and requests of an account

/** Every page of an account, newest publish first: what a plan change has to look at. Ids and states only. */
export async function planPages(db: DB, workspaceId: string) {
  return db
    .select({
      id: schema.events.id,
      slug: schema.events.slug,
      status: schema.events.status,
      publishedAt: schema.events.publishedAt,
      offlineByPlan: schema.events.offlineByPlan,
      passwordHash: schema.events.passwordHash,
    })
    .from(schema.events)
    .where(eq(schema.events.workspaceId, workspaceId))
    .orderBy(desc(schema.events.publishedAt))
    .all()
}

export async function setOfflineByPlan(db: DB, eventId: string, offlineByPlan: boolean) {
  await db.update(schema.events).set({ offlineByPlan }).where(eq(schema.events.id, eventId))
}

/** The own addresses of an account's pages. */
export async function planDomains(db: DB, workspaceId: string) {
  return db
    .select({
      id: schema.domains.id,
      eventId: schema.domains.eventId,
      hostname: schema.domains.hostname,
      status: schema.domains.status,
      pausedByPlan: schema.domains.pausedByPlan,
    })
    .from(schema.domains)
    .innerJoin(schema.events, eq(schema.events.id, schema.domains.eventId))
    .where(eq(schema.events.workspaceId, workspaceId))
    .all()
}

export async function setDomainPaused(db: DB, id: string, pausedByPlan: boolean) {
  await db.update(schema.domains).set({ pausedByPlan }).where(eq(schema.domains.id, id))
}

/** Built for you: paid for (our team's queue shows it), or back to unpaid after a refund. */
export async function setBuildPaid(db: DB, buildId: string, paidAt: Date | null) {
  await db.update(schema.buildRequests).set({ paidAt }).where(eq(schema.buildRequests.id, buildId))
}

// ---------------------------------------------------------------- admin: Payments and Coupons

export type AdminPaymentFilter = 'paid' | 'refunded' | 'created' | 'failed' | 'needs_look'

/**
 * Payments for admin, newest first, 50 a page (51 rows are read, so a 51st says older ones wait), with the
 * buyer's email. `q` finds by part of an email or a
 * receipt number. "Needs a look" is a payment that still waits although Razorpay took money for it.
 */
export async function adminPayments(
  db: DB,
  filter: { status?: AdminPaymentFilter; q?: string; page?: number },
) {
  const p = schema.billingPayments
  const where = []
  if (filter.status === 'needs_look') where.push(eq(p.status, 'created'), isNotNull(p.razorpayPaymentId))
  // "Not paid yet" leaves out the ones that need a look: Razorpay took money for those.
  else if (filter.status === 'created') where.push(eq(p.status, 'created'), isNull(p.razorpayPaymentId))
  else if (filter.status) where.push(eq(p.status, filter.status))
  const q = filter.q?.trim().toLowerCase()
  if (q) {
    const term = `%${q}%`
    where.push(
      sql`(lower(${schema.users.email}) LIKE ${term} OR lower(coalesce(${p.invoiceNumber}, '')) LIKE ${term})`,
    )
  }
  const size = 50
  return db
    .select({ payment: p, email: schema.users.email })
    .from(p)
    .leftJoin(schema.users, eq(schema.users.id, p.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(p.createdAt), desc(sql`${p}.rowid`))
    .limit(size + 1)
    .offset(Math.max(0, filter.page ?? 0) * size)
    .all()
}

/** The account a person owns (their own personal account), for giving a plan by email. */
export async function ownedWorkspace(db: DB, userId: string) {
  return db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.ownerUserId, userId))
    .orderBy(schema.workspaces.createdAt)
    .get()
}

type CouponWrite = Pick<
  typeof schema.coupons.$inferInsert,
  'pct' | 'offPaise' | 'plans' | 'startsAt' | 'endsAt' | 'maxUses'
>

/** Makes a code. Undefined when the code is already taken. */
export async function insertCoupon(
  db: DB,
  row: CouponWrite & { code: string; createdBy: string },
): Promise<CouponRow | undefined> {
  return db
    .insert(schema.coupons)
    .values({ id: newId('cpn'), ...row })
    .onConflictDoNothing()
    .returning()
    .get()
}

/** Changes a code's terms. The code itself, and how often it was used, never change. */
export async function updateCoupon(db: DB, id: string, set: CouponWrite) {
  return db.update(schema.coupons).set(set).where(eq(schema.coupons.id, id)).returning().get()
}

/** Ends a code now: checkout refuses it at once. Uses already made stay. */
export async function endCoupon(db: DB, id: string, at: Date) {
  return db
    .update(schema.coupons)
    .set({ endedAt: at.toISOString() })
    .where(and(eq(schema.coupons.id, id), isNull(schema.coupons.endedAt)))
    .returning()
    .get()
}
