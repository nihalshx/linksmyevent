import { FREE_OPEN_DAYS, newId } from '@linksmyevent/content'
import { and, desc, eq, getTableColumns, gte, inArray, isNull, like, or, sql, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { DB } from './queries'
import * as schema from './schema'

/** Queries behind the admin panel (phase 1 tasks 1.20, 1.21). Callers check staff roles first. */

const since = (days: number) => new Date(Date.now() - days * 86_400_000)
const count = sql<number>`count(*)`

export async function overviewStats(db: DB) {
  const [users, users7, usersToday, live, rsvps, rsvps7, openReports, inReview, newFeedback, openSupport] =
    await db.batch([
      db.select({ n: count }).from(schema.users),
      db
        .select({ n: count })
        .from(schema.users)
        .where(gte(schema.users.createdAt, since(7))),
      db.select({ n: count }).from(schema.users).where(gte(schema.users.createdAt, indiaStarts().today)),
      db.select({ n: count }).from(schema.events).where(eq(schema.events.status, 'live')),
      db.select({ n: count }).from(schema.rsvps),
      db
        .select({ n: count })
        .from(schema.rsvps)
        .where(gte(schema.rsvps.createdAt, since(7))),
      db.select({ n: count }).from(schema.reports).where(eq(schema.reports.status, 'open')),
      db.select({ n: count }).from(schema.templates).where(eq(schema.templates.status, 'in_review')),
      db.select({ n: count }).from(schema.feedback).where(eq(schema.feedback.status, 'new')),
      db.select({ n: count }).from(schema.supportMessages).where(eq(schema.supportMessages.status, 'open')),
    ])
  const n = (rows: { n: number }[]) => Number(rows[0]?.n ?? 0)
  return {
    users: n(users),
    usersThisWeek: n(users7),
    usersToday: n(usersToday),
    liveEvents: n(live),
    rsvps: n(rsvps),
    rsvpsThisWeek: n(rsvps7),
    openReports: n(openReports),
    templatesInReview: n(inReview),
    newFeedback: n(newFeedback),
    openSupport: n(openSupport),
  }
}

/**
 * The first admin screen's new parts (owner, 15 Dec 2026): what is waiting and for how long, who is on which
 * plan, how far the people of the last 30 days got, and what the Pro album stores (our biggest bill).
 */
export async function overviewExtras(db: DB, now = new Date()) {
  const iso = (ms: number) => new Date(+now + ms).toISOString()
  const DAY = 86_400_000
  const w = schema.workspaces
  const sub = schema.billingSubscriptions
  const oldest = sql<string | null>`min(created_at)`
  // Free pauses FREE_OPEN_DAYS after it started: the ones that reach that day within a week, with a live page.
  const pauseFrom = iso(-FREE_OPEN_DAYS * DAY)
  const pauseTo = iso((7 - FREE_OPEN_DAYS) * DAY)
  const u = schema.users
  // Named in full: inside the sub-selects an unqualified "id" would be the inner table's own.
  const owns = sql`from workspaces w join events e on e.workspace_id = w.id where w.owner_user_id = "users"."id"`
  const [reports, support, builds, feedback, plans, pausing, ending, funnel, album, pageRows] =
    await db.batch([
      db.select({ n: count, oldest }).from(schema.reports).where(eq(schema.reports.status, 'open')),
      db
        .select({ n: count, oldest })
        .from(schema.supportMessages)
        .where(eq(schema.supportMessages.status, 'open')),
      db
        .select({ n: count, oldest })
        .from(schema.buildRequests)
        .where(inArray(schema.buildRequests.status, ['new', 'building'])),
      db.select({ n: count, oldest }).from(schema.feedback).where(eq(schema.feedback.status, 'new')),
      db.select({ plan: w.planId, n: count }).from(w).groupBy(w.planId),
      db
        .select({ n: count })
        .from(w)
        .where(
          sql`${w.planId} = 'free' and ${w.freeStartedAt} > ${pauseFrom} and ${w.freeStartedAt} <= ${pauseTo} and exists (select 1 from events e where e.workspace_id = "workspaces"."id" and e.status = 'live')`,
        ),
      db
        .select({ n: count })
        .from(sub)
        .where(
          sql`${sub.status} != 'ended' and ${sub.currentPeriodEnd} > ${iso(0)} and ${sub.currentPeriodEnd} <= ${iso(30 * DAY)}`,
        ),
      db
        .select({
          joined: sql<number>`count(*)`.as('joined'),
          madePage: sql<number>`coalesce(sum(exists (select 1 ${owns})), 0)`.as('made_page'),
          wentLive:
            sql<number>`coalesce(sum(exists (select 1 ${owns} and e.published_at is not null)), 0)`.as(
              'went_live',
            ),
          paid: sql<number>`coalesce(sum(exists (select 1 from workspaces w where w.owner_user_id = "users"."id" and w.paid_until is not null)), 0)`.as(
            'paid',
          ),
        })
        .from(u)
        .where(gte(u.createdAt, new Date(+now - 30 * DAY))),
      db
        .select({
          photos: sql<number>`count(*)`.as('photos'),
          bytes:
            sql<number>`coalesce(sum(${schema.albumPhotos.bytes} + ${schema.albumPhotos.fullBytes}), 0)`.as(
              'bytes',
            ),
        })
        .from(schema.albumPhotos),
      db.select({ status: schema.events.status, n: count }).from(schema.events).groupBy(schema.events.status),
    ])
  const pagesAt = (status: string) => Number(pageRows.find((r) => r.status === status)?.n ?? 0)
  const need = (rows: { n: number; oldest: string | null }[]) => ({
    count: Number(rows[0]?.n ?? 0),
    oldest: rows[0]?.oldest ?? null,
  })
  const on = (plan: string) => Number(plans.find((r) => r.plan === plan)?.n ?? 0)
  const f = funnel[0]
  return {
    needs: { reports: need(reports), support: need(support), builds: need(builds), feedback: need(feedback) },
    plans: {
      free: on('free'),
      plus: on('plus'),
      pro: on('pro'),
      freePausing: Number(pausing[0]?.n ?? 0),
      endingSoon: Number(ending[0]?.n ?? 0),
    },
    funnel: {
      joined: Number(f?.joined ?? 0),
      madePage: Number(f?.madePage ?? 0),
      wentLive: Number(f?.wentLive ?? 0),
      paid: Number(f?.paid ?? 0),
    },
    album: { photos: Number(album[0]?.photos ?? 0), bytes: Number(album[0]?.bytes ?? 0) },
    pages: {
      draft: pagesAt('draft'),
      live: pagesAt('live'),
      unpublished: pagesAt('unpublished'),
      taken_down: pagesAt('taken_down'),
    },
  }
}

/** Midnight today and on the 1st of this month in India, where the owner counts a day. */
export function indiaStarts(now = new Date()) {
  const shift = 5.5 * 3_600_000
  const local = new Date(+now + shift)
  const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
  const month = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1)
  const lastMonth = Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - 1, 1)
  return {
    today: new Date(day - shift),
    month: new Date(month - shift),
    lastMonth: new Date(lastMonth - shift),
    /** The India dates of the last `n` days, oldest first, as YYYY-MM-DD. */
    days: (n: number) =>
      Array.from({ length: n }, (_, i) =>
        new Date(day - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10),
      ),
  }
}

