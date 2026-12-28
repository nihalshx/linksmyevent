import type { EventContent, MediaRef, PhotoSpots } from '@linksmyevent/content'

/** 'builder' is our own team member making a Built for you page: they reach its words, design and photos only. */
export type Role = 'owner' | 'editor' | 'viewer' | 'builder'

export interface Me {
  user: { id: string; email: string; name: string; avatarUrl: string | null }
  workspaces: { id: string; name: string; kind: string; planId: string; role: Role }[]
}

export interface EventSummaryRow {
  id: string
  slug: string
  title: string
  occasion: string
  status: 'draft' | 'live' | 'unpublished' | 'memory' | 'taken_down'
  mainDate: string
  url: string
  role: Role
}

export interface EventView {
  id: string
  slug: string
  title: string
  occasion: string
  status: EventSummaryRow['status']
  role: Role
  publishedAt: string | null
  updatedAt: string
  url: string
  hasUnpublishedChanges: boolean
  /** The account the page belongs to (Plan and billing shows its plan). */
  workspaceId: string
  content: EventContent
  /** Plus (premium) designs are open: a paid plan, or the beta switch is on (the server decides). */
  plusOpen: boolean
  /** The design the live page shows now; it stays usable even when Plus is locked. */
  liveTemplateId: string | null
  /** What the account's plan allows here (null: no limit). The screens show locks; the server checks. */
  /** `badge`: the page always carries the Linksmyevent badge (Free); false when the couple may turn it off. */
  limits: { functions: number | null; passwordPage: boolean; replies: number | null; badge: boolean }
  /** Guests are asked for a password (Part 5). The password itself is never sent to the app. */
  hasPassword: boolean
  /** The design's name and how many photos it shows: photos follow the design (Part 8d). */
  designName: string
  photoSpots: PhotoSpots
  /** The switches the design offers: a live Google map, hiding its colour dots (owner, 26 Dec 2026). */
  designOptions?: ('liveMap' | 'dressColours')[]
  /**
   * Free is open to guests for 14 days (Part 8d): when that ends, the days left, and whether guests now see
   * "paused". Null on a paid plan, before the first publish, and while limits are off.
   */
  free: { until: string; daysLeft: number; paused: boolean } | null
}

export interface TemplateInfo {
  id: string
  name: string
  tier: 'free' | 'premium'
  occasions: string[]
  version: string
  palettes: { id: string; name: string; vars: Record<string, string> }[]
  introAnimations: string[]
  /** What the couple may change: the colours and the opening (Part 5, Look). */
  editable?: { palette: boolean; introAnimation: boolean }
  /** Font choices besides "As designed" (Part 5, Look). */
  fontChoices?: { id: string; name: string; hint: string }[]
  /** Admin's New badge (build roadmap Part 7). */
  isNew?: boolean
  /** What the design shows, in plain words. */
  shows?: string[] | null
  /** How many photos the design shows (Part 8d). */
  photoSpots?: PhotoSpots
}

export type GuestStatus = 'coming' | 'not_coming' | 'maybe' | 'waiting'

export interface Reply {
  id: string
  guestId: string | null
  name: string
  phone: string | null
  attending: 'yes' | 'no' | 'maybe'
  guestCount: number
  food: string | null
  message: string | null
  updatedAt: string
  functions: { functionId: string; attending: boolean; count: number }[]
}

export interface Guest {
  id: string
  name: string
  phone: string | null
  partySize: number
  notes: string | null
  status: GuestStatus
  reply: Reply | null
  lastRemindedAt: string | null
  /** One group per guest ("Bride's side"), or null. */
  group: string | null
}

export interface GuestsResponse {
  guests: Guest[]
  fromPage: Reply[]
  /** The groups in use, A to Z. */
  groups: string[]
  summary: {
    replies: number
    coming: number
    notComing: number
    maybe: number
    invited: number
    waiting: number
    perFunction: Record<string, { coming: number; notComing: number }>
    food: Record<string, number>
    /** People coming to each function, by food choice. */
    foodPerFunction: Record<string, Record<string, number>>
  }
}

export type { EventContent, MediaRef }

/** A guest's wish (build roadmap Part 8, board WishesInbox). */
export interface Wish {
  id: string
  name: string
  message: string
  status: 'new' | 'shown' | 'hidden'
  createdAt: string
}
export interface WishesResponse {
  wishes: Wish[]
  counts: Record<Wish['status'], number>
}
