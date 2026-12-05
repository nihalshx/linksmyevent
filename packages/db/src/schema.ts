import type { BuildChange, BuildRequest, CouponItem, EventContent } from '@linksmyevent/content'
import { sql } from 'drizzle-orm'
import {
  customType,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

/**
 * Phase 1 tables (docs/02-data-model.md). Column names are snake_case in SQL, camelCase in code.
 *
 * Every timestamp is stored as an ISO 8601 UTC string (CLAUDE.md "Dates"), but read and written
 * as a Date in code, which is what Better Auth expects.
 */
const isoTime = customType<{ data: Date; driverData: string }>({
  dataType: () => 'text',
  toDriver: (value) => value.toISOString(),
  fromDriver: (value) => new Date(value),
})

const json = <T>() =>
  customType<{ data: T; driverData: string }>({
    dataType: () => 'text',
    toDriver: (value) => JSON.stringify(value),
    fromDriver: (value) => JSON.parse(value) as T,
  })

const bool = (name: string) => integer(name, { mode: 'boolean' })
const createdAt = () =>
  isoTime('created_at')
    .notNull()
    .$defaultFn(() => new Date())
const updatedAt = () =>
  isoTime('updated_at')
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date())

// ---------------------------------------------------------------- accounts

/** Better Auth's "user" model, named `users` and extended with our columns. */
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull().default(''),
  emailVerified: bool('email_verified').notNull().default(false),
  /** Better Auth calls this `image`; mapped in workers/api/src/auth.ts. */
  avatarUrl: text('avatar_url'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  lastLoginAt: isoTime('last_login_at'),
  deletedAt: isoTime('deleted_at'),
  /** Set by staff (admin "Suspend"). A suspended person can't sign in; their pages stay as they are. */
  suspendedAt: isoTime('suspended_at'),
  suspendedReason: text('suspended_reason'),
})

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull().unique(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: isoTime('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
)

export const accounts = sqliteTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: isoTime('access_token_expires_at'),
    refreshTokenExpiresAt: isoTime('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('accounts_user_idx').on(t.userId)],
)

export const verifications = sqliteTable(
  'verifications',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: isoTime('expires_at').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('verifications_identifier_idx').on(t.identifier)],
)

export const workspaces = sqliteTable('workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['personal'] })
    .notNull()
    .default('personal'),
  ownerUserId: text('owner_user_id')
    .notNull()
    .references(() => users.id),
  planId: text('plan_id').notNull().default('free'),
  /** When Free's 30 days open to guests started: the first publish while limits apply. Set once (Part 8d). */
  freeStartedAt: text('free_started_at'),
  /** The last "your page will pause" email sent: 0 none, 5 the 5-day one, 1 the 1-day one. */
  freeReminded: integer('free_reminded').notNull().default(0),
  /** "Had a plan": set the first time a plan starts and never cleared (payments plan). Free + this = memory mode. */
  paidUntil: text('paid_until'),
  createdAt: createdAt(),
})

export const ROLES = ['owner', 'editor', 'viewer'] as const
export type Role = (typeof ROLES)[number]

export const workspaceMembers = sqliteTable(
  'workspace_members',
  {
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ROLES }).notNull(),
    invitedBy: text('invited_by'),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.userId] }), index('members_user_idx').on(t.userId)],
)

/** Helpers are invited by email (build roadmap Part 6). Only a SHA-256 of the one-time token is kept. */
export const INVITE_ROLES = ['editor', 'viewer'] as const
export type InviteRole = (typeof INVITE_ROLES)[number]

export const invites = sqliteTable(
  'invites',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    /** The page the invite was sent from: named in the email, opened after joining. */
    eventId: text('event_id').notNull(),
    /** Lower-case. */
    email: text('email').notNull(),
    role: text('role', { enum: INVITE_ROLES }).notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    invitedBy: text('invited_by').notNull(),
    sentAt: isoTime('sent_at').notNull(),
    expiresAt: isoTime('expires_at').notNull(),
    acceptedAt: isoTime('accepted_at'),
    createdAt: createdAt(),
  },
  (t) => [index('invites_workspace_idx').on(t.workspaceId)],
)