/**
 * Money on the first admin screen (owner, 6 Dec 2026). "Kept" is what was paid and not refunded.
 * It is not profit: Razorpay's fee, tax and running costs are not known here.
 */
export async function moneyStats(db: DB, now = new Date()) {
  const { today, month, lastMonth, days } = indiaStarts(now)
  const dates = days(30)
  const p = schema.billingPayments
  const indiaDate = sql<string>`date(${p.paidAt}, '+330 minutes')`
  const paid = sql`${p.status} = 'paid'`
  const sumIf = (cond: SQL) =>
    sql<number>`coalesce(sum(case when ${cond} then ${p.amountPaise} else 0 end), 0)`
  const countIf = (cond: SQL) => sql<number>`coalesce(sum(case when ${cond} then 1 else 0 end), 0)`
  const from = (start: Date) => sql`${paid} and ${p.paidAt} >= ${start.toISOString()}`
  const sale = sql`${paid} and ${p.amountPaise} > 0`
  const [money, plans, perDay] = await db.batch([
    db
      .select({
        // Named columns: D1 folds two columns with the same text into one.
        keptPaise: sumIf(paid).as('kept'),
        refundedPaise: sumIf(sql`${p.status} = 'refunded'`).as('refunded'),
        monthPaise: sumIf(from(month)).as('month'),
        lastMonthPaise: sumIf(sql`${from(lastMonth)} and ${p.paidAt} < ${month.toISOString()}`).as(
          'last_month',
        ),
        todayPaise: sumIf(from(today)).as('today'),
        sales: countIf(sale).as('sales'),
        salesToday: countIf(sql`${sale} and ${p.paidAt} >= ${today.toISOString()}`).as('sales_today'),
      })
      .from(p),
    db
      .select({ plan: schema.billingSubscriptions.plan, n: count })
      .from(schema.billingSubscriptions)
      .where(sql`${schema.billingSubscriptions.status} != 'ended'`)
      .groupBy(schema.billingSubscriptions.plan),
    db
      .select({ day: indiaDate.as('day'), paise: sql<number>`sum(${p.amountPaise})`.as('paise') })
      .from(p)
      .where(sql`${paid} and ${indiaDate} >= ${dates[0]}`)
      .groupBy(sql`1`),
  ])
  const byDay = new Map(perDay.map((r) => [r.day, Number(r.paise)]))
  const running = (plan: string) => Number(plans.find((r) => r.plan === plan)?.n ?? 0)
  const m = money[0]
  return {
    keptPaise: Number(m?.keptPaise ?? 0),
    refundedPaise: Number(m?.refundedPaise ?? 0),
    monthPaise: Number(m?.monthPaise ?? 0),
    lastMonthPaise: Number(m?.lastMonthPaise ?? 0),
    days: dates.map((day) => ({ day, paise: byDay.get(day) ?? 0 })),
    todayPaise: Number(m?.todayPaise ?? 0),
    sales: Number(m?.sales ?? 0),
    salesToday: Number(m?.salesToday ?? 0),
    plus: running('plus'),
    pro: running('pro'),
  }
}

