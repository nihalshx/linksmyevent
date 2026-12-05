import { newId } from '@linksmyevent/content'
import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm'
import { guestsWithReplies, listReplies } from './app-queries'
import type { DB } from './queries'
import * as schema from './schema'
import { listWishes } from './wish-queries'

/** "Your data" (build roadmap Part 7): the download's rows and what goes into it. */

/** A download is kept this many days. */
export const EXPORT_DAYS = 7

export async function createExport(
  db: DB,
  userId: string,
  opts: { kind?: schema.ExportKind; eventId?: string } = {},
) {
  const row = {
    id: newId('exp'),
    userId,
    status: 'preparing' as const,
    kind: opts.kind ?? ('everything' as const),
    eventId: opts.eventId ?? null,
    createdAt: new Date(),
  }
  await db.insert(schema.dataExports).values(row)
  return (await getExport(db, row.id))!
}

export async function getExport(db: DB, id: string) {
  return (await db.select().from(schema.dataExports).where(eq(schema.dataExports.id, id)).get()) ?? null
}

/** The person's newest download of this kind (and, for photos, of this page). */
export async function latestExport(
  db: DB,
  userId: string,
  kind: schema.ExportKind = 'everything',
  eventId?: string,
) {
  return (
    (await db
      .select()
      .from(schema.dataExports)
      .where(
        and(
          eq(schema.dataExports.userId, userId),
          eq(schema.dataExports.kind, kind),
          ...(eventId ? [eq(schema.dataExports.eventId, eventId)] : []),
        ),
      )
      .orderBy(desc(schema.dataExports.createdAt))
      .get()) ?? null
  )
}

/**
 * Downloads that count towards the day's limit: made since `since`, and either ready or still being
 * prepared (since `staleBefore`). A failed or stuck one was our problem, so it doesn't count.
 */
export async function countRecentExports(
  db: DB,
  userId: string,
  since: Date,
  staleBefore: Date,
  kind: schema.ExportKind = 'everything',
) {
  const rows = await db
    .select({ id: schema.dataExports.id })
    .from(schema.dataExports)
    .where(
      and(
        eq(schema.dataExports.userId, userId),
        eq(schema.dataExports.kind, kind),
        gte(schema.dataExports.createdAt, since),
        or(
          eq(schema.dataExports.status, 'ready'),
          and(eq(schema.dataExports.status, 'preparing'), gte(schema.dataExports.createdAt, staleBefore)),
        ),
      ),
    )
    .all()
  return rows.length
}

/** The files of a download: one ZIP, or an album's parts (<r2Key minus .zip>-<n>.zip, n from 1). */
export const exportFiles = (r: { kind: schema.ExportKind; r2Key: string; parts: number }) =>
  r.kind === 'album'
    ? Array.from({ length: r.parts }, (_, i) => r.r2Key.replace(/\.zip$/, `-${i + 1}.zip`))
    : [r.r2Key]

export async function markExportReady(db: DB, id: string, r2Key: string, now = new Date(), parts = 1) {
  await db
    .update(schema.dataExports)
    .set({
      status: 'ready',
      r2Key,
      parts,
      readyAt: now,
      expiresAt: new Date(now.getTime() + EXPORT_DAYS * 24 * 60 * 60 * 1000),
    })
    .where(eq(schema.dataExports.id, id))
}

export async function markExportFailed(db: DB, id: string) {
  await db.update(schema.dataExports).set({ status: 'failed' }).where(eq(schema.dataExports.id, id))
}

/** Ready downloads past their 7 days whose ZIP is still stored. */
export async function expiredExports(db: DB, now = new Date()) {
  return db
    .select({
      id: schema.dataExports.id,
      r2Key: schema.dataExports.r2Key,
      kind: schema.dataExports.kind,
      parts: schema.dataExports.parts,
    })
    .from(schema.dataExports)
    .where(and(isNotNull(schema.dataExports.r2Key), lt(schema.dataExports.expiresAt, now)))
    .all()
}

/** Album downloads still being prepared that were asked for before `before`. */
export async function stuckAlbumExports(db: DB, before: Date) {
  return db
    .select({ id: schema.dataExports.id, userId: schema.dataExports.userId })
    .from(schema.dataExports)
    .where(
      and(
        eq(schema.dataExports.kind, 'album'),
        eq(schema.dataExports.status, 'preparing'),
        lt(schema.dataExports.createdAt, before),
      ),
    )
    .all()
}

export async function clearExportFile(db: DB, id: string) {
  await db.update(schema.dataExports).set({ r2Key: null }).where(eq(schema.dataExports.id, id))
}

/**
 * Everything a person gave us for the pages they own: each page with its guests, replies and photos, and
 * what they sent when they asked our team to build a page. Pages they only help with belong to someone else
 * and are never included.
 */
