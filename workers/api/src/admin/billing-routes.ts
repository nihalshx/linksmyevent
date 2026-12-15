import { COUPON_ITEMS, CouponSchema, DAY_PATTERN, friendlyIssues } from '@linksmyevent/content'
import {
  adminPayments,
  paymentsSummary,
  createDb,
  endCoupon,
  getCoupon,
  getPayment,
  getSubscription,
  getUserByEmail,
  getWorkspace,
  insertCoupon,
  latestPlanPayment,
  listCoupons,
  ownedWorkspace,
  planPaymentBefore,
  setBuildPaid,
  setPaymentStatus,
  updateCoupon,
  type AdminPaymentFilter,
  type CouponRow,
} from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { endPlan, paymentLine, planName, startPlan } from '../billing/apply'
import { dayWords } from '../billing/invoice'
import { RazorpayError, razorpayFor } from '../billing/razorpay'
import type { SettleDeps } from '../billing/settle'
import { apiError } from '../errors'
import type { Audit } from './website'

/**
 * Admin: Payments and Coupons (plan 2026-12-03-payments, Task 8; boards AdminPayments and AdminCoupons).
 * Finance and super admins refund, give a plan and make codes; support reads payments with the email half
 * hidden. Nothing Razorpay sent is shown or written to the audit log: our own ids, the plan, the day and the
 * amount only, with the reason the staff member wrote.
 */
type C = Context<AppEnv>
type BillingPermission = 'payments.read' | 'payments.refund' | 'payments.extend' | 'coupons.write'
type BillingGuard = (action: BillingPermission) => (c: C) => Response | null

const STATUSES: readonly AdminPaymentFilter[] = ['paid', 'refunded', 'created', 'failed', 'needs_look']
const reasonOf = (raw: unknown) => (typeof raw === 'string' ? raw.trim().slice(0, 500) : '')
/** a***@example.com: enough for support to recognise an account, not enough to copy it. */
const maskEmail = (email: string) => {
  const [name = '', domain = ''] = email.split('@')
  return `${name.slice(0, 1)}${'*'.repeat(Math.max(3, name.length - 1))}@${domain}`
}
/** The end of that day in India (23:59:59 IST), as an ISO time. */
const endOfDayIndia = (day: string) => `${day}T18:29:59.000Z`

const ExtendSchema = z.object({
  plan: z.enum(['plus', 'pro']),
  until: z.string().regex(DAY_PATTERN),
})
const CouponBody = z.object({
  code: z.string().trim().max(40),
  pct: z.number().nullable().optional(),
  offPaise: z.number().nullable().optional(),
  plans: z.array(z.enum(COUPON_ITEMS)).max(COUPON_ITEMS.length),
  startsAt: z.string().max(40),
  endsAt: z.string().max(40),
  maxUses: z.number().nullable().optional(),
})

const couponView = (c: CouponRow) => ({
  id: c.id,
  code: c.code,
  pct: c.pct,
  offPaise: c.offPaise,
  plans: c.plans,
  startsAt: c.startsAt,
  endsAt: c.endsAt,
  endedAt: c.endedAt,
  maxUses: c.maxUses,
  used: c.used,
})

