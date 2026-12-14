/**
 * Plan limits that more than one part of the product needs to know. The server enforces them (golden rule 3);
 * the website and the account only show them. `PLAN_LIMITS` below is the one table (Part 9, step 1).
 */

/** Replies a Free page takes (owner, 3 Dec 2026; it was 100). Changing an existing reply always works. */
export const FREE_REPLY_LIMIT = 50

/** Days a Free page is open to guests, counted from the day the account's first page went live (owner, 14 Dec 2026; it was 30). */
export const FREE_OPEN_DAYS = 14

const DAY_MS = 24 * 60 * 60 * 1000

/** When a Free page stops being open to guests: FREE_OPEN_DAYS after the count started. */
export function freeUntil(startedAt: string | Date): string {
  return new Date(new Date(startedAt).getTime() + FREE_OPEN_DAYS * DAY_MS).toISOString()
}

/** Whole days left until then; part of a day counts as a day, and it is never less than none. */
export function freeDaysLeft(until: string, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((new Date(until).getTime() - now.getTime()) / DAY_MS))
}

export type PlanId = 'free' | 'plus' | 'pro'

/** What a plan allows. `null` means no limit. */
export interface PlanLimits {
  /** Pages live at once in the account. */
  livePages: number | null
  /** Functions on one live page. */
  functions: number | null
  /** Replies one page takes. */
  replies: number | null
  /** Days a page is open to guests, counted from the account's first publish. */
  openDays: number | null
  helpers: number | null
  premiumDesigns: boolean
  ownDomain: boolean
  passwordPage: boolean
  /** The photo album after the wedding. */
  album: boolean
  /** The small Linksmyevent badge on the guest page. */
  badge: boolean
}

const PLUS: PlanLimits = {
  livePages: 3,
  functions: null,
  replies: null,
  openDays: null,
  helpers: 1,
  premiumDesigns: true,
  ownDomain: true,
  passwordPage: true,
  album: false,
  badge: false,
}

/** The one table of plan limits (docs/02-data-model.md, "Plan limits"). */
export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: {
    livePages: 1,
    functions: 2,
    replies: FREE_REPLY_LIMIT,
    openDays: FREE_OPEN_DAYS,
    helpers: 0,
    premiumDesigns: false,
    ownDomain: false,
    passwordPage: false,
    album: false,
    badge: true,
  },
  plus: PLUS,
  pro: { ...PLUS, livePages: 10, helpers: 5, album: true },
}

/**
 * "Memory mode": a Free account that once had a plan (payments plan). Free's limits, but its page is never
 * paused: the website promises "your page stays as a memory".
 */
export const MEMORY_LIMITS: PlanLimits = { ...PLAN_LIMITS.free, openDays: null }

export function isPlanId(value: unknown): value is PlanId {
  return value === 'free' || value === 'plus' || value === 'pro'
}

/**
 * The limits for a plan. Anything that is not a plan we know is Free. `limitsOff` (the beta switch) lifts
 * every limit; the badge still follows the plan. `hadPlan` (the account paid once) turns Free into memory mode.
 */
export function planLimits(
  planId: string | null | undefined,
  limitsOff = false,
  hadPlan = false,
): PlanLimits {
  const plan = isPlanId(planId) ? planId : 'free'
  const limits = plan === 'free' && hadPlan ? MEMORY_LIMITS : PLAN_LIMITS[plan]
  if (!limitsOff) return limits
  return {
    livePages: null,
    functions: null,
    replies: null,
    openDays: null,
    helpers: null,
    premiumDesigns: true,
    ownDomain: true,
    passwordPage: true,
    album: true,
    badge: limits.badge,
  }
}

/** The Pro photo album (owner, 3 Dec 2026): 10 GB per page, counting everything stored for it. */
export const ALBUM_BYTES = 10 * 1024 ** 3
/** No album holds more photos than this, whatever their size. */
export const ALBUM_MAX_PHOTOS = 5000
/** One full-size photo. */
export const ALBUM_MAX_FILE = 30 * 1024 * 1024
/** A download is cut into ZIP files no larger than this, so each one can be made and opened anywhere. */
export const ALBUM_ZIP_PHOTOS = 300
export const ALBUM_ZIP_BYTES = 1024 ** 3

/** A page is "nearly full" when this many replies or fewer are left. */
const REPLIES_NEARLY_FULL = 10

/**
 * How close a page is to the replies its plan takes, so the account can warn the couple before guests
 * are turned away. `limit` null means no limit.
 */
export function replyRoom(
  limit: number | null,
  replies: number,
): { state: 'open' | 'nearly_full' | 'full'; left: number | null } {
  if (limit === null) return { state: 'open', left: null }
  const left = Math.max(0, limit - replies)
  return { state: left === 0 ? 'full' : left <= REPLIES_NEARLY_FULL ? 'nearly_full' : 'open', left }
}

/**
 * Pro can be closed by staff (owner, 14 Dec 2026): its photo album and face search cost storage, so the owner
 * wants a switch. While the switch `PRO_CLOSED` is on, the server refuses a new Pro payment, and the website
 * and the account do not show Pro. Whoever has Pro keeps it until their plan ends.
 */
export const PRO_CLOSED = 'pro_closed'
/** Where the API tells the website (KV): `{ proClosed: boolean }`. */
export const SITE_PLANS_KEY = 'site:plans'
/** What the website reads from there; anything else means Pro is offered. */
export function proClosedFrom(stored: unknown): boolean {
  return (
    typeof stored === 'object' && stored !== null && (stored as { proClosed?: unknown }).proClosed === true
  )
}