export async function exportData(db: DB, userId: string) {
  const user = await db.select().from(schema.users).where(eq(schema.users.id, userId)).get()
  if (!user) return null
  const spaces = await db
    .select({ id: schema.workspaces.id })
    .from(schema.workspaces)
    .where(eq(schema.workspaces.ownerUserId, userId))
    .all()
  const events = spaces.length
    ? await db
        .select()
        .from(schema.events)
        .where(
          inArray(
            schema.events.workspaceId,
            spaces.map((s) => s.id),
          ),
        )
        .orderBy(asc(schema.events.createdAt))
        .all()
    : []
  const pages = []
  for (const event of events) {
    const [{ guests }, replies, wishes, media] = await Promise.all([
      guestsWithReplies(db, event.id),
      listReplies(db, event.id),
      listWishes(db, event.id),
      db
        .select({ id: schema.media.id, r2Key: schema.media.r2Key, mime: schema.media.mime })
        .from(schema.media)
        .where(eq(schema.media.eventId, event.id))
        .orderBy(asc(schema.media.createdAt))
        .all(),
    ])
    pages.push({ event, guests, replies, wishes, media })
  }
  // What they sent when they asked our team to build a page (Built for you), oldest first.
  const builds = await db
    .select({
      createdAt: schema.buildRequests.createdAt,
      status: schema.buildRequests.status,
      details: schema.buildRequests.details,
      changes: schema.buildRequests.changes,
      slug: schema.events.slug,
    })
    .from(schema.buildRequests)
    .innerJoin(schema.events, eq(schema.events.id, schema.buildRequests.eventId))
    .where(eq(schema.buildRequests.userId, userId))
    .orderBy(asc(schema.buildRequests.createdAt))
    .all()
  // What they paid us, oldest first. Only our own receipt: nothing of Razorpay's is read here.
  const payments = await db
    .select({
      paidAt: schema.billingPayments.paidAt,
      kind: schema.billingPayments.kind,
      plan: schema.billingPayments.plan,
      period: schema.billingPayments.period,
      amountPaise: schema.billingPayments.amountPaise,
      invoiceNumber: schema.billingPayments.invoiceNumber,
      status: schema.billingPayments.status,
    })
    .from(schema.billingPayments)
    .where(
      and(
        inArray(schema.billingPayments.status, ['paid', 'refunded']),
        spaces.length
          ? or(
              eq(schema.billingPayments.userId, userId),
              inArray(
                schema.billingPayments.workspaceId,
                spaces.map((s) => s.id),
              ),
            )
          : eq(schema.billingPayments.userId, userId),
      ),
    )
    .orderBy(asc(schema.billingPayments.paidAt), asc(schema.billingPayments.createdAt))
    .all()
  return { user: { email: user.email, name: user.name, createdAt: user.createdAt }, pages, builds, payments }
}
export type ExportData = NonNullable<Awaited<ReturnType<typeof exportData>>>

/** Who asked for a download (for the "couldn't prepare" email). */
export async function exportOwnerEmail(db: DB, exportId: string) {
  const row = await db
    .select({ email: schema.users.email })
    .from(schema.dataExports)
    .innerJoin(schema.users, eq(schema.users.id, schema.dataExports.userId))
    .where(eq(schema.dataExports.id, exportId))
    .get()
  return row?.email ?? null
}

// ---------------------------------------------------------------- delete my account

/**
 * Everything an account owns, gathered before deleting it: its workspaces, pages (with links), own domains and
 * the counts kept afterwards. Staff accounts are flagged: they are removed by the super admin.
 */
export async function accountFootprint(db: DB, userId: string) {
  const user = await db
    .select({ id: schema.users.id, email: schema.users.email })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .get()
  if (!user) return null
  const staff = await db
    .select({ id: schema.staff.id })
    .from(schema.staff)
    .where(eq(schema.staff.userId, userId))
    .get()
  const spaces = (
    await db
      .select({ id: schema.workspaces.id })
      .from(schema.workspaces)
      .where(eq(schema.workspaces.ownerUserId, userId))
      .all()
  ).map((w) => w.id)
  const events = spaces.length
    ? await db
        .select({ id: schema.events.id, slug: schema.events.slug })
        .from(schema.events)
        .where(inArray(schema.events.workspaceId, spaces))
        .all()
    : []
  const ids = events.map((e) => e.id)
  // Monthly plans Razorpay still charges by itself: they are stopped before anything is deleted.
  const autoRenew = spaces.length
    ? await db
        .select({
          workspaceId: schema.billingSubscriptions.workspaceId,
          razorpaySubscriptionId: schema.billingSubscriptions.razorpaySubscriptionId,
        })
        .from(schema.billingSubscriptions)
        .where(
          and(
            inArray(schema.billingSubscriptions.workspaceId, spaces),
            isNotNull(schema.billingSubscriptions.razorpaySubscriptionId),
            ne(schema.billingSubscriptions.status, 'ended'),
            eq(schema.billingSubscriptions.cancelAtEnd, false),
          ),
        )
        .all()
    : []
  const none = [{ n: 0 }]
  const [domains, guests, replies, photos] = await Promise.all([
    ids.length
      ? db
          .select({ hostname: schema.domains.hostname, cfHostnameId: schema.domains.cfHostnameId })
          .from(schema.domains)
          .where(inArray(schema.domains.eventId, ids))
          .all()
      : [],
    ids.length
      ? db.select({ n: count() }).from(schema.guests).where(inArray(schema.guests.eventId, ids)).all()
      : none,
    ids.length
      ? db.select({ n: count() }).from(schema.rsvps).where(inArray(schema.rsvps.eventId, ids)).all()
      : none,
    spaces.length
      ? db.select({ n: count() }).from(schema.media).where(inArray(schema.media.workspaceId, spaces)).all()
      : none,
  ])
  return {
    user,
    isStaff: Boolean(staff),
    workspaceIds: spaces,
    events,
    domains,
    autoRenew,
    counts: {
      pages: events.length,
      guests: guests[0]?.n ?? 0,
      replies: replies[0]?.n ?? 0,
      photos: photos[0]?.n ?? 0,
    },
  }
}
export type AccountFootprint = NonNullable<Awaited<ReturnType<typeof accountFootprint>>>