// ---------------------------------------------------------------- events

export const EVENT_STATUSES = ['draft', 'live', 'unpublished', 'memory', 'taken_down'] as const
export type EventStatus = (typeof EVENT_STATUSES)[number]

export const events = sqliteTable(
  'events',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id),
    slug: text('slug').notNull().unique(),
    occasion: text('occasion').notNull(),
    title: text('title').notNull(),
    status: text('status', { enum: EVENT_STATUSES }).notNull().default('draft'),
    draftContent: json<EventContent>()('draft_content').notNull(),
    publishedAt: isoTime('published_at'),
    /** YYYY-MM-DD, copied from draftContent.mainDate for listing and sorting. */
    mainDate: text('main_date').notNull(),
    /** The page password as a PBKDF2 hash (never the password; never sent to the app). Part 5. */
    passwordHash: text('password_hash'),
    /** Taken offline when the account's plan ended; a new plan brings it back (payments plan). */
    offlineByPlan: bool('offline_by_plan').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('events_workspace_idx').on(t.workspaceId)],
)

/**
 * A couple's own web address (build roadmap Part 6): a Cloudflare for SaaS custom hostname. When it is
 * active, KV host:<hostname> points at the event and the page server answers on it.
 */
export const DOMAIN_STATUSES = ['pending', 'active', 'failed'] as const
export type DomainStatus = (typeof DOMAIN_STATUSES)[number]

export const domains = sqliteTable('domains', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .notNull()
    .unique()
    .references(() => events.id, { onDelete: 'cascade' }),
  hostname: text('hostname').notNull().unique(),
  cfHostnameId: text('cf_hostname_id').notNull(),
  status: text('status', { enum: DOMAIN_STATUSES }).notNull().default('pending'),
  /** Plain words for the couple and support when the address needs help. */
  lastError: text('last_error'),
  lastCheckedAt: isoTime('last_checked_at'),
  /** Set once, when the "is live" email is sent. */
  liveEmailAt: isoTime('live_email_at'),
  /** The plan ended, so the page no longer answers on this address; a new plan turns it back on. */
  pausedByPlan: bool('paused_by_plan').notNull().default(false),
  createdAt: createdAt(),
})

/**
 * A page's earlier link names (easy link change, 5 Dec 2026): KV slug:<name> keeps pointing at the page, the
 * page server forwards it to the current name, and nobody else can take it. Three per page at most.
 */
export const oldLinks = sqliteTable(
  'old_links',
  {
    slug: text('slug').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [index('old_links_event_idx').on(t.eventId)],
)

// ---------------------------------------------------------------- guests and RSVP

export const guestGroups = sqliteTable(
  'guest_groups',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
  },
  (t) => [index('groups_event_idx').on(t.eventId)],
)

export const guests = sqliteTable(
  'guests',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** E.164, e.g. +919876543210 */
    phone: text('phone'),
    email: text('email'),
    partySize: integer('party_size').notNull().default(1),
    groupId: text('group_id').references(() => guestGroups.id, { onDelete: 'set null' }),
    tags: json<string[]>()('tags')
      .notNull()
      .$defaultFn(() => []),
    /** Unused: personal guest links were dropped (owner, 30 Nov 2026). Kept to avoid a migration. */
    token: text('token').unique(),
    notes: text('notes'),
    createdAt: createdAt(),
  },
  (t) => [index('guests_event_idx').on(t.eventId), index('guests_event_phone_idx').on(t.eventId, t.phone)],
)

export const ATTENDING = ['yes', 'no', 'maybe'] as const
export type Attending = (typeof ATTENDING)[number]

export const rsvps = sqliteTable(
  'rsvps',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    guestId: text('guest_id').references(() => guests.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    phone: text('phone'),
    attending: text('attending', { enum: ATTENDING }).notNull(),
    guestCount: integer('guest_count').notNull().default(1),
    food: text('food'),
    message: text('message'),
    answers: json<Record<string, string | boolean>>()('answers')
      .notNull()
      .$defaultFn(() => ({})),
    /** SHA-256 of IP + secret salt. Never the IP itself. */
    ipHash: text('ip_hash'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('rsvps_event_idx').on(t.eventId),
    index('rsvps_event_phone_idx').on(t.eventId, t.phone),
    index('rsvps_guest_idx').on(t.guestId),
  ],
)

export const rsvpFunctionAnswers = sqliteTable(
  'rsvp_function_answers',
  {
    rsvpId: text('rsvp_id')
      .notNull()
      .references(() => rsvps.id, { onDelete: 'cascade' }),
    functionId: text('function_id').notNull(),
    attending: bool('attending').notNull(),
    count: integer('count').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.rsvpId, t.functionId] })],
)