/** This month on top of admin Payments (the new look, 15 Dec 2026). "Needs a look" counts every one waiting. */
export async function paymentsSummary(db: DB, now = new Date()) {
  const { month, lastMonth } = indiaStarts(now)
  const p = schema.billingPayments
  const from = month.toISOString()
  const sumIf = (cond: SQL) =>
    sql<number>`coalesce(sum(case when ${cond} then ${p.amountPaise} else 0 end), 0)`
  const countIf = (cond: SQL) => sql<number>`coalesce(sum(case when ${cond} then 1 else 0 end), 0)`
  // A payment keeps the day it was paid, not the day it was paid back: these are this month's payments.
  const refunded = sql`${p.status} = 'refunded' and ${p.paidAt} >= ${from}`
  const row = await db
    .select({
      monthPaise: sumIf(sql`${p.status} = 'paid' and ${p.paidAt} >= ${from}`).as('month'),
      lastMonthPaise: sumIf(
        sql`${p.status} = 'paid' and ${p.paidAt} >= ${lastMonth.toISOString()} and ${p.paidAt} < ${from}`,
      ).as('last_month'),
      refundedPaise: sumIf(refunded).as('refunded'),
      refunds: countIf(refunded).as('refunds'),
      failed: countIf(sql`${p.status} = 'failed' and ${p.createdAt} >= ${from}`).as('failed'),
      needsLook: countIf(sql`${p.status} = 'created' and ${p.razorpayPaymentId} is not null`).as(
        'needs_look',
      ),
    })
    .from(p)
    .get()
  return {
    monthPaise: Number(row?.monthPaise ?? 0),
    lastMonthPaise: Number(row?.lastMonthPaise ?? 0),
    refundedPaise: Number(row?.refundedPaise ?? 0),
    refunds: Number(row?.refunds ?? 0),
    failed: Number(row?.failed ?? 0),
    needsLook: Number(row?.needsLook ?? 0),
  }
}

// ---------------------------------------------------------------- users

export const ACCOUNT_PLANS = ['free', 'plus', 'pro'] as const
export type AccountPlan = (typeof ACCOUNT_PLANS)[number]

export async function searchUsers(db: DB, q: string, limit = 50, plan?: AccountPlan) {
  const term = `%${q.trim().toLowerCase()}%`
  // The plan of the person's own account (the newest, should there ever be two).
  const ownPlan = sql<string>`coalesce((select w.plan_id from workspaces w where w.owner_user_id = "users"."id" order by w.created_at desc limit 1), 'free')`
  const where: SQL | undefined = and(
    q.trim()
      ? or(
          like(sql`lower(${schema.users.email})`, term),
          like(sql`lower(${schema.users.name})`, term),
          eq(schema.users.id, q.trim()),
        )
      : undefined,
    plan ? sql`${ownPlan} = ${plan}` : undefined,
  )
  return db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      createdAt: schema.users.createdAt,
      lastLoginAt: schema.users.lastLoginAt,
      suspendedAt: schema.users.suspendedAt,
      staffRole: schema.staff.role,
      plan: ownPlan.as('plan'),
      events: sql<number>`(select count(*) from ${schema.events} e join ${schema.workspaceMembers} m on m.workspace_id = e.workspace_id where m.user_id = ${schema.users.id})`,
    })
    .from(schema.users)
    .leftJoin(schema.staff, eq(schema.staff.userId, schema.users.id))
    .where(where)
    .orderBy(desc(schema.users.createdAt))
    .limit(limit)
    .all()
}

export async function getUser(db: DB, userId: string) {
  return db.select().from(schema.users).where(eq(schema.users.id, userId)).get()
}

export async function getUserByEmail(db: DB, email: string) {
  return db
    .select()
    .from(schema.users)
    .where(eq(sql`lower(${schema.users.email})`, email.trim().toLowerCase()))
    .get()
}

