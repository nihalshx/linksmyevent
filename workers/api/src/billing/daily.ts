import {
  allAlbumPhotos,
  createDb,
  createdPaymentsBefore,
  createdPaymentsBetween,
  getEventById,
  getSubscription,
  getUser,
  getWorkspace,
  latestPlanPayment,
  openSubscriptions,
  planPages,
  releaseCoupon,
  setPaymentStatus,
  subscriptionsWithAlbumDelete,
  updateSubscription,
  type DB,
  type PaymentRow,
  type SubscriptionRow,
} from '@linksmyevent/db'
import { accountLink, albumDeletedEmail, albumWarningEmail, planEndingEmail } from '../email'
import type { Env } from '../env'
import { errorLabel } from '../errors'
import { removeAlbumPhotos } from '../routes/album'
import { endPlan, planName } from './apply'
import { dayWords } from './invoice'
import { waitingToStart } from './later-start'
import { razorpayFor } from './razorpay'
import { settle, type SettleDeps } from './settle'

/**
 * The daily plans job (plan 2026-12-03-payments, Task 7), 8:30 pm in India. In order: payments Razorpay never
 * told us about, the "ends soon" emails, plans that have ended, and albums of ended Pro plans. Every account
 * is handled by itself: one failure never stops the rest, and only our own ids are logged. Running it twice
 * changes and sends nothing more.
 */

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE
/** A payment younger than this may still be in the open payment window. */
const LEAVE_ALONE = 15 * MINUTE
/** After this long without being paid, a payment is given up and its code is free again. */
const GIVE_UP = 3 * DAY
/** How many photos are removed in one go (the database takes about 100 values in one question). */
const ALBUM_BATCH = 50

export interface DailyResult {
  ended: number
  reminded: number
  recovered: number
  albumsDeleted: number
}

/** 14 or 3 when that reminder is due, with `sent` the last one that went out (0, 90, 14 or 3). */
function reminderDue(until: string, now: Date, sent: number): 14 | 3 | null {
  const left = Date.parse(until) - now.getTime()
  const due = left <= 3 * DAY ? 3 : left <= 14 * DAY ? 14 : null
  return due && (sent === 0 || sent > due) ? due : null
}

async function ownerEmail(db: DB, workspaceId: string): Promise<string | undefined> {
  const workspace = await getWorkspace(db, workspaceId)
  return workspace ? (await getUser(db, workspace.ownerUserId))?.email : undefined
}

/**
 * Going up with nothing to pay that stopped half way: it got its receipt number (and may have started the
 * plan), then failed, and there is no Razorpay order to ask about. It is finished when nothing has taken its
 * place: no plan payment was paid after it was made, and the account still has a running plan (the one it
 * replaces, or itself half started). Otherwise it is given up after 3 days like any payment.
 */
async function unfinishedSwitch(db: DB, payment: PaymentRow, now: Date): Promise<boolean> {
  if (!payment.invoiceNumber || !payment.workspaceId) return false
  const latest = await latestPlanPayment(db, payment.workspaceId)
  if (latest?.paidAt && latest.paidAt.getTime() > payment.createdAt.getTime()) return false
  const sub = await getSubscription(db, payment.workspaceId)
  return Boolean(sub && sub.status !== 'ended' && Date.parse(sub.currentPeriodEnd) > now.getTime())
}

