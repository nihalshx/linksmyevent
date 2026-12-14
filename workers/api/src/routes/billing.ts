import {
  bestDiscount,
  BUILD_PRICE_PAISE,
  liveOffer,
  PLAN_PRICES,
  upgradeCredit,
  type Coupon,
  type CouponItem,
  type Offer,
  type PaidPlan,
  PRO_CLOSED,
} from '@linksmyevent/content'
import {
  claimCoupon,
  createDb,
  createPayment,
  deletePayment,
  ensurePersonalWorkspace,
  getBuild,
  getCouponByCode,
  getPayment,
  getRole,
  getSubscription,
  getWorkspace,
  hasUsedCoupon,
  isFlagOn,
  latestPaymentBySubscription,
  latestPlanPayment,
  listOffers,
  listPaidPayments,
  releaseCoupon,
  releaseWaitingCoupon,
  setPaymentRazorpayIds,
  updateSubscription,
  type CouponRow,
  type DB,
  type PaymentRow,
  type SubscriptionRow,
} from '@linksmyevent/db'
import type { schema } from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { paymentLine, planName } from '../billing/apply'
import { dayWords, invoicePage } from '../billing/invoice'
import {
  RazorpayError,
  razorpayFor,
  razorpayKeys,
  validOrderSignature,
  validSubscriptionSignature,
  type Razorpay,
} from '../billing/razorpay'
import { followLaterStart, laterStart, waitingToStart } from '../billing/later-start'
import { settle, type SettleDeps } from '../billing/settle'
import { apiError } from '../errors'

/**
 * Plan and billing, the account's side (plan 2026-12-03-payments, Tasks 4 and 6; board PlanBilling). Razorpay's
 * own checkout window takes the money; we never see card or UPI details. Every amount is worked out here
 * from `PLAN_PRICES`: the browser never sends a price. Only the account's owner pays; a helper reads the
 * plan. Everything is closed until the `payments_on` switch is on and the keys are set.
 */

type C = Context<AppEnv>
const DAY_MS = 24 * 60 * 60 * 1000
/** A yearly plan can be bought again in its last 30 days. */
const RENEW_DAYS = 30

const COUPON_ERRORS = {
  coupon_unknown: 'We don’t know that code.',
  coupon_ended: 'That code has ended.',
  coupon_used: 'You have already used that code.',
  coupon_not_for: 'That code is not for this.',
} as const
type CouponError = keyof typeof COUPON_ERRORS

const Item = z.enum(['plus', 'pro', 'build'])
const QuoteSchema = z.object({
  item: Item,
  period: z.enum(['yearly', 'monthly']).optional(),
  coupon: z.string().trim().max(40).optional(),
  workspace: z.string().max(60).optional(),
})
const WorkspaceSchema = z.object({ workspace: z.string().max(60).optional() })
/** Razorpay wants a number of charges for a subscription: five years of months, then the couple picks again. */
const MONTHLY_CYCLES = 60
const CheckoutSchema = QuoteSchema.extend({ buildRequestId: z.string().max(60).optional() })
const ConfirmSchema = z.object({
  paymentId: z.string().max(60),
  razorpayPaymentId: z.string().min(1).max(60),
  razorpaySignature: z.string().min(1).max(200),
  /** Monthly: sent by the checkout window. The signature is checked against the id we stored, not this. */
  razorpaySubscriptionId: z.string().max(60).optional(),
  workspace: z.string().max(60).optional(),
})

const toCoupon = (row: CouponRow): Coupon => ({
  code: row.code,
  pct: row.pct,
  offPaise: row.offPaise,
  plans: row.plans,
  startsAt: row.startsAt,
  endsAt: row.endsAt,
  endedAt: row.endedAt,
  maxUses: row.maxUses,
})

/** The plan period that is running now, or null (none yet, or ended). */
export function runningPlan(sub: SubscriptionRow | undefined): SubscriptionRow | null {
  return sub && sub.status !== 'ended' ? sub : null
}