/**
 * Deletes every row of an account in one batch (all or nothing), keeping one row of counts. Deleting the pages
 * removes their guests, replies, groups, reminders, photos, domains and reports; deleting the workspaces removes
 * their members and invites; deleting the user removes sessions, sign-in accounts, memberships elsewhere,
 * feedback and downloads. Photos the person added to someone else's page stay there, without their name.
 *
 * Receipts stay: a paid or refunded payment keeps its row (account books are kept 8 years) and only loses its
 * link to the account, which the database clears as the workspace and the user go. Payment windows that were
 * opened and never paid are removed.
 */
export async function eraseAccount(db: DB, f: AccountFootprint, day: string) {
  const { id: userId, email } = f.user
  const ids = f.events.map((e) => e.id)
  await db.batch([
    db.insert(schema.deletedAccounts).values({ id: newId('del'), day, ...f.counts }),
    db
      .delete(schema.supportMessages)
      .where(or(eq(schema.supportMessages.userId, userId), eq(schema.supportMessages.email, email))),
    db
      .delete(schema.invites)
      .where(or(eq(schema.invites.email, email), eq(schema.invites.invitedBy, userId))),
    db
      .update(schema.workspaceMembers)
      .set({ invitedBy: null })
      .where(eq(schema.workspaceMembers.invitedBy, userId)),
    ...(f.workspaceIds.length
      ? [
          db.delete(schema.billingPayments).where(
            and(
              inArray(schema.billingPayments.workspaceId, f.workspaceIds),
              inArray(schema.billingPayments.status, ['created', 'failed']),
              // Money Razorpay took that we could not match stays for our team to look at.
              isNull(schema.billingPayments.razorpayPaymentId),
            ),
          ),
        ]
      : []),
    ...(ids.length ? [db.delete(schema.events).where(inArray(schema.events.id, ids))] : []),
    ...(f.workspaceIds.length
      ? [db.delete(schema.workspaces).where(inArray(schema.workspaces.id, f.workspaceIds))]
      : []),
    // Sign-in codes waiting for this email (their identifier holds it).
    db.delete(schema.verifications).where(sql`instr(${schema.verifications.identifier}, ${email}) > 0`),
    db.delete(schema.users).where(eq(schema.users.id, userId)),
  ])
}

/** One page's photos, oldest first, for "Download all photos" (build roadmap Part 8). */
export async function photosOfEvent(db: DB, eventId: string) {
  return db
    .select({ id: schema.media.id, r2Key: schema.media.r2Key })
    .from(schema.media)
    .where(eq(schema.media.eventId, eventId))
    .orderBy(asc(schema.media.createdAt), asc(schema.media.id))
    .all()
}

/** Who asked, and for which page (for the photos download's email and file names). */
export async function exportPage(db: DB, eventId: string) {
  return (
    (await db
      .select({ slug: schema.events.slug })
      .from(schema.events)
      .where(eq(schema.events.id, eventId))
      .get()) ?? null
  )
}

/** Downloads of these pages' photos, by anyone (a helper's too), to delete their files with the pages. */
export async function photoExportKeys(db: DB, eventIds: string[]) {
  if (!eventIds.length) return []
  const rows = await db
    .select({
      r2Key: schema.dataExports.r2Key,
      kind: schema.dataExports.kind,
      parts: schema.dataExports.parts,
    })
    .from(schema.dataExports)
    .where(and(inArray(schema.dataExports.eventId, eventIds), isNotNull(schema.dataExports.r2Key)))
    .all()
  return rows.flatMap((r) => exportFiles({ ...r, r2Key: r.r2Key! }))
}

/**
 * Sign-in records (the device's internet address and browser) are kept for a year after they end, to keep
 * accounts safe, then deleted (privacy page, 5 Dec 2026). Returns how many went.
 */
export async function deleteOldSignIns(db: DB, now = new Date()) {
  const cutoff = new Date(now.getTime() - 365 * 86_400_000)
  const rows = await db
    .delete(schema.sessions)
    .where(lt(schema.sessions.expiresAt, cutoff))
    .returning({ id: schema.sessions.id })
  return rows.length
}