export async function runBillingDaily(env: Env, deps: SettleDeps, now: Date): Promise<DailyResult> {
  const db = createDb(env.DB)
  const out: DailyResult = { ended: 0, reminded: 0, recovered: 0, albumsDeleted: 0 }
  const failed = (what: string, id: string, error: unknown) =>
    console.error('billing_daily_failed', what, id, errorLabel(error))
  const planUrl = accountLink(env, '/more/plan')

  // ---- 1. Payments the webhook never told us about ----
  const razorpay = razorpayFor(env, deps.fetch)
  const waiting = await createdPaymentsBetween(
    db,
    new Date(now.getTime() - GIVE_UP),
    new Date(now.getTime() - LEAVE_ALONE),
  )
  for (const payment of waiting) {
    if (payment.kind === 'plan' && payment.amountPaise === 0) {
      try {
        if (!(await unfinishedSwitch(db, payment, now))) continue
        const result = await settle(env, db, deps, { payment, razorpayPaymentId: null, amountPaise: 0, now })
        if (result === 'applied') out.recovered++
      } catch (error) {
        failed('switch', payment.id, error)
      }
      continue
    }
    // One that already carries a Razorpay payment is waiting for our team ("Needs a look").
    if (!razorpay || !payment.razorpayOrderId || payment.razorpayPaymentId) continue
    try {
      const paid = (await razorpay.orderPayments(payment.razorpayOrderId)).find(
        (p) => p.status === 'captured',
      )
      if (!paid) continue
      const result = await settle(env, db, deps, {
        payment,
        razorpayPaymentId: paid.id,
        amountPaise: paid.amount,
        now,
      })
      if (result === 'applied') out.recovered++
    } catch (error) {
      failed('payment', payment.id, error)
    }
  }
  for (const payment of await createdPaymentsBefore(db, new Date(now.getTime() - GIVE_UP))) {
    if (payment.razorpayPaymentId) continue
    try {
      // A monthly plan picked again starts when the paid month ends: its first charge pays this one.
      if (await waitingToStart(db, payment, now)) continue
      if (!(await setPaymentStatus(db, payment.id, 'created', 'failed'))) continue
      if (payment.couponId && payment.workspaceId)
        await releaseCoupon(db, payment.couponId, payment.workspaceId, payment.id)
    } catch (error) {
      failed('give_up', payment.id, error)
    }
  }

  // ---- 2 and 3. Plans that end soon, and plans that have ended ----
  for (const sub of await openSubscriptions(db)) {
    try {
      if (sub.status === 'past_due') {
        // A missed monthly payment: the plan stays for its extra days, then ends.
        if (sub.graceUntil && now.getTime() >= Date.parse(sub.graceUntil)) {
          await endPlan(env, db, deps, sub.workspaceId, now)
          out.ended++
        }
        continue
      }
      // A monthly plan that renews by itself: Razorpay says when a payment is missed.
      if (sub.period === 'monthly' && !sub.cancelAtEnd) continue
      if (now.getTime() >= Date.parse(sub.currentPeriodEnd)) {
        await endPlan(env, db, deps, sub.workspaceId, now)
        out.ended++
        continue
      }
      if (await remind(sub)) out.reminded++
    } catch (error) {
      failed('plan', sub.workspaceId, error)
    }
  }

  async function remind(sub: SubscriptionRow): Promise<boolean> {
    const days = reminderDue(sub.currentPeriodEnd, now, sub.reminded)
    if (!days) return false
    // Marked first: an email that fails is not sent twice the next day.
    await updateSubscription(db, sub.workspaceId, { reminded: days })
    const to = await ownerEmail(db, sub.workspaceId)
    if (!to) return false
    await deps.sendEmail(
      env,
      planEndingEmail(to, {
        plan: planName(sub.plan),
        days,
        until: dayWords(sub.currentPeriodEnd),
        url: planUrl,
      }),
    )
    return true
  }

  // ---- 4. Albums of ended Pro plans: two warnings, then the photos are deleted ----
  for (const sub of await subscriptionsWithAlbumDelete(db)) {
    if (!sub.albumDeleteAt || sub.status !== 'ended') continue
    try {
      const to = await ownerEmail(db, sub.workspaceId)
      if (now.getTime() >= Date.parse(sub.albumDeleteAt)) {
        await deleteAlbums(env, db, sub.workspaceId)
        await updateSubscription(db, sub.workspaceId, { albumDeleteAt: null, albumWarned: 0 })
        out.albumsDeleted++
        if (to) await deps.sendEmail(env, albumDeletedEmail(to, planUrl))
        continue
      }
      const days = reminderDue(sub.albumDeleteAt, now, sub.albumWarned)
      if (!days) continue
      await updateSubscription(db, sub.workspaceId, { albumWarned: days })
      if (to)
        await deps.sendEmail(
          env,
          albumWarningEmail(to, { days, on: dayWords(sub.albumDeleteAt), url: planUrl }),
        )
    } catch (error) {
      failed('album', sub.workspaceId, error)
    }
  }
  return out
}

/** Deletes every album photo of an account's pages (files, rows, face groups). Nothing else is touched. */
async function deleteAlbums(env: Env, db: DB, workspaceId: string) {
  for (const page of await planPages(db, workspaceId)) {
    const ids = (await allAlbumPhotos(db, page.id)).map((p) => p.id)
    for (let i = 0; i < ids.length; i += ALBUM_BATCH) {
      const event = await getEventById(db, page.id)
      if (!event) break
      await removeAlbumPhotos(env, db, event, ids.slice(i, i + ALBUM_BATCH))
    }
  }
}
