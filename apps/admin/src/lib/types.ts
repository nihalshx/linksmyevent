/** Shapes returned by /v1/admin/* (workers/api/src/admin/routes.ts). Dates are ISO strings. */

export type Role = 'super_admin' | 'support' | 'designer' | 'lead_reviewer' | 'moderator' | 'finance'
export type Permission =
  | 'overview.read'
  | 'users.read'
  | 'users.suspend'
  | 'users.view_as'
  | 'events.read'
  | 'events.unpublish'
  | 'events.take_down'
  | 'events.restore'
  | 'events.transfer'
  | 'templates.read'
  | 'templates.upload'
  | 'templates.look'
  | 'templates.publish'
  | 'team.manage'
  | 'staff.manage'
  | 'flags.manage'
  | 'reports.read'
  | 'reports.action'
  | 'audit.read'
  | 'feedback.read'
  | 'feedback.action'
  | 'site.edit'
  | 'domains.read'
  | 'domains.action'
  | 'support.read'
  | 'support.reply'
  | 'builds.manage'
  | 'payments.read'
  | 'payments.refund'
  | 'payments.extend'
  | 'coupons.write'

export interface Me {
  user: { id: string; email: string; name: string | null }
  staff: { role: Role; twoFactorEnabled: boolean }
  verified: boolean
  can: Record<Permission, boolean>
}

export interface Stats {
  users: number
  usersThisWeek: number
  usersToday: number
  liveEvents: number
  rsvps: number
  rsvpsThisWeek: number
  openReports: number
  templatesInReview: number
  newFeedback: number
  openSupport: number
}

/** Something waiting for the team: how many, and since when the oldest. */
export interface Waiting {
  count: number
  oldest: string | null
}

/** The first screen's new parts (the new look, 15 Dec 2026; `overviewExtras` in packages/db). */
export interface OverviewExtras {
  needs: { reports: Waiting; support: Waiting; builds: Waiting; feedback: Waiting }
  plans: { free: number; plus: number; pro: number; freePausing: number; endingSoon: number }
  funnel: { joined: number; madePage: number; wentLive: number; paid: number }
  /** What the Pro album stores for everyone: our biggest bill. */
  album: { photos: number; bytes: number }
  /** Pages by where they stand. */
  pages: Record<EventStatus, number>
  /** The switch "Pro plan closed" (Team and switches). */
  proClosed: boolean
}

/** Money on the first screen: what was paid and not refunded. Only for roles that see payments. */
export interface Money {
  keptPaise: number
  refundedPaise: number
  monthPaise: number
  lastMonthPaise: number
  todayPaise: number
  sales: number
  salesToday: number
  plus: number
  pro: number
  /** The last 30 India days, oldest first. */
  days: { day: string; paise: number }[]
}

/** A note from a couple (task 1.25). */
export interface FeedbackRow {
  id: string
  rating: number | null
  message: string | null
  source: 'ready' | 'more'
  canContact: boolean
  status: 'new' | 'done'
  createdAt: string
  userId: string
  email: string
  name: string | null
  eventId: string | null
  eventTitle: string | null
  eventSlug: string | null
}

export interface FeedbackRatings {
  counts: Record<string, number>
  total: number
  average: number | null
}

/** The nightly backup (workers/api/src/ops.ts). */
export type BackupStatus =
  | { ok: true; at: string; key: string; bytes: number; tables: number; rows: number }
  | { ok: false; at: string; error: string; lastGood?: BackupStatus }

/** The 10-minute event page check (workers/render/src/health.ts). */
export interface PagesCheck {
  ok: boolean
  at: string
  ms: number
  error?: string
  failingSince?: string
}

export interface Ops {
  backup: BackupStatus | null
  pages: PagesCheck | null
}

export interface UserRow {
  id: string
  email: string
  name: string | null
  createdAt: string
  lastLoginAt: string | null
  suspendedAt: string | null
  staffRole: Role | null
  /** The plan of the person's own account. */
  plan: 'free' | 'plus' | 'pro'
  events: number
}

export type EventStatus = 'draft' | 'live' | 'unpublished' | 'taken_down'

export interface UserEvent {
  id: string
  slug: string
  title: string
  status: EventStatus
  mainDate: string
  role: string
  workspaceId: string
}

export interface AuditEntry {
  id: string
  action: string
  targetType: string
  targetId: string
  details: Record<string, unknown>
  createdAt: string
  staffEmail: string
  targetLabel: string | null
}

export interface UserDetail {
  user: UserRow & { suspendedReason: string | null }
  events: UserEvent[]
  history: AuditEntry[]
}

export interface ViewAs {
  user: { id: string; email: string; name: string | null }
  events: (UserEvent & {
    functions: { name: string; startsAt: string; venueName?: string; hasMap: boolean }[]
    sections: { type: string; enabled: boolean }[]
    template: string
    photos: number
    guests: number
    replies: { replies: number; coming: number; notComing: number; maybe: number }
  })[]
}

export interface EventRow {
  id: string
  slug: string
  title: string
  occasion: string
  status: EventStatus
  mainDate: string
  publishedAt: string | null
  createdAt: string
  workspaceId: string
  ownerEmail: string
  ownerId: string
}

export type ReportReason = 'scam' | 'impersonation' | 'harmful' | 'spam' | 'other'
export type ReportStatus = 'open' | 'actioned' | 'dismissed'

export interface ReportRow {
  id: string
  reason: ReportReason
  details: string | null
  /** "auto": the scam word check on publish found something (details lists the words). */
  source: 'guest' | 'auto'
  status: ReportStatus
  createdAt: string
  eventId: string
  slug: string
  title: string
  eventStatus: EventStatus
}

export interface EventDetail {
  event: EventRow & {
    url: string
    live: 'live' | 'taken_down' | null
    publishedTemplate: string | null
    publishedTemplateName: string | null
  }
  reports: {
    id: string
    reason: ReportReason
    details: string | null
    source: 'guest' | 'auto'
    status: ReportStatus
    createdAt: string
  }[]
  history: AuditEntry[]
}

export interface TemplateRow {
  id: string
  slug: string
  name: string
  occasions: string[]
  tier: 'free' | 'premium'
  status: 'draft' | 'in_review' | 'published' | 'retired'
  currentVersion: string | null
  createdAt: string
  bundleReady: boolean
  /** A newer version uploaded behind the live one, waiting to be published. */
  pendingVersion: string | null
  pendingReady: boolean
  /** Live pages still showing an older version of this design (a fix reaches them only when updated). */
  olderLivePages: number
  /** Live pages whose design this is. */
  livePages: number
  /** What the design shows, in plain words, worked out from its files (build roadmap Part 7). */
  shows: string[] | null
  /** The New badge's last day (YYYY-MM-DD), or null. */
  newUntil: string | null
}

/** One of the ten checks on an uploaded design; 7, 9 and 10 come from the designer's own pnpm check. */
export interface ReportCheck {
  id: number
  name: string
  status: 'pass' | 'warn' | 'fail' | 'skip'
  messages: string[]
  from?: 'designer'
}

export interface UploadReport {
  passed: boolean
  generatedAt: string
  weightKb?: number
  checks: ReportCheck[]
}