export const remindersLog = sqliteTable(
  'reminders_log',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    guestId: text('guest_id').references(() => guests.id, { onDelete: 'set null' }),
    sentByUserId: text('sent_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    channel: text('channel', { enum: ['whatsapp_link'] })
      .notNull()
      .default('whatsapp_link'),
    createdAt: createdAt(),
  },
  (t) => [index('reminders_event_idx').on(t.eventId)],
)

// ---------------------------------------------------------------- media

export const media = sqliteTable(
  'media',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    eventId: text('event_id').references(() => events.id, { onDelete: 'cascade' }),
    r2Key: text('r2_key').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    bytes: integer('bytes').notNull(),
    mime: text('mime').notNull(),
    uploadedBy: text('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('media_event_idx').on(t.eventId), index('media_workspace_idx').on(t.workspaceId)],
)

// ---------------------------------------------------------------- templates

export const templates = sqliteTable('templates', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  occasions: json<string[]>()('occasions').notNull(),
  tags: json<string[]>()('tags')
    .notNull()
    .$defaultFn(() => []),
  tier: text('tier', { enum: ['free', 'premium'] })
    .notNull()
    .default('free'),
  status: text('status', { enum: ['draft', 'in_review', 'published', 'retired'] })
    .notNull()
    .default('draft'),
  currentVersion: text('current_version'),
  previewImage: text('preview_image'),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  /** Shows a New badge until this day (YYYY-MM-DD), set in admin (build roadmap Part 7). */
  newUntil: text('new_until'),
  /** What the design shows, in plain words, worked out from its files for `showsVersion`. */
  shows: json<string[]>()('shows'),
  showsVersion: text('shows_version'),
})

export const templateVersions = sqliteTable(
  'template_versions',
  {
    id: text('id').primaryKey(),
    templateId: text('template_id')
      .notNull()
      .references(() => templates.id, { onDelete: 'cascade' }),
    version: text('version').notNull(),
    r2Key: text('r2_key').notNull(),
    manifest: json<Record<string, unknown>>()('manifest').notNull(),
    checkReport: json<Record<string, unknown>>()('check_report'),
    submittedBy: text('submitted_by'),
    reviewedBy: text('reviewed_by'),
    reviewNote: text('review_note'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('template_versions_unique').on(t.templateId, t.version)],
)

// ---------------------------------------------------------------- admin and safety

export const STAFF_ROLES = [
  'super_admin',
  'support',
  'designer',
  'lead_reviewer',
  'moderator',
  'finance',
] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

export const staff = sqliteTable('staff', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => users.id),
  role: text('role', { enum: STAFF_ROLES }).notNull(),
  twoFactorEnabled: bool('two_factor_enabled').notNull().default(false),
  /** Authenticator-app secret, encrypted (AES-GCM) by the API. Never stored or logged in plain text. */
  totpSecret: text('totp_secret'),
  /** Last accepted 30-second step, so a code can't be used twice. */
  totpLastStep: integer('totp_last_step'),
  /** Wrong 2-step codes in the 15 minutes from `codeFailsAt`; at 5 no code is taken until they pass. */
  codeFails: integer('code_fails').notNull().default(0),
  codeFailsAt: isoTime('code_fails_at'),
  /** Removed from the team (build roadmap Part 8): the row stays for the audit log, access ends. */
  removedAt: isoTime('removed_at'),
  createdAt: createdAt(),
})

/**
 * Notes from couples during the beta (phase 1 task 1.25): a one-tap "how easy was it" after the
 * first publish, and "Tell us what to improve" in More. Only signed-in people can send one.
 */