export async function userEvents(db: DB, userId: string) {
  return db
    .select({
      id: schema.events.id,
      slug: schema.events.slug,
      title: schema.events.title,
      status: schema.events.status,
      mainDate: schema.events.mainDate,
      role: schema.workspaceMembers.role,
      workspaceId: schema.events.workspaceId,
    })
    .from(schema.events)
    .innerJoin(
      schema.workspaceMembers,
      and(
        eq(schema.workspaceMembers.workspaceId, schema.events.workspaceId),
        eq(schema.workspaceMembers.userId, userId),
      ),
    )
    .orderBy(desc(schema.events.createdAt))
    .all()
}

/** Suspend (reason) or restore (null). Suspending also signs the person out everywhere. */
export async function setSuspended(db: DB, userId: string, reason: string | null) {
  if (reason === null) {
    await db
      .update(schema.users)
      .set({ suspendedAt: null, suspendedReason: null })
      .where(eq(schema.users.id, userId))
    return
  }
  await db.batch([
    db
      .update(schema.users)
      .set({ suspendedAt: new Date(), suspendedReason: reason })
      .where(eq(schema.users.id, userId)),
    db.delete(schema.sessions).where(eq(schema.sessions.userId, userId)),
  ])
}

export async function isSuspended(db: DB, userId: string) {
  const row = await db
    .select({ at: schema.users.suspendedAt })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .get()
  return Boolean(row?.at)
}

// ---------------------------------------------------------------- events

export async function searchEvents(db: DB, q: string, status?: string, limit = 50) {
  const term = `%${q.trim().toLowerCase()}%`
  const filters: SQL[] = []
  if (q.trim())
    filters.push(
      or(
        like(schema.events.slug, term),
        like(sql`lower(${schema.events.title})`, term),
        eq(schema.events.id, q.trim()),
      )!,
    )
  if (status) filters.push(eq(schema.events.status, status as schema.EventStatus))
  return db
    .select({
      id: schema.events.id,
      slug: schema.events.slug,
      title: schema.events.title,
      occasion: schema.events.occasion,
      status: schema.events.status,
      mainDate: schema.events.mainDate,
      publishedAt: schema.events.publishedAt,
      createdAt: schema.events.createdAt,
      workspaceId: schema.events.workspaceId,
      ownerEmail: schema.users.email,
      ownerId: schema.users.id,
    })
    .from(schema.events)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.events.workspaceId))
    .innerJoin(schema.users, eq(schema.users.id, schema.workspaces.ownerUserId))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.events.createdAt))
    .limit(limit)
    .all()
}

export async function getEventAdmin(db: DB, eventId: string) {
  return (await searchEvents(db, eventId, undefined, 1)).find((e) => e.id === eventId) ?? null
}

export async function getEventRow(db: DB, eventId: string) {
  return db.select().from(schema.events).where(eq(schema.events.id, eventId)).get()
}

export async function moveEvent(db: DB, eventId: string, workspaceId: string) {
  await db
    .update(schema.events)
    .set({ workspaceId, updatedAt: sql`${schema.events.updatedAt}` as unknown as Date })
    .where(eq(schema.events.id, eventId))
}

// ---------------------------------------------------------------- templates

export async function listAllTemplates(db: DB) {
  return db
    .select({
      ...getTableColumns(schema.templates),
      // The newest uploaded version (task 1.25 design upload), to spot one waiting behind a live one. The outer
      // table is named in full: an unqualified "id" would be the version row's own id.
      latestVersion: sql<
        string | null
      >`(select v.version from template_versions v where v.template_id = "templates"."id" order by v.created_at desc limit 1)`,
      /** Live pages whose design this is (the new look, 15 Dec 2026). A page names its design by slug. */
      livePages: sql<number>`(select count(*) from events e where e.status = 'live' and json_extract(e.draft_content, '$.look.templateId') = "templates"."slug")`,
    })
    .from(schema.templates)
    .orderBy(desc(schema.templates.createdAt))
    .all()
}

export async function setTemplateStatus(
  db: DB,
  slug: string,
  status: 'published' | 'retired',
  version?: string,
) {
  await db
    .update(schema.templates)
    .set(version ? { status, currentVersion: version } : { status })
    .where(eq(schema.templates.slug, slug))
}

/** Free or premium: the owner and the design team choose it in admin (not the design's own file). */
export async function setTemplateTier(db: DB, slug: string, tier: 'free' | 'premium') {
  await db.update(schema.templates).set({ tier }).where(eq(schema.templates.slug, slug))
}

export async function getTemplateBySlug(db: DB, slug: string) {
  return db.select().from(schema.templates).where(eq(schema.templates.slug, slug)).get()
}

// ---------------------------------------------------------------- reports

