/** Shapes returned by /v1/admin/* (workers/api/src/admin/routes.ts). Dates are ISO strings. */

export type Role = 'super_admin' | 'support' | 'designer' | 'moderator' | 'finance'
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
  | 'templates.publish'
  | 'reports.read'
  | 'reports.action'
  | 'audit.read'

export interface Me {
  user: { id: string; email: string; name: string | null }
  staff: { role: Role; twoFactorEnabled: boolean }
  verified: boolean
  can: Record<Permission, boolean>
}

export interface Stats {
  users: number
  usersThisWeek: number
  liveEvents: number
  rsvps: number
  rsvpsThisWeek: number
  openReports: number
  templatesInReview: number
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
  event: EventRow & { url: string; live: 'live' | 'taken_down' | null; publishedTemplate: string | null }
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
}