export const feedback = sqliteTable(
  'feedback',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    eventId: text('event_id').references(() => events.id, { onDelete: 'set null' }),
    /** 1 very hard … 5 very easy */
    rating: integer('rating'),
    message: text('message'),
    /** Which screen it came from: "ready" (after publishing) or "more". */
    source: text('source', { enum: ['ready', 'more'] }).notNull(),
    /** The person said we may email them about it. */
    canContact: bool('can_contact').notNull().default(false),
    status: text('status', { enum: ['new', 'done'] })
      .notNull()
      .default('new'),
    createdAt: createdAt(),
  },
  (t) => [index('feedback_status_idx').on(t.status)],
)

export const reports = sqliteTable(
  'reports',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    details: text('details'),
    reporterIpHash: text('reporter_ip_hash'),
    /** "guest" from "Report this page"; "auto" from the scam word check on publish. */
    source: text('source', { enum: ['guest', 'auto'] })
      .notNull()
      .default('guest'),
    status: text('status', { enum: ['open', 'actioned', 'dismissed'] })
      .notNull()
      .default('open'),
    handledBy: text('handled_by').references(() => staff.id),
    createdAt: createdAt(),
  },
  (t) => [index('reports_status_idx').on(t.status)],
)

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: text('id').primaryKey(),
    staffId: text('staff_id')
      .notNull()
      .references(() => staff.id),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: text('target_id').notNull(),
    details: json<Record<string, unknown>>()('details')
      .notNull()
      .$defaultFn(() => ({})),
    ip: text('ip'),
    createdAt: createdAt(),
  },
  (t) => [index('audit_target_idx').on(t.targetType, t.targetId), index('audit_created_idx').on(t.createdAt)],
)

export const featureFlags = sqliteTable('feature_flags', {
  key: text('key').primaryKey(),
  enabled: bool('enabled').notNull().default(false),
  rules: json<Record<string, unknown>>()('rules')
    .notNull()
    .default(sql`'{}'`),
})

// ---------------------------------------------------------------- website (build roadmap Part 2)

export const SITE_VERSION_STATUSES = ['draft', 'published', 'old'] as const

/** Numbered versions of the website's settings: at most one draft, one published, the rest old. */
export const siteVersions = sqliteTable(
  'site_versions',
  {
    id: text('id').primaryKey(),
    number: integer('number').notNull(),
    status: text('status', { enum: SITE_VERSION_STATUSES }).notNull(),
    data: json<unknown>()('data').notNull(),
    createdBy: text('created_by').notNull(),
    createdAt: createdAt(),
    publishedAt: isoTime('published_at'),
  },
  (t) => [
    uniqueIndex('site_versions_number_idx').on(t.number),
    index('site_versions_status_idx').on(t.status),
  ],
)

// 'logo' and 'favicon': the website's own logo and small browser-tab icon. The column is plain text, so a new
// kind needs no migration.
export const SITE_MEDIA_KINDS = ['photo', 'video', 'sticker', 'song', 'logo', 'favicon'] as const

/**
 * The website's own photos, videos and stickers (staff only), stored in R2 under `site/<id>/`, and (Part 8) the
 * library songs couples can choose for their page (width and height are 0 for a song).
 */
export const siteMedia = sqliteTable('site_media', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: SITE_MEDIA_KINDS }).notNull(),
  name: text('name').notNull(),
  r2Key: text('r2_key').notNull(),
  bytes: integer('bytes').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  seconds: integer('seconds'),
  createdBy: text('created_by').notNull(),
  createdAt: createdAt(),
})

/** Offers for the top bar, the pop-up and the plans; `data` is an `Offer` from packages/content. */
export const offers = sqliteTable('offers', {
  id: text('id').primaryKey(),
  data: json<unknown>()('data').notNull(),
  createdBy: text('created_by').notNull(),
  updatedAt: updatedAt(),
})

// ---------------------------------------------------------------- blog (build roadmap Part 7)

export const ARTICLE_STATUSES = ['draft', 'published'] as const
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number]