export const REPORT_REASONS = ['scam', 'impersonation', 'harmful', 'spam', 'other'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export async function createReport(
  db: DB,
  input: { eventId: string; reason: ReportReason; details?: string; reporterIpHash?: string },
) {
  const id = newId('rpt')
  await db.insert(schema.reports).values({ id, ...input })
  return id
}

/**
 * The scam word check found something on publish (task 1.23). One automatic report per page at a
 * time: an open one is updated with the latest words; once the team has dealt with it, the same
 * words don't raise it again (republishing an approved page stays quiet), new words do.
 * Returns what happened, for the caller's log line.
 */
export async function flagPageAutomatically(db: DB, eventId: string, details: string) {
  const last = await db
    .select()
    .from(schema.reports)
    .where(and(eq(schema.reports.eventId, eventId), eq(schema.reports.source, 'auto')))
    .orderBy(desc(schema.reports.createdAt))
    .get()
  if (last?.status === 'open') {
    if (last.details !== details)
      await db.update(schema.reports).set({ details }).where(eq(schema.reports.id, last.id))
    return 'updated' as const
  }
  if (last && last.details === details) return 'already_seen' as const
  await db
    .insert(schema.reports)
    .values({ id: newId('rpt'), eventId, reason: 'scam', details, source: 'auto' })
  return 'created' as const
}

export async function recentReportsFrom(db: DB, eventId: string, ipHash: string, minutes = 60) {
  const row = await db
    .select({ n: count })
    .from(schema.reports)
    .where(
      and(
        eq(schema.reports.eventId, eventId),
        eq(schema.reports.reporterIpHash, ipHash),
        gte(schema.reports.createdAt, new Date(Date.now() - minutes * 60_000)),
      ),
    )
    .get()
  return Number(row?.n ?? 0)
}

export async function listReports(db: DB, status: 'open' | 'actioned' | 'dismissed' = 'open', limit = 100) {
  return db
    .select({
      id: schema.reports.id,
      reason: schema.reports.reason,
      details: schema.reports.details,
      source: schema.reports.source,
      status: schema.reports.status,
      createdAt: schema.reports.createdAt,
      eventId: schema.events.id,
      slug: schema.events.slug,
      title: schema.events.title,
      eventStatus: schema.events.status,
    })
    .from(schema.reports)
    .innerJoin(schema.events, eq(schema.events.id, schema.reports.eventId))
    .where(eq(schema.reports.status, status))
    .orderBy(desc(schema.reports.createdAt))
    .limit(limit)
    .all()
}

export async function getReport(db: DB, reportId: string) {
  return db.select().from(schema.reports).where(eq(schema.reports.id, reportId)).get()
}

export async function closeReports(
  db: DB,
  eventId: string,
  status: 'actioned' | 'dismissed',
  staffId: string,
  reportId?: string,
) {
  await db
    .update(schema.reports)
    .set({ status, handledBy: staffId })
    .where(
      reportId
        ? eq(schema.reports.id, reportId)
        : and(eq(schema.reports.eventId, eventId), eq(schema.reports.status, 'open')),
    )
}

// ---------------------------------------------------------------- audit

const targetUser = alias(schema.users, 'target_user')
const targetEvent = alias(schema.events, 'target_event')
const targetStaff = alias(schema.staff, 'target_staff')
const targetStaffUser = alias(schema.users, 'target_staff_user')
const targetWorkspace = alias(schema.workspaces, 'target_workspace')
const targetOwner = alias(schema.users, 'target_owner')
const targetPayment = alias(schema.billingPayments, 'target_payment')
const targetCoupon = alias(schema.coupons, 'target_coupon')
const targetDomain = alias(schema.domains, 'target_domain')
const targetTemplate = alias(schema.templates, 'target_template')
const targetArticle = alias(schema.articles, 'target_article')

export async function listAudit(
  db: DB,
  filter: { targetType?: string; targetId?: string; limit?: number; offset?: number } = {},
) {
  const where: SQL[] = []
  if (filter.targetType) where.push(eq(schema.auditLog.targetType, filter.targetType))
  if (filter.targetId) where.push(eq(schema.auditLog.targetId, filter.targetId))
  return db
    .select({
      id: schema.auditLog.id,
      action: schema.auditLog.action,
      targetType: schema.auditLog.targetType,
      targetId: schema.auditLog.targetId,
      details: schema.auditLog.details,
      createdAt: schema.auditLog.createdAt,
      staffEmail: schema.users.email,
      // what staff recognise instead of an id: the person's email (a couple or a team member), the page's
      // link name, the account owner's email, the receipt number, the coupon code, the domain, the design's
      // name or the article's title
      targetLabel: sql<
        string | null
      >`coalesce(${targetUser.email}, ${targetEvent.slug}, ${targetStaffUser.email}, ${targetOwner.email}, ${targetPayment.invoiceNumber}, ${targetCoupon.code}, ${targetDomain.hostname}, ${targetTemplate.name}, ${targetArticle.title})`,
    })
    .from(schema.auditLog)
    .innerJoin(schema.staff, eq(schema.staff.id, schema.auditLog.staffId))
    .innerJoin(schema.users, eq(schema.users.id, schema.staff.userId))
    .leftJoin(
      targetUser,
      and(eq(schema.auditLog.targetType, 'user'), eq(targetUser.id, schema.auditLog.targetId)),
    )
    .leftJoin(
      targetEvent,
      and(eq(schema.auditLog.targetType, 'event'), eq(targetEvent.id, schema.auditLog.targetId)),
    )
    .leftJoin(
      targetStaff,
      and(eq(schema.auditLog.targetType, 'staff'), eq(targetStaff.id, schema.auditLog.targetId)),
    )
    .leftJoin(targetStaffUser, eq(targetStaffUser.id, targetStaff.userId))
    .leftJoin(
      targetWorkspace,
      and(eq(schema.auditLog.targetType, 'workspace'), eq(targetWorkspace.id, schema.auditLog.targetId)),
    )
    .leftJoin(targetOwner, eq(targetOwner.id, targetWorkspace.ownerUserId))
    .leftJoin(
      targetPayment,
      and(eq(schema.auditLog.targetType, 'payment'), eq(targetPayment.id, schema.auditLog.targetId)),
    )
    .leftJoin(
      targetCoupon,
      and(eq(schema.auditLog.targetType, 'coupon'), eq(targetCoupon.id, schema.auditLog.targetId)),
    )
    .leftJoin(
      targetDomain,
      and(eq(schema.auditLog.targetType, 'domain'), eq(targetDomain.id, schema.auditLog.targetId)),
    )
    .leftJoin(
      targetTemplate,
      and(eq(schema.auditLog.targetType, 'template'), eq(targetTemplate.slug, schema.auditLog.targetId)),
    )
    .leftJoin(
      targetArticle,
      and(eq(schema.auditLog.targetType, 'article'), eq(targetArticle.id, schema.auditLog.targetId)),
    )
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(schema.auditLog.createdAt), desc(schema.auditLog.id))
    .limit(filter.limit ?? 100)
    .offset(Math.max(0, filter.offset ?? 0))
    .all()
}