/** Payments are open: the switch is on and this environment has its Razorpay keys. */
export async function paymentsOpen(c: C, db: DB, fetchImpl: typeof fetch): Promise<Razorpay | null> {
  if (!(await isFlagOn(db, 'payments_on'))) return null
  return razorpayFor(c.env, fetchImpl)
}

interface Price {
  listPaise: number
  payPaise: number
  offPaise: number
  creditPaise: number
  from: 'offer' | 'coupon' | null
  couponError?: CouponError
  coupon: CouponRow | null
  offer: Offer | null
}

/**
 * What something costs this account right now: the list price, the bigger of the running offer and the
 * coupon (yearly plans and Built for you only), and the unused days of a Plus year when going up to Pro.
 */
export async function priceFor(
  db: DB,
  input: {
    workspaceId: string
    item: CouponItem
    period: 'yearly' | 'monthly' | null
    couponCode?: string
    now: Date
  },
): Promise<Price> {
  const { item, period, now } = input
  const listPaise = item === 'build' ? BUILD_PRICE_PAISE : PLAN_PRICES[item][period ?? 'yearly']
  const offer = liveOffer(await listOffers(db), now)

  let coupon: CouponRow | null = null
  let couponError: CouponError | undefined
  if (input.couponCode) {
    const row = await getCouponByCode(db, input.couponCode)
    const at = now.getTime()
    if (!row) couponError = 'coupon_unknown'
    else if (
      row.endedAt ||
      at >= Date.parse(row.endsAt) ||
      at < Date.parse(row.startsAt) ||
      (row.maxUses !== null && row.used >= row.maxUses)
    )
      couponError = 'coupon_ended'
    else if (await hasUsedCoupon(db, row.id, input.workspaceId)) couponError = 'coupon_used'
    else if (period === 'monthly' || !row.plans.includes(item)) couponError = 'coupon_not_for'
    else coupon = row
  }

  const discount = (withCoupon: boolean) =>
    bestDiscount({
      item,
      period,
      listPaise,
      offer,
      coupon: withCoupon && coupon ? toCoupon(coupon) : null,
      now,
    })
  let best = discount(true)

  // Going up from a paid Plus year to a Pro year: the unused days of Plus come off.
  let creditPaise = 0
  if (item === 'pro' && period === 'yearly') {
    const sub = runningPlan(await getSubscription(db, input.workspaceId))
    if (sub?.plan === 'plus' && sub.period === 'yearly') {
      const paid = await latestPlanPayment(db, input.workspaceId)
      if (paid?.paidAt && paid.plan === 'plus' && paid.period === 'yearly') {
        const credit = (pricePaise: number) =>
          upgradeCredit(paid.amountPaise, paid.paidAt!.toISOString(), sub.currentPeriodEnd, now, pricePaise)
        creditPaise = credit(best.payPaise)
        // The days cover Pro even without the code: the code changes nothing, so it is not used up.
        if (best.from === 'coupon' && best.payPaise - creditPaise <= 0) {
          const plain = discount(false)
          if (plain.payPaise - credit(plain.payPaise) <= 0) {
            best = plain
            creditPaise = credit(plain.payPaise)
          }
        }
      }
    }
  }
  return {
    listPaise,
    payPaise: best.payPaise - creditPaise,
    offPaise: best.offPaise,
    creditPaise,
    from: best.from,
    ...(couponError ? { couponError } : {}),
    coupon: best.from === 'coupon' ? coupon : null,
    offer: best.from === 'offer' ? offer : null,
  }
}

/**
 * A paid year of Plus with more than its last 30 days left goes up to Pro by the year, where the unused
 * days come off. Pro monthly would start today and throw that paid year away (seen on staging, 5 Dec 2026).
 */
function keepsYear(sub: SubscriptionRow | null, plan: PaidPlan, period: 'yearly' | 'monthly', now: Date) {
  return (
    sub?.plan === 'plus' &&
    sub.period === 'yearly' &&
    plan === 'pro' &&
    period === 'monthly' &&
    Date.parse(sub.currentPeriodEnd) - now.getTime() > RENEW_DAYS * DAY_MS
  )
}