/** Articles for the "Ideas" pages. Staff write them in admin; publishing copies them to KV for the site. */
export const articles = sqliteTable('articles', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  topic: text('topic').notNull(),
  /** The article in the small Markdown subset `articleHtml` draws (packages/content/src/article.ts). */
  body: text('body').notNull(),
  seoTitle: text('seo_title').notNull().default(''),
  seoDescription: text('seo_description').notNull().default(''),
  coverMediaId: text('cover_media_id'),
  status: text('status', { enum: ARTICLE_STATUSES }).notNull().default('draft'),
  publishedAt: isoTime('published_at'),
  /** The staff member who started it. */
  createdBy: text('created_by').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

// ---------------------------------------------------------------- support (build roadmap Part 7)

export const SUPPORT_TOPICS = ['help', 'feedback', 'report', 'other'] as const
export type SupportTopic = (typeof SUPPORT_TOPICS)[number]
export const SUPPORT_STATUSES = ['open', 'waiting', 'done'] as const
export type SupportStatus = (typeof SUPPORT_STATUSES)[number]

/** A message from the website's contact form or the account's Help form, for the admin support inbox. */
export const supportMessages = sqliteTable(
  'support_messages',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    eventId: text('event_id').references(() => events.id, { onDelete: 'set null' }),
    topic: text('topic', { enum: SUPPORT_TOPICS }).notNull(),
    message: text('message').notNull(),
    status: text('status', { enum: SUPPORT_STATUSES }).notNull().default('open'),
    source: text('source', { enum: ['website', 'account'] }).notNull(),
    /** SHA-256 of IP + salt (website form only). Never the IP itself. */
    ipHash: text('ip_hash'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('support_status_idx').on(t.status, t.createdAt)],
)

/** A staff reply, sent by email (Resend). */
export const supportReplies = sqliteTable('support_replies', {
  id: text('id').primaryKey(),
  messageId: text('message_id')
    .notNull()
    .references(() => supportMessages.id, { onDelete: 'cascade' }),
  staffId: text('staff_id').notNull(),
  body: text('body').notNull(),
  createdAt: createdAt(),
})

// ---------------------------------------------------------------- your data (build roadmap Part 7)

export const EXPORT_STATUSES = ['preparing', 'ready', 'failed'] as const
export type ExportStatus = (typeof EXPORT_STATUSES)[number]
/** `everything` is Your data (Part 7); `photos` is one page's photos (Part 8, "Download all photos"). */
export const EXPORT_KINDS = ['everything', 'photos', 'album'] as const
export type ExportKind = (typeof EXPORT_KINDS)[number]

/**
 * "Download everything": one ZIP per request, built by a queue job into R2 at exports/<userId>/<id>.zip and
 * kept 7 days. The row keeps only ids and times; the nightly clean-up removes the ZIP and clears r2Key.
 */
export const dataExports = sqliteTable(
  'exports',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text('status', { enum: EXPORT_STATUSES }).notNull().default('preparing'),
    kind: text('kind', { enum: EXPORT_KINDS }).notNull().default('everything'),
    /** The page, for a photos download. */
    eventId: text('event_id').references(() => events.id, { onDelete: 'cascade' }),
    r2Key: text('r2_key'),
    /** How many ZIP files it is. An album download has several: <r2Key minus .zip>-<n>.zip, n from 1. */
    parts: integer('parts').notNull().default(1),
    createdAt: createdAt(),
    readyAt: isoTime('ready_at'),
    expiresAt: isoTime('expires_at'),
  },
  (t) => [index('exports_user_idx').on(t.userId, t.createdAt)],
)

/**
 * What is left of a deleted account (build roadmap Part 7): only counts and the day, never an id, a name or an
 * email. For the admin's numbers.
 */
export const deletedAccounts = sqliteTable('deleted_accounts', {
  id: text('id').primaryKey(),
  /** YYYY-MM-DD (India time). */
  day: text('day').notNull(),
  pages: integer('pages').notNull(),
  guests: integer('guests').notNull(),
  replies: integer('replies').notNull(),
  photos: integer('photos').notNull(),
})

/**
 * The studio's look draft for a design (build roadmap Part 8, board StudioEditor): one per design, always on
 * the live version it was saved on. "Send for review" turns it into a new version and clears it.
 */