// ---------------------------------------------------------------- staff 2-step

/** A staff member who is still on the team (removed people have no access). */
export async function getStaffRow(db: DB, userId: string) {
  return db
    .select()
    .from(schema.staff)
    .where(and(eq(schema.staff.userId, userId), isNull(schema.staff.removedAt)))
    .get()
}

export async function setStaffTotp(db: DB, staffId: string, sealedSecret: string | null, enabled: boolean) {
  await db
    .update(schema.staff)
    .set({ totpSecret: sealedSecret, twoFactorEnabled: enabled, totpLastStep: null })
    .where(eq(schema.staff.id, staffId))
}

/** How many wrong 2-step codes lock a staff member out, and for how long. */
export const CODE_TRIES = 5
export const CODE_LOCK_MS = 15 * 60 * 1000

/**
 * Take one try at a 2-step code. Each try is counted before the code is looked at, in one statement, so tries
 * sent at the same moment cannot share a count. False when the 5 tries of these 15 minutes are used up.
 */
export async function claimCodeTry(db: DB, staffId: string, now = new Date()): Promise<boolean> {
  const at = now.toISOString()
  const old = new Date(now.getTime() - CODE_LOCK_MS).toISOString()
  const rows = await db.all<{ id: string }>(
    sql`update staff set
          code_fails = case when code_fails_at is null or code_fails_at < ${old} then 1 else code_fails + 1 end,
          code_fails_at = case when code_fails_at is null or code_fails_at < ${old} then ${at} else code_fails_at end
        where id = ${staffId}
          and (code_fails_at is null or code_fails_at < ${old} or code_fails < ${CODE_TRIES})
        returning id`,
  )
  return rows.length > 0
}

/** The right code: the count starts again. */
export async function clearCodeTries(db: DB, staffId: string) {
  await db.update(schema.staff).set({ codeFails: 0, codeFailsAt: null }).where(eq(schema.staff.id, staffId))
}

export async function setStaffLastStep(db: DB, staffId: string, step: number) {
  await db.update(schema.staff).set({ totpLastStep: step }).where(eq(schema.staff.id, staffId))
}

export async function reportsForEvent(db: DB, eventId: string) {
  return db
    .select()
    .from(schema.reports)
    .where(eq(schema.reports.eventId, eventId))
    .orderBy(desc(schema.reports.createdAt))
    .all()
}

export async function eventMedia(db: DB, eventId: string) {
  return db.select().from(schema.media).where(eq(schema.media.eventId, eventId)).all()
}

export async function setMediaLocation(db: DB, mediaId: string, r2Key: string, workspaceId: string) {
  await db.update(schema.media).set({ r2Key, workspaceId }).where(eq(schema.media.id, mediaId))
}

// ---------------------------------------------------------------- beta feedback (task 1.25)