export function registerAdminBillingRoutes(
  app: Hono<AppEnv>,
  { guard, audit, deps }: { guard: BillingGuard; audit: Audit; deps: SettleDeps },
) {
  // ---------------------------------------------------------------- payments
  app.get('/v1/admin/payments', async (c) => {
    const no = guard('payments.read')(c)
    if (no) return no
    const status = c.req.query('status') || undefined
    if (status && !STATUSES.includes(status as AdminPaymentFilter))
      return apiError(c, 400, 'invalid', 'We don’t know that status.')
    const page = Math.max(0, Number.parseInt(c.req.query('page') ?? '0', 10) || 0)
    const rows = await adminPayments(createDb(c.env.DB), {
      status: status as AdminPaymentFilter | undefined,
      q: c.req.query('q')?.slice(0, 100),
      page,
    })
    // Support sees who it is only in part; finance and super admins see the email.
    const full = c.get('staff').role !== 'support'
    return c.json({
      page,
      more: rows.length > 50,
      payments: rows.slice(0, 50).map(({ payment: p, email }) => ({
        id: p.id,
        date: (p.paidAt ?? p.createdAt).toISOString(),
        email: email ? (full ? email : maskEmail(email)) : null,
        what: paymentLine(p),
        amountPaise: p.amountPaise,
        // the price before anything was taken off, and the unused days of the old plan (an upgrade)
        listPaise: p.listPaise,
        creditPaise: p.creditPaise,
        status: p.status,
        invoiceNumber: p.invoiceNumber,
        needsLook: p.status === 'created' && p.razorpayPaymentId !== null,
        workspaceId: p.workspaceId,
        // Refunded while it is the running plan, the account goes back to this; otherwise to Free.
        backTo:
          p.status === 'paid' && p.replaced && Date.parse(p.replaced.until) > Date.now()
            ? { plan: p.replaced.plan, until: p.replaced.until }
            : null,
      })),
    })
  })

  // This month in four numbers, on top of the screen (the new look, 15 Dec 2026).
  app.get('/v1/admin/payments/summary', async (c) => {
    const no = guard('payments.read')(c)
    if (no) return no
    return c.json(await paymentsSummary(createDb(c.env.DB)))
  })

  app.post('/v1/admin/payments/:id/refund', async (c) => {
    const no = guard('payments.refund')(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const payment = await getPayment(db, c.req.param('id'))
    if (!payment) return apiError(c, 404, 'not_found', 'No such payment.')
    const reason = reasonOf(((await c.req.json().catch(() => ({}))) as { reason?: unknown }).reason)
    if (!reason) return apiError(c, 400, 'reason_needed', 'Write why, for the audit log.')
    if (payment.status === 'refunded')
      return apiError(c, 409, 'already_refunded', 'This payment is already refunded.')
    // An upgrade the unused days of the old plan covered in full: nothing was paid, so undoing it moves no money.
    const nothingPaid = payment.kind === 'plan' && payment.amountPaise === 0
    if (payment.status !== 'paid' || (!nothingPaid && !payment.razorpayPaymentId))
      return apiError(c, 409, 'not_paid', 'Only a paid payment can be refunded.')
    const razorpay = nothingPaid ? null : razorpayFor(c.env, deps.fetch)
    if (!nothingPaid && !razorpay) return apiError(c, 503, 'not_ready', 'Payments are not set up here.')

    // Was this the payment the running plan was bought with? (Asked before anything changes.)
    const latest =
      payment.kind === 'plan' && payment.workspaceId
        ? await latestPlanPayment(db, payment.workspaceId)
        : undefined
    // Its unused days paid for an upgrade that still runs: the couple would keep the upgrade and have the money
    // for those days back too. That upgrade is refunded (or undone) first, which takes them back to this plan.
    if (
      payment.workspaceId &&
      latest &&
      latest.id !== payment.id &&
      latest.creditPaise > 0 &&
      latest.paidAt
    ) {
      const sub = await getSubscription(db, payment.workspaceId)
      const source = await planPaymentBefore(db, payment.workspaceId, latest.paidAt)
      if (sub && sub.status !== 'ended' && source?.id === payment.id)
        return apiError(
          c,
          409,
          'upgrade_first',
          `This payment’s unused days paid for the upgrade to ${planName(latest.plan ?? 'pro')} on ${dayWords(latest.paidAt)}. ${latest.amountPaise === 0 ? 'Undo' : 'Refund'} that upgrade first.`,
        )
    }
    // Marked first, so two people pressing Refund together cannot both send one.
    if (!(await setPaymentStatus(db, payment.id, 'paid', 'refunded')))
      return apiError(c, 409, 'already_refunded', 'This payment is already refunded.')
    if (razorpay && payment.razorpayPaymentId) {
      try {
        const refund = await razorpay.refund(payment.razorpayPaymentId, payment.amountPaise)
        await setPaymentStatus(db, payment.id, 'refunded', 'refunded', { razorpayRefundId: refund.id })
      } catch (error) {
        await setPaymentStatus(db, payment.id, 'refunded', 'paid')
        if (!(error instanceof RazorpayError)) throw error
        console.error('billing_refund_failed', payment.id, error.status)
        return apiError(
          c,
          502,
          'try_again',
          'Razorpay did not take the refund. Nothing was changed. Try again.',
        )
      }
    }

    if (payment.kind === 'build') {
      if (payment.buildRequestId) await setBuildPaid(db, payment.buildRequestId, null)
    } else if (payment.workspaceId && latest?.id === payment.id) {
      // The plan this payment bought ends now; a monthly plan is also stopped at Razorpay at once. If it took
      // over a plan that still has days left (an upgrade, an early renewal), the account goes back to that.
      const now = new Date()
      const backTo =
        payment.replaced && Date.parse(payment.replaced.until) > now.getTime() ? payment.replaced : undefined
      await endPlan(c.env, db, deps, payment.workspaceId, now, backTo)
    }
    const details = {
      plan: payment.kind === 'build' ? 'build' : payment.plan,
      amountPaise: payment.amountPaise,
      reason,
    }
    if (nothingPaid) await audit(c, 'payment.undo', 'payment', payment.id, details)
    else await audit(c, 'payment.refund', 'payment', payment.id, details)
    return c.json({ ok: true })
  })

  // ---------------------------------------------------------------- giving a plan
  app.get('/v1/admin/billing/account', async (c) => {
    const no = guard('payments.extend')(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const user = await getUserByEmail(db, (c.req.query('email') ?? '').slice(0, 200))
    const workspace = user ? await ownedWorkspace(db, user.id) : undefined
    if (!user || !workspace) return apiError(c, 404, 'not_found', 'No account has that email.')
    const sub = await getSubscription(db, workspace.id)
    const running = sub && sub.status !== 'ended' ? sub : null
    return c.json({
      workspaceId: workspace.id,
      email: user.email,
      plan: workspace.planId,
      period: running?.period ?? null,
      endsOn: running?.currentPeriodEnd ?? null,
    })
  })

  app.post('/v1/admin/workspaces/:id/plan', async (c) => {
    const no = guard('payments.extend')(c)
    if (no) return no
    const input = (await c.req.json().catch(() => ({}))) as Record<string, unknown>
    const parsed = ExtendSchema.safeParse(input)
    if (!parsed.success) return apiError(c, 400, 'invalid', 'Choose Plus or Pro and the day it runs until.')
    const reason = reasonOf(input.reason)
    if (!reason) return apiError(c, 400, 'reason_needed', 'Write why, for the audit log.')
    const db = createDb(c.env.DB)
    const workspace = await getWorkspace(db, c.req.param('id'))
    if (!workspace) return apiError(c, 404, 'not_found', 'No such account.')
    const now = new Date()
    const until = endOfDayIndia(parsed.data.until)
    if (!(Date.parse(until) > now.getTime()))
      return apiError(c, 400, 'invalid', 'Choose a day in the future.')
    const sub = await getSubscription(db, workspace.id)
    const running = sub && sub.status !== 'ended' ? sub : null
    // A plan Razorpay renews each month would keep charging under a gift: it must be stopped first.
    if (running?.period === 'monthly' && !running.cancelAtEnd)
      return apiError(
        c,
        409,
        'pays_monthly',
        'This account pays monthly. Its auto-renew must be stopped first (the couple can do it in Plan and billing).',
      )
    // Extending never shortens what the account already has.
    if (running && Date.parse(until) < Date.parse(running.currentPeriodEnd))
      return apiError(c, 400, 'shorter', 'This account already has a plan until a later day.')
    await startPlan(c.env, db, workspace.id, parsed.data.plan, 'gift', until, now)
    await audit(c, 'plan.extend', 'workspace', workspace.id, {
      plan: parsed.data.plan,
      until: parsed.data.until,
      reason,
    })
    return c.json({ plan: parsed.data.plan, endsOn: until })
  })

  // ---------------------------------------------------------------- coupons
  /** The body as a coupon, with the code in capitals, or the first problem in plain words. */
  async function parseCoupon(c: C, code?: string) {
    const body = CouponBody.safeParse(await c.req.json().catch(() => null))
    const parsed = body.success
      ? CouponSchema.safeParse({
          code: (code ?? body.data.code).toUpperCase(),
          pct: body.data.pct ?? null,
          offPaise: body.data.offPaise ?? null,
          plans: body.data.plans,
          startsAt: body.data.startsAt,
          endsAt: body.data.endsAt,
          endedAt: null,
          maxUses: body.data.maxUses ?? null,
        })
      : null
    if (!parsed?.success) {
      const message = parsed ? friendlyIssues(parsed.error)[0]?.message : undefined
      return { error: apiError(c, 400, 'invalid', message ?? 'This code looks wrong. Please check it.') }
    }
    return { coupon: parsed.data }
  }

  app.get('/v1/admin/coupons', async (c) => {
    const no = guard('payments.read')(c)
    if (no) return no
    return c.json({ coupons: (await listCoupons(createDb(c.env.DB))).map(couponView) })
  })

  app.post('/v1/admin/coupons', async (c) => {
    const no = guard('coupons.write')(c)
    if (no) return no
    const { coupon, error } = await parseCoupon(c)
    if (error) return error
    const { endedAt: _endedAt, ...row } = coupon
    const made = await insertCoupon(createDb(c.env.DB), { ...row, createdBy: c.get('staff').id })
    if (!made) return apiError(c, 409, 'code_taken', 'There is already a code with that name.')
    await audit(c, 'coupon.create', 'coupon', made.id, { code: made.code })
    return c.json({ coupon: couponView(made) })
  })

  app.put('/v1/admin/coupons/:id', async (c) => {
    const no = guard('coupons.write')(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const before = await getCoupon(db, c.req.param('id'))
    if (!before) return apiError(c, 404, 'not_found', 'No such code.')
    // The code itself never changes: couples may already have it.
    const { coupon, error } = await parseCoupon(c, before.code)
    if (error) return error
    const { endedAt: _endedAt, code: _code, ...set } = coupon
    const saved = await updateCoupon(db, before.id, set)
    await audit(c, 'coupon.update', 'coupon', before.id, { code: before.code })
    return c.json({ coupon: couponView(saved ?? before) })
  })

  app.post('/v1/admin/coupons/:id/end', async (c) => {
    const no = guard('coupons.write')(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const before = await getCoupon(db, c.req.param('id'))
    if (!before) return apiError(c, 404, 'not_found', 'No such code.')
    const ended = (await endCoupon(db, before.id, new Date())) ?? before
    await audit(c, 'coupon.end', 'coupon', before.id, { code: before.code })
    return c.json({ coupon: couponView(ended) })
  })
}