export const designLooks = sqliteTable('design_looks', {
  templateId: text('template_id')
    .primaryKey()
    .references(() => templates.id, { onDelete: 'cascade' }),
  baseVersion: text('base_version').notNull(),
  look: json<Record<string, unknown>>()('look').notNull(),
  report: json<Record<string, unknown>>()('report').notNull(),
  /** Staff id. */
  updatedBy: text('updated_by').notNull(),
  updatedAt: updatedAt(),
})

export const TEAM_ROLES = ['designer', 'lead_reviewer'] as const
export type TeamRole = (typeof TEAM_ROLES)[number]

/**
 * An invite to the design team (build roadmap Part 8, board StudioTeam): sent by a super admin, works once for
 * 7 days, for this email only. Only a SHA-256 of the token is kept.
 */
export const staffInvites = sqliteTable('staff_invites', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  role: text('role', { enum: TEAM_ROLES }).notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  /** Staff id. */
  invitedBy: text('invited_by').notNull(),
  expiresAt: isoTime('expires_at').notNull(),
  acceptedAt: isoTime('accepted_at'),
  createdAt: createdAt(),
})

export const WISH_STATUSES = ['new', 'shown', 'hidden'] as const
export type WishStatus = (typeof WISH_STATUSES)[number]

/**
 * A wish a guest leaves on the page (build roadmap Part 8, board WishesInbox). New wishes wait for the couple;
 * only "shown" ones appear on the page. Name and words are personal data: never logged.
 */
export const wishes = sqliteTable(
  'wishes',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    message: text('message').notNull(),
    status: text('status', { enum: WISH_STATUSES }).notNull().default('new'),
    /** SHA-256 of IP + secret salt. Never the IP itself. */
    ipHash: text('ip_hash'),
    createdAt: createdAt(),
  },
  (t) => [index('wishes_event_idx').on(t.eventId, t.createdAt)],
)

export const REPLY_EMAIL_MODES = ['every', 'daily', 'off'] as const

/**
 * "Emails about replies" (build roadmap Part 8, board ReplyEmails): the owner's choice for a page. No row means
 * "Once a day". `alsoTo` holds the user ids of helpers who also get them (only current helpers are emailed).
 */
export const replyEmails = sqliteTable('reply_emails', {
  eventId: text('event_id')
    .primaryKey()
    .references(() => events.id, { onDelete: 'cascade' }),
  mode: text('mode', { enum: REPLY_EMAIL_MODES }).notNull().default('daily'),
  alsoTo: json<string[]>()('also_to')
    .notNull()
    .$defaultFn(() => []),
  updatedAt: updatedAt(),
})

/**
 * Page history (build roadmap Part 8, board PageHistory): what guests saw after each publish, newest 30 kept.
 * Going back publishes an old one again; guests, replies and settings are not part of it.
 */