/** Why this account cannot buy this plan now, in plain words, or null when it can. */
function haveIt(sub: SubscriptionRow | null, plan: PaidPlan, period: 'yearly' | 'monthly', now: Date) {
  if (!sub) return null
  const until = `until ${dayWords(sub.currentPeriodEnd)}.`
  // No "go down to Plus" button: a couple stops auto-renew or lets the year end, then picks Plus.
  if (sub.plan === 'pro' && plan === 'plus') return `You already have Pro ${until}`
  if (sub.plan !== plan) return null // Plus going up to Pro
  // The same plan again: a year can be renewed in its last 30 days; anything else waits for the end.
  const lastDays = Date.parse(sub.currentPeriodEnd) - now.getTime() <= RENEW_DAYS * DAY_MS
  const autoRenews = sub.period === 'monthly' && !sub.cancelAtEnd
  if (period === 'yearly' && !autoRenews && lastDays) return null
  // Auto-renew was stopped: a stopped subscription cannot be started again at Razorpay, so the couple picks
  // the monthly plan again. The new month is added after the one they have paid for.
  if (period === 'monthly' && sub.period === 'monthly' && sub.cancelAtEnd) return null
  return `You already have ${planName(plan)} ${until}`
}

export function registerBillingRoutes(app: Hono<AppEnv>, deps: SettleDeps) {
  const notReady = (c: C) => apiError(c, 503, 'not_ready', 'Payments are not open yet.')
  const ownerOnly = (c: C) => apiError(c, 403, 'owner_only', 'Only the account owner can pay.')
  const tryAgain = (c: C) =>
    apiError(c, 502, 'try_again', 'We could not reach the payment window. Please try again.')
  const invalid = (c: C) => apiError(c, 400, 'invalid', 'Please choose a plan and try again.')

  /** The account a request is about: the one named, or the person's own. With their role in it. */
  async function accountFor(
    c: C,
    db: DB,
    named?: string,
  ): Promise<{ workspaceId: string; role: schema.Role } | null> {
    const user = c.get('user')
    const workspaceId = named || (await ensurePersonalWorkspace(db, { id: user.id, name: user.name }))
    const role = await getRole(db, workspaceId, user.id)
    return role ? { workspaceId, role } : null
  }

  app.get('/v1/billing', async (c) => {
    const db = createDb(c.env.DB)
    const account = await accountFor(c, db, c.req.query('workspace'))
    if (!account) return apiError(c, 404, 'not_found', 'We could not find that account.')
    const now = new Date()
    const [workspace, subRow, on] = await Promise.all([
      getWorkspace(db, account.workspaceId),
      getSubscription(db, account.workspaceId),
      paymentsOpen(c, db, deps.fetch).then(Boolean),
    ])
    const sub = runningPlan(subRow)
    const owner = account.role === 'owner'
    const offer = liveOffer(await listOffers(db), now)
    const yearlyNow = (plan: PaidPlan) =>
      bestDiscount({
        item: plan,
        period: 'yearly',
        listPaise: PLAN_PRICES[plan].yearly,
        offer,
        coupon: null,
        now,
      }).payPaise
    const plan = workspace?.planId === 'plus' || workspace?.planId === 'pro' ? workspace.planId : 'free'
    const renews = sub?.period === 'monthly' && !sub.cancelAtEnd && sub.status !== 'cancelled'
    const receipts = owner ? await listPaidPayments(db, account.workspaceId) : []
    return c.json({
      on,
      plan,
      period: sub?.period ?? null,
      status: sub?.status ?? null,
      ...(sub ? (renews ? { renewsOn: sub.currentPeriodEnd } : { endsOn: sub.currentPeriodEnd }) : {}),
      ...(sub?.graceUntil ? { graceUntil: sub.graceUntil } : {}),
      cancelAtEnd: sub?.cancelAtEnd ?? false,
      canPay: owner && on,
      /** Monthly needs the two Razorpay plan ids of this environment. */
      monthly: Boolean(c.env.RAZORPAY_PLAN_PLUS_MONTHLY && c.env.RAZORPAY_PLAN_PRO_MONTHLY),
      /** False while staff have closed Pro (owner, 14 Dec 2026): the account does not offer it. */
      pro: !(await isFlagOn(db, PRO_CLOSED)),
      prices: {
        plus: { ...PLAN_PRICES.plus, yearlyNow: yearlyNow('plus') },
        pro: { ...PLAN_PRICES.pro, yearlyNow: yearlyNow('pro') },
        build: { list: BUILD_PRICE_PAISE, now: BUILD_PRICE_PAISE },
      },
      offer: offer?.show.plans ? { name: offer.name, endsAt: offer.endedAt ?? offer.endsAt } : null,
      invoices: receipts
        .filter((p) => p.invoice)
        .map((p) => ({
          id: p.id,
          number: p.invoice!.number,
          date: p.invoice!.date,
          line: p.invoice!.line,
          amountPaise: p.invoice!.amountPaise,
          refunded: p.status === 'refunded',
        })),
      memory: plan === 'free' && Boolean(workspace?.paidUntil),
    })
  })

  app.post('/v1/billing/quote', async (c) => {
    const parsed = QuoteSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return invalid(c)
    const db = createDb(c.env.DB)
    const account = await accountFor(c, db, parsed.data.workspace)
    if (!account) return apiError(c, 404, 'not_found', 'We could not find that account.')
    const { item } = parsed.data
    const price = await priceFor(db, {
      workspaceId: account.workspaceId,
      item,
      period: item === 'build' ? null : (parsed.data.period ?? 'yearly'),
      couponCode: parsed.data.coupon,
      now: new Date(),
    })
    return c.json({
      listPaise: price.listPaise,
      payPaise: price.payPaise,
      offPaise: price.offPaise,
      creditPaise: price.creditPaise,
      from: price.from,
      ...(price.couponError
        ? { couponError: { code: price.couponError, message: COUPON_ERRORS[price.couponError] } }
        : {}),
    })
  })

  app.post('/v1/billing/checkout', async (c) => {
    const db = createDb(c.env.DB)
    const razorpay = await paymentsOpen(c, db, deps.fetch)
    if (!razorpay) return notReady(c)
    const parsed = CheckoutSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return invalid(c)
    const { item } = parsed.data
    const user = c.get('user')
    const account = await accountFor(c, db, parsed.data.workspace)
    if (!account) return apiError(c, 404, 'not_found', 'We could not find that account.')
    if (account.role !== 'owner') return ownerOnly(c)
    if (c.env.BILLING_LIMITER) {
      const { success } = await c.env.BILLING_LIMITER.limit({ key: account.workspaceId })
      if (!success)
        return apiError(c, 429, 'slow_down', 'That was a lot of tries. Please wait a minute and try again.')
    }
    if (item === 'pro' && (await isFlagOn(db, PRO_CLOSED)))
      return apiError(c, 409, 'pro_closed', 'Pro isn’t offered right now.')
    const now = new Date()
    const period = item === 'build' ? null : (parsed.data.period ?? 'yearly')

    let buildRequestId: string | null = null
    /** Picking the same month again after stopping auto-renew: the new auto-renew starts on this day. */
    let startsOn: string | null = null
    if (item === 'build') {
      const build = parsed.data.buildRequestId ? await getBuild(db, parsed.data.buildRequestId) : undefined
      if (!build || build.userId !== user.id || build.workspaceId !== account.workspaceId)
        return apiError(c, 404, 'not_found', 'We could not find that request.')
      if (build.paidAt) return apiError(c, 409, 'have_it', 'This is already paid for.')
      buildRequestId = build.id
    } else {
      const sub = runningPlan(await getSubscription(db, account.workspaceId))
      const have = haveIt(sub, item, period!, now)
      if (have) return apiError(c, 409, 'have_it', have)
      if (keepsYear(sub, item, period!, now))
        return apiError(
          c,
          409,
          'pay_yearly',
          'You pay for Plus by the year, so go up to Pro yearly. The days of Plus you have not used come off the price.',
        )
      if (period === 'monthly') startsOn = laterStart(sub, item, now)
    }

    const price = await priceFor(db, {
      workspaceId: account.workspaceId,
      item,
      period,
      couponCode: parsed.data.coupon,
      now,
    })
    if (price.couponError) return apiError(c, 400, price.couponError, COUPON_ERRORS[price.couponError])
    // Monthly: Razorpay charges its own plan each month, made once for this environment (scripts/razorpay-plans.mjs).
    const monthlyPlanId =
      period === 'monthly' && item !== 'build'
        ? item === 'pro'
          ? c.env.RAZORPAY_PLAN_PRO_MONTHLY
          : c.env.RAZORPAY_PLAN_PLUS_MONTHLY
        : undefined
    if (period === 'monthly' && !monthlyPlanId) return notReady(c)

    const payment = await createPayment(db, {
      workspaceId: account.workspaceId,
      userId: user.id,
      kind: item === 'build' ? 'build' : 'plan',
      plan: item === 'build' ? null : item,
      period,
      buildRequestId,
      amountPaise: price.payPaise,
      listPaise: price.listPaise,
      couponId: price.coupon?.id ?? null,
      offerId: price.offer?.id ?? null,
      creditPaise: price.creditPaise,
    })
    // From here on, anything that fails leaves nothing behind: no claimed coupon, no waiting payment.
    const undo = async () => {
      if (price.coupon) await releaseCoupon(db, price.coupon.id, account.workspaceId)
      await deletePayment(db, payment.id)
    }
    // A try that was never paid gives its use of the code to this one.
    if (price.coupon) await releaseWaitingCoupon(db, price.coupon.id, account.workspaceId)
    if (price.coupon && !(await claimCoupon(db, price.coupon.id, account.workspaceId, payment.id))) {
      await deletePayment(db, payment.id)
      // Someone took the last use, or this account used it, since we looked.
      const used = await hasUsedCoupon(db, price.coupon.id, account.workspaceId)
      const code: CouponError = used ? 'coupon_used' : 'coupon_ended'
      return apiError(c, 400, code, COUPON_ERRORS[code])
    }
    // The unused days of Plus cover all of Pro (an offer that started after Plus was paid): there is no
    // payment window, the switch happens now and its ₹0 receipt keeps the record. A try that stops half way
    // stays waiting: the daily job finishes it, or gives it up if a new tap took its place.
    if (payment.amountPaise === 0 && payment.kind === 'plan') {
      try {
        await settle(c.env, db, deps, { payment, razorpayPaymentId: null, amountPaise: 0, now })
      } catch {
        console.error('billing_switch_failed', payment.id)
        return apiError(
          c,
          502,
          'try_again',
          'Something went wrong while switching your plan. Nothing was charged. Please try again in a minute.',
        )
      }
      return c.json({ paymentId: payment.id, amountPaise: 0, plan: item })
    }
    const description = startsOn
      ? `Linksmyevent ${planName(item)}, monthly from ${dayWords(startsOn)}`
      : paymentLine(payment)
    const common = {
      paymentId: payment.id,
      keyId: razorpay.keyId,
      amountPaise: payment.amountPaise,
      name: 'Linksmyevent',
      description,
      prefill: { email: user.email },
    }
    try {
      if (period === 'monthly' && item !== 'build') {
        const subscription = await razorpay.createSubscription({
          planId: monthlyPlanId!,
          totalCount: MONTHLY_CYCLES,
          notes: { payment: payment.id },
          ...(startsOn ? { startAt: Math.floor(Date.parse(startsOn) / 1000) } : {}),
        })
        await setPaymentRazorpayIds(db, payment.id, { razorpaySubscriptionId: subscription.id })
        return c.json({ ...common, subscriptionId: subscription.id, ...(startsOn ? { startsOn } : {}) })
      }
      const order = await razorpay.createOrder({
        amountPaise: payment.amountPaise,
        receipt: payment.id,
        notes: { payment: payment.id },
      })
      await setPaymentRazorpayIds(db, payment.id, { razorpayOrderId: order.id })
      return c.json({ ...common, orderId: order.id })
    } catch (error) {
      await undo()
      if (!(error instanceof RazorpayError)) throw error
      console.error('billing_checkout_failed', error.status)
      return tryAgain(c)
    }
  })

  /**
   * What `confirm` answers with: the plan this payment bought, or for Built for you the plan the account has.
   * (When the webhook is starting the plan at this very moment, the account may still read Free for an
   * instant; the payment says what it will be.)
   */
  const planOf = async (db: DB, payment: PaymentRow) =>
    payment.kind === 'plan' && payment.plan
      ? payment.plan
      : ((payment.workspaceId ? await getWorkspace(db, payment.workspaceId) : undefined)?.planId ?? 'free')

  app.post('/v1/billing/confirm', async (c) => {
    const parsed = ConfirmSchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return invalid(c)
    const db = createDb(c.env.DB)
    const user = c.get('user')
    if (parsed.data.workspace) {
      const role = await getRole(db, parsed.data.workspace, user.id)
      if (role && role !== 'owner') return ownerOnly(c)
    }
    const payment = await getPayment(db, parsed.data.paymentId)
    // Another account's payment is "not found": we never say that it exists.
    if (!payment || payment.userId !== user.id || !payment.workspaceId)
      return apiError(c, 404, 'not_found', 'We could not find that payment.')
    if ((await getRole(db, payment.workspaceId, user.id)) !== 'owner') return ownerOnly(c)
    const secret = razorpayKeys(c.env).keySecret
    const razorpay = razorpayFor(c.env, deps.fetch)
    if (!secret || !razorpay) return notReady(c)
    return payment.razorpaySubscriptionId
      ? confirmSubscription(c, db, razorpay, secret, payment, parsed.data)
      : confirmOrder(c, db, razorpay, secret, payment, parsed.data)
  })

  /** Monthly: the checkout window's answer for the first charge of a subscription. */
  async function confirmSubscription(
    c: C,
    db: DB,
    razorpay: Razorpay,
    secret: string,
    payment: PaymentRow,
    sent: z.infer<typeof ConfirmSchema>,
  ) {
    const subscriptionId = payment.razorpaySubscriptionId!
    // Signed by Razorpay over the payment and the subscription id we stored: proof this payment is for it.
    if (
      !(await validSubscriptionSignature(
        sent.razorpayPaymentId,
        subscriptionId,
        sent.razorpaySignature,
        secret,
      ))
    )
      return apiError(c, 400, 'bad_signature', 'We could not confirm that payment. Please write to us.')
    if (payment.status === 'paid') return c.json({ plan: await planOf(db, payment) })
    let paid: Awaited<ReturnType<Razorpay['fetchPayment']>>
    try {
      paid = await razorpay.fetchPayment(sent.razorpayPaymentId)
    } catch (error) {
      if (!(error instanceof RazorpayError)) throw error
      return tryAgain(c)
    }
    // A subscription that starts when the paid month ends: today's payment is only Razorpay's check of the
    // card or bank, which it may already have given back.
    const waits = await waitingToStart(db, payment, new Date())
    if (!['captured', 'authorized', ...(waits ? ['refunded'] : [])].includes(paid.status))
      return apiError(c, 400, 'not_paid', 'That payment has not gone through yet.')
    if (paid.amount !== payment.amountPaise) {
      if (waits) {
        await followLaterStart(db, waits, subscriptionId)
        return c.json({ plan: await planOf(db, payment), renewsOn: waits.currentPeriodEnd })
      }
      // Another amount is the mandate's own sign-up payment (a bank mandate, seen on staging 5 Dec 2026): the
      // month's charge follows as `subscription.charged`, which pays this payment and still checks its amount.
      return c.json({ waiting: true }, 202)
    }
    await settle(c.env, db, deps, {
      payment,
      razorpayPaymentId: paid.id,
      amountPaise: paid.amount,
      now: new Date(),
      razorpaySubscriptionId: subscriptionId,
    })
    return c.json({ plan: await planOf(db, payment) })
  }

  /** Stop auto-renew: Razorpay takes no more payments, and the plan runs to the end of the month paid for. */
  app.post('/v1/billing/cancel', async (c) => {
    const parsed = WorkspaceSchema.safeParse(await c.req.json().catch(() => ({})))
    if (!parsed.success) return invalid(c)
    const db = createDb(c.env.DB)
    const account = await accountFor(c, db, parsed.data.workspace)
    if (!account) return apiError(c, 404, 'not_found', 'We could not find that account.')
    if (account.role !== 'owner') return ownerOnly(c)
    const sub = runningPlan(await getSubscription(db, account.workspaceId))
    if (!sub || sub.period !== 'monthly' || !sub.razorpaySubscriptionId)
      return apiError(
        c,
        409,
        'no_auto_renew',
        'This plan does not renew by itself. There is nothing to stop.',
      )
    if (sub.cancelAtEnd) return c.json({ endsOn: sub.currentPeriodEnd })
    const razorpay = razorpayFor(c.env, deps.fetch)
    if (!razorpay) return notReady(c)
    // Picked again but not started yet (it starts when the paid month ends): it has no month to finish, so
    // Razorpay stops it at once. The plan still runs to the end of the month paid for.
    const started = (await latestPaymentBySubscription(db, sub.razorpaySubscriptionId))?.status === 'paid'
    try {
      await razorpay.cancelSubscription(sub.razorpaySubscriptionId, started)
    } catch (error) {
      if (!(error instanceof RazorpayError)) throw error
      console.error('billing_cancel_failed', error.status)
      return apiError(c, 502, 'try_again', 'We could not reach Razorpay to stop it. Please try again.')
    }
    await updateSubscription(db, account.workspaceId, { cancelAtEnd: true })
    return c.json({ endsOn: sub.currentPeriodEnd })
  })

  /** A stopped subscription cannot be started again at Razorpay: the screen offers the plan again. */
  app.post('/v1/billing/resume', (c) =>
    apiError(c, 409, 'pick_again', 'Auto-renew cannot be turned back on. Please choose your plan again.'),
  )

  async function confirmOrder(
    c: C,
    db: DB,
    razorpay: Razorpay,
    secret: string,
    payment: PaymentRow,
    sent: z.infer<typeof ConfirmSchema>,
  ) {
    const badSignature = () =>
      apiError(c, 400, 'bad_signature', 'We could not confirm that payment. Please write to us.')
    // The signature is checked against the order id we stored, never one the browser sends.
    if (
      !payment.razorpayOrderId ||
      !(await validOrderSignature(
        payment.razorpayOrderId,
        sent.razorpayPaymentId,
        sent.razorpaySignature,
        secret,
      ))
    )
      return badSignature()
    if (payment.status === 'paid') return c.json({ plan: await planOf(db, payment) })
    let paid: Awaited<ReturnType<Razorpay['fetchPayment']>>
    try {
      paid = await razorpay.fetchPayment(sent.razorpayPaymentId)
    } catch (error) {
      if (!(error instanceof RazorpayError)) throw error
      // Razorpay's webhook, or the daily check, will start the plan.
      return tryAgain(c)
    }
    if (!['captured', 'authorized'].includes(paid.status) || paid.order_id !== payment.razorpayOrderId)
      return apiError(c, 400, 'not_paid', 'That payment has not gone through yet.')
    const result = await settle(c.env, db, deps, {
      payment,
      razorpayPaymentId: paid.id,
      amountPaise: paid.amount,
      now: new Date(),
    })
    if (result === 'amount_mismatch')
      return apiError(
        c,
        409,
        'needs_look',
        'Something does not add up with that payment. Our team will look.',
      )
    return c.json({ plan: await planOf(db, payment) })
  }

  app.get('/v1/billing/invoices/:id', async (c) => {
    const db = createDb(c.env.DB)
    const payment = await getPayment(db, c.req.param('id'))
    const role = payment?.workspaceId ? await getRole(db, payment.workspaceId, c.get('user').id) : null
    if (!payment?.invoice || role !== 'owner')
      return apiError(c, 404, 'not_found', 'We could not find that receipt.')
    const extras = {
      refunded: payment.status === 'refunded',
      listPaise: payment.listPaise,
      creditPaise: payment.creditPaise,
    }
    return c.html(invoicePage(payment.invoice, extras), 200, {
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    })
  })
}