export async function listFeedback(db: DB, status: 'new' | 'done' = 'new', limit = 200) {
  return db
    .select({
      id: schema.feedback.id,
      rating: schema.feedback.rating,
      message: schema.feedback.message,
      source: schema.feedback.source,
      canContact: schema.feedback.canContact,
      status: schema.feedback.status,
      createdAt: schema.feedback.createdAt,
      userId: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      eventId: schema.events.id,
      eventTitle: schema.events.title,
      eventSlug: schema.events.slug,
    })
    .from(schema.feedback)
    .innerJoin(schema.users, eq(schema.users.id, schema.feedback.userId))
    .leftJoin(schema.events, eq(schema.events.id, schema.feedback.eventId))
    .where(eq(schema.feedback.status, status))
    .orderBy(desc(schema.feedback.createdAt))
    .limit(limit)
    .all()
}

/** How easy people found it: replies per rating, and the average. */
export async function feedbackRatings(db: DB) {
  const rows = await db
    .select({ rating: schema.feedback.rating, n: count })
    .from(schema.feedback)
    .where(sql`${schema.feedback.rating} is not null`)
    .groupBy(schema.feedback.rating)
    .all()
  const counts = Object.fromEntries([1, 2, 3, 4, 5].map((r) => [r, 0])) as Record<number, number>
  for (const r of rows) counts[Number(r.rating)] = Number(r.n)
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const average = total ? Object.entries(counts).reduce((a, [r, n]) => a + Number(r) * n, 0) / total : null
  return { counts, total, average }
}

export async function setFeedbackStatus(db: DB, id: string, status: 'new' | 'done') {
  const res = await db.update(schema.feedback).set({ status }).where(eq(schema.feedback.id, id)).run()
  return (res.meta?.changes ?? 0) > 0
}

/**
 * A checked design version from admin (design uploads), the same rows `pnpm template:upload` writes: a new
 * design waits in review; a live design keeps its live version until someone publishes the new one. Free
 * or premium is only set for a new design (admin's choice is kept).
 */
export async function saveDesignVersion(
  db: DB,
  manifest: {
    id: string
    name: string
    version: string
    occasions: string[]
    tags?: string[]
    tier?: 'free' | 'premium'
  },
  report: unknown,
  { by, now = new Date() }: { by?: string; now?: Date } = {},
) {
  await db
    .insert(schema.templates)
    .values({
      id: `tpl_${manifest.id.replace(/-/g, '')}`.slice(0, 24),
      slug: manifest.id,
      name: manifest.name,
      occasions: manifest.occasions,
      tags: manifest.tags ?? [],
      tier: manifest.tier ?? 'free',
      status: 'in_review',
      currentVersion: manifest.version,
      createdBy: by ?? null,
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: schema.templates.slug,
      set: {
        name: manifest.name,
        occasions: manifest.occasions,
        tags: manifest.tags ?? [],
        status: sql`case when ${schema.templates.status} = 'published' then 'published' else 'in_review' end`,
        currentVersion: sql`case when ${schema.templates.status} = 'published' then ${schema.templates.currentVersion} else ${manifest.version} end`,
      },
    })
  const template = await getTemplateBySlug(db, manifest.id)
  await db
    .insert(schema.templateVersions)
    .values({
      id: newId('tpv'),
      templateId: template!.id,
      version: manifest.version,
      r2Key: `kv:tpl:${manifest.id}@${manifest.version}`,
      manifest: manifest as never,
      checkReport: report as never,
      submittedBy: by ?? null,
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: [schema.templateVersions.templateId, schema.templateVersions.version],
      set: {
        manifest: manifest as never,
        checkReport: report as never,
        submittedBy: by ?? null,
        createdAt: now,
      },
    })
  return (await getTemplateBySlug(db, manifest.id))!
}

/** Correct a design's name or occasions from admin's review screen. */
export async function updateTemplateDetails(
  db: DB,
  slug: string,
  details: { name?: string; occasions?: string[] },
) {
  const set: Partial<typeof schema.templates.$inferInsert> = {}
  if (details.name !== undefined) set.name = details.name
  if (details.occasions !== undefined) set.occasions = details.occasions
  if (Object.keys(set).length)
    await db.update(schema.templates).set(set).where(eq(schema.templates.slug, slug))
}

/** The New badge's last day (YYYY-MM-DD), or null for no badge (build roadmap Part 7). */
export async function setTemplateNewUntil(db: DB, slug: string, newUntil: string | null) {
  await db.update(schema.templates).set({ newUntil }).where(eq(schema.templates.slug, slug))
}

/** What a design shows, remembered for the version it was worked out from. */
export async function setTemplateShows(db: DB, slug: string, version: string, shows: string[]) {
  await db
    .update(schema.templates)
    .set({ shows, showsVersion: version })
    .where(eq(schema.templates.slug, slug))
}

// ---------------------------------------------------------------- the studio's looks (build roadmap Part 8)

export async function getDesignLook(db: DB, templateId: string) {
  return (
    (await db.select().from(schema.designLooks).where(eq(schema.designLooks.templateId, templateId)).get()) ??
    null
  )
}