export const pageVersions = sqliteTable(
  'page_versions',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    content: json<EventContent>()('content').notNull(),
    templateId: text('template_id').notNull(),
    templateVersion: text('template_version').notNull(),
    summary: text('summary').notNull(),
    publishedBy: text('published_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('page_versions_event_idx').on(t.eventId, t.createdAt)],
)

// ---------------------------------------------------------------- Built for you (Part 8d)

export const BUILD_STATUSES = ['new', 'building', 'with_couple', 'done'] as const

/**
 * A couple asked our team to build their page (spec 2026-12-03 section 8). The page is a draft in the couple's
 * own account; `assignedUserId` is the one staff member who may open it, and only while the request is
 * `building` or `with_couple`. Deleted with the page or the account.
 */
export const buildRequests = sqliteTable(
  'build_requests',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    /** Who asked. */
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text('status', { enum: BUILD_STATUSES }).notNull().default('new'),
    /** What the couple sent (BuildRequestSchema). Personal data: never logged, never in the audit log. */
    details: json<BuildRequest>()('details').notNull(),
    /** The couple's change notes while they check the page, oldest first. */
    changes: json<BuildChange[]>()('changes')
      .notNull()
      .default(sql`'[]'`),
    /** The staff member building it (their user id). Staff accounts are never deleted. */
    assignedUserId: text('assigned_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Paid for (Part 9 sets this; until then requests are taken without payment). */
    paidAt: isoTime('paid_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('build_requests_status_idx').on(t.status, t.createdAt),
    index('build_requests_event_idx').on(t.eventId),
    index('build_requests_user_idx').on(t.userId),
  ],
)

// ---------------------------------------------------------------- the Pro photo album (Part 8d)

/**
 * One photo of a page's album. The files sit under `r2Key`: `600.webp`, `1600.webp` and `full` (the photo as it
 * was uploaded, without its location). `bytes` is everything stored for it and counts towards the 10 GB.
 */
export const albumPhotos = sqliteTable(
  'album_photos',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    /** The function it belongs to; null (or a function that is gone) shows under "More photos". */
    functionId: text('function_id'),
    r2Key: text('r2_key').notNull(),
    /** The size of the 1600 px copy. */
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    bytes: integer('bytes').notNull(),
    fullBytes: integer('full_bytes').notNull(),
    fullMime: text('full_mime').notNull(),
    uploadedBy: text('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    /** When this photo's faces were looked for; null until then, and again when face search is turned off. */
    facesAt: isoTime('faces_at'),
    createdAt: createdAt(),
  },
  (t) => [index('album_photos_event_idx').on(t.eventId)],
)

/**
 * One person found in a page's album (face search). `centre` is the average of the face numbers that were
 * matched to this person: personal data, used only to match the next upload of the same album. It is never
 * sent to guests, never logged, never exported, and is deleted with the album or when face search goes off.
 */
export const albumFaces = sqliteTable(
  'album_faces',
  {
    id: text('id').primaryKey(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    centre: json<number[]>()('centre').notNull(),
    /** How many faces made up `centre`. */
    n: integer('n').notNull().default(1),
    /** The couple chose to hide this person from guests. */
    hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
    /** A small picture of the face. */
    r2Key: text('r2_key').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('album_faces_event_idx').on(t.eventId)],
)

export const albumFacePhotos = sqliteTable(
  'album_face_photos',
  {
    faceId: text('face_id')
      .notNull()
      .references(() => albumFaces.id, { onDelete: 'cascade' }),
    photoId: text('photo_id')
      .notNull()
      .references(() => albumPhotos.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.faceId, t.photoId] }), index('album_face_photos_photo_idx').on(t.photoId)],
)

// ---------------------------------------------------------------- plans and payments (build roadmap Part 9)

/**
 * Payments (plan 2026-12-03-payments). We never store card numbers, UPI ids, bank names or the body of a
 * Razorpay request or webhook: only Razorpay's ids, amounts in paise and a status.
 */
export const BILLING_PLANS = ['plus', 'pro'] as const
export const BILLING_PERIODS = ['yearly', 'monthly', 'gift'] as const
export type BillingPeriod = (typeof BILLING_PERIODS)[number]
export const SUBSCRIPTION_STATUSES = ['active', 'past_due', 'cancelled', 'ended'] as const
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number]