export async function saveDesignLook(
  db: DB,
  row: { templateId: string; baseVersion: string; look: unknown; report: unknown; updatedBy: string },
) {
  const values = { ...row, look: row.look as never, report: row.report as never, updatedAt: new Date() }
  await db
    .insert(schema.designLooks)
    .values(values)
    .onConflictDoUpdate({ target: schema.designLooks.templateId, set: values })
}

export async function deleteDesignLook(db: DB, templateId: string) {
  await db.delete(schema.designLooks).where(eq(schema.designLooks.templateId, templateId))
}

/** Every uploaded version of a design with its stored check report. */
export async function designVersions(db: DB, templateId: string) {
  return db
    .select({ version: schema.templateVersions.version, report: schema.templateVersions.checkReport })
    .from(schema.templateVersions)
    .where(eq(schema.templateVersions.templateId, templateId))
    .all()
}

// ---------------------------------------------------------------- the design team (build roadmap Part 8)

export async function listTeam(db: DB) {
  return db
    .select({
      staffId: schema.staff.id,
      role: schema.staff.role,
      twoFactorEnabled: schema.staff.twoFactorEnabled,
      name: schema.users.name,
      email: schema.users.email,
    })
    .from(schema.staff)
    .innerJoin(schema.users, eq(schema.users.id, schema.staff.userId))
    .where(and(inArray(schema.staff.role, [...schema.TEAM_ROLES]), isNull(schema.staff.removedAt)))
    .all()
}

/** Invites not yet used (expired ones too, so they can be cancelled or sent again). */
export async function listStaffInvites(db: DB) {
  return db
    .select({
      id: schema.staffInvites.id,
      email: schema.staffInvites.email,
      role: schema.staffInvites.role,
      expiresAt: schema.staffInvites.expiresAt,
    })
    .from(schema.staffInvites)
    .where(isNull(schema.staffInvites.acceptedAt))
    .all()
}

/** Someone with this email already on the staff (any role). */
export async function activeStaffByEmail(db: DB, email: string) {
  return (
    (await db
      .select({ id: schema.staff.id })
      .from(schema.staff)
      .innerJoin(schema.users, eq(schema.users.id, schema.staff.userId))
      .where(and(eq(schema.users.email, email), isNull(schema.staff.removedAt)))
      .get()) ?? null
  )
}

/** A new invite for this email, replacing any unused one. */
export async function replaceStaffInvite(
  db: DB,
  invite: { email: string; role: schema.TeamRole; tokenHash: string; invitedBy: string; expiresAt: Date },
) {
  const row = { id: newId('sti'), ...invite, createdAt: new Date() }
  await db.batch([
    db
      .delete(schema.staffInvites)
      .where(and(eq(schema.staffInvites.email, invite.email), isNull(schema.staffInvites.acceptedAt))),
    db.insert(schema.staffInvites).values(row),
  ])
  return row
}

export async function staffInviteByHash(db: DB, tokenHash: string) {
  return (
    (await db.select().from(schema.staffInvites).where(eq(schema.staffInvites.tokenHash, tokenHash)).get()) ??
    null
  )
}

export async function deleteStaffInvite(db: DB, id: string) {
  const res = await db
    .delete(schema.staffInvites)
    .where(and(eq(schema.staffInvites.id, id), isNull(schema.staffInvites.acceptedAt)))
    .returning({ id: schema.staffInvites.id })
  return res.length > 0
}

/**
 * Joining: the invite is used, and the person gets (or gets back) a staff row with the invited role, starting
 * without 2-step login. Returns the staff id, or null when they are already on the team.
 */
export async function acceptStaffInvite(db: DB, inviteId: string, userId: string, role: schema.TeamRole) {
  const existing = await db.select().from(schema.staff).where(eq(schema.staff.userId, userId)).get()
  if (existing && !existing.removedAt) return null
  const id = existing?.id ?? newId('stf')
  await db.batch([
    db
      .update(schema.staffInvites)
      .set({ acceptedAt: new Date() })
      .where(eq(schema.staffInvites.id, inviteId)),
    existing
      ? db
          .update(schema.staff)
          .set({ role, removedAt: null, twoFactorEnabled: false, totpSecret: null, totpLastStep: null })
          .where(eq(schema.staff.id, id))
      : db.insert(schema.staff).values({ id, userId, role, twoFactorEnabled: false }),
  ])
  return id
}

/** A design team member's role or removal; never touches other roles. */
export async function updateTeamMember(
  db: DB,
  staffId: string,
  change: { role: schema.TeamRole } | { removedAt: Date },
) {
  const res = await db
    .update(schema.staff)
    .set(change)
    .where(
      and(
        eq(schema.staff.id, staffId),
        inArray(schema.staff.role, [...schema.TEAM_ROLES]),
        isNull(schema.staff.removedAt),
      ),
    )
    .returning({ id: schema.staff.id })
  return res.length > 0
}