/** The account's plan period: one row per account, kept when the plan ends. */
export const billingSubscriptions = sqliteTable('billing_subscriptions', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id')
    .notNull()
    .unique()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  plan: text('plan', { enum: BILLING_PLANS }).notNull(),
  period: text('period', { enum: BILLING_PERIODS }).notNull(),
  status: text('status', { enum: SUBSCRIPTION_STATUSES }).notNull(),
  /** Razorpay's subscription id (monthly auto-renew only). */
  razorpaySubscriptionId: text('razorpay_subscription_id').unique(),
  /** ISO time the paid period ends. */
  currentPeriodEnd: text('current_period_end').notNull(),
  /** Auto-renew was stopped: the plan runs to `currentPeriodEnd`, then ends. */
  cancelAtEnd: bool('cancel_at_end').notNull().default(false),
  /** A monthly payment failed: the plan stays until this moment. */
  graceUntil: text('grace_until'),
  /** The last "your plan ends soon" email: 0 none, 14 or 3 (days before). */
  reminded: integer('reminded').notNull().default(0),
  /** A Pro album after the plan ended: its photos are deleted at this moment. */
  albumDeleteAt: text('album_delete_at'),
  /** The last album warning: 0 none, 90 (at the end), 14 or 3 (days before the delete). */
  albumWarned: integer('album_warned').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const PAYMENT_KINDS = ['plan', 'build'] as const
export const PAYMENT_STATUSES = ['created', 'paid', 'refunded', 'failed'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

/** A copy made at payment time, so a later change of name never changes an old receipt. */
export interface InvoiceCopy {
  number: string
  /** ISO time. */
  date: string
  buyerName: string
  buyerEmail: string
  line: string
  amountPaise: number
  seller: { name: string; address: string }
}

/**
 * The plan a paid plan payment took over from (an upgrade, an early renewal, or a plan our team gave), and
 * the day that plan was to end. Refunding the payment puts the account back on it while it has days left.
 */
export interface ReplacedPlan {
  plan: 'plus' | 'pro'
  period: 'yearly' | 'monthly' | 'gift'
  /** ISO time. */
  until: string
}

/**
 * One payment, from the moment the couple taps Pay. The account link (`workspaceId`, `userId`) is cleared when
 * the account is deleted; the receipt row itself is kept 8 years, as account books must be.
 */
export const billingPayments = sqliteTable(
  'billing_payments',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id').references(() => workspaces.id, { onDelete: 'set null' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    kind: text('kind', { enum: PAYMENT_KINDS }).notNull(),
    plan: text('plan', { enum: BILLING_PLANS }),
    period: text('period', { enum: ['yearly', 'monthly'] }),
    buildRequestId: text('build_request_id').references(() => buildRequests.id, { onDelete: 'set null' }),
    /** What is paid, worked out on the server. */
    amountPaise: integer('amount_paise').notNull(),
    /** The price before any offer, coupon or credit. */
    listPaise: integer('list_paise').notNull(),
    couponId: text('coupon_id'),
    offerId: text('offer_id'),
    /** Unused days of the old yearly plan, taken off this one. */
    creditPaise: integer('credit_paise').notNull().default(0),
    status: text('status', { enum: PAYMENT_STATUSES }).notNull().default('created'),
    razorpayOrderId: text('razorpay_order_id').unique(),
    razorpaySubscriptionId: text('razorpay_subscription_id'),
    razorpayPaymentId: text('razorpay_payment_id').unique(),
    razorpayRefundId: text('razorpay_refund_id'),
    invoiceNumber: text('invoice_number').unique(),
    invoice: json<InvoiceCopy>()('invoice'),
    replaced: json<ReplacedPlan>()('replaced'),
    paidAt: isoTime('paid_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('billing_payments_workspace_idx').on(t.workspaceId, t.createdAt),
    index('billing_payments_status_idx').on(t.status, t.createdAt),
    index('billing_payments_subscription_idx').on(t.razorpaySubscriptionId),
  ],
)

/** A code our team makes in admin (CouponSchema in packages/content). */
export const coupons = sqliteTable('coupons', {
  id: text('id').primaryKey(),
  /** Stored in capital letters. */
  code: text('code').notNull().unique(),
  pct: integer('pct'),
  offPaise: integer('off_paise'),
  plans: json<CouponItem[]>()('plans').notNull(),
  startsAt: text('starts_at').notNull(),
  endsAt: text('ends_at').notNull(),
  maxUses: integer('max_uses'),
  used: integer('used').notNull().default(0),
  endedAt: text('ended_at'),
  createdBy: text('created_by').notNull(),
  createdAt: createdAt(),
})

/** One account uses a code once. */
export const couponUses = sqliteTable(
  'coupon_uses',
  {
    couponId: text('coupon_id')
      .notNull()
      .references(() => coupons.id, { onDelete: 'cascade' }),
    workspaceId: text('workspace_id').notNull(),
    paymentId: text('payment_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.couponId, t.workspaceId] })],
)

/** Razorpay's event ids we have seen, so a webhook that arrives twice changes nothing. Never the body. */
export const webhookEvents = sqliteTable('webhook_events', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  receivedAt: isoTime('received_at').notNull(),
  done: bool('done').notNull().default(false),
})

/** The last receipt number given in each financial year (April to March, India time). */
export const invoiceCounters = sqliteTable('invoice_counters', {
  year: text('year').primaryKey(),
  next: integer('next').notNull(),
})
