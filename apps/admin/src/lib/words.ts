import { rupees } from '@linksmyevent/content'
import type { EventStatus, ReportReason, Role } from './types'

/** Plain words for staff. Same words the couple sees where both see a thing ("page", "design"). */

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super admin',
  support: 'Support',
  designer: 'Designer',
  lead_reviewer: 'Lead reviewer',
  moderator: 'Moderator',
  finance: 'Finance',
}

export const EVENT_STATUS: Record<EventStatus, { label: string; tone: string }> = {
  live: { label: 'Live', tone: 'live' },
  draft: { label: 'Draft', tone: 'draft' },
  unpublished: { label: 'Unpublished', tone: 'off' },
  taken_down: { label: 'Taken down', tone: 'danger' },
}

export const REPORT_REASONS: Record<ReportReason, string> = {
  scam: 'Money or scam',
  impersonation: 'Pretends to be someone',
  harmful: 'Hateful, violent or adult',
  spam: 'Spam or advertising',
  other: 'Something else',
}

const ACTIONS: Record<string, string> = {
  'staff.two_step_enabled': 'Set up 2-step login',
  'staff.add': 'Added a person to the team',
  'staff.role': 'Changed a team member’s role',
  'staff.remove': 'Removed a person from the team',
  'staff.reset_two_step': 'Reset a team member’s 2-step login',
  'flag.on': 'Turned a switch on',
  'flag.off': 'Turned a switch off',
  'user.view_as': 'Looked at what a person sees',
  'user.suspend': 'Suspended a person',
  'user.restore': 'Restored a person',
  'event.unpublish': 'Unpublished a page',
  'event.take_down': 'Took down a page',
  'event.restore': 'Restored a page',
  'event.transfer': 'Moved a page to another person',
  'template.publish': 'Published a design',
  'template.update_live_pages': 'Moved live pages onto a design’s current version',
  'template.retire': 'Retired a design',
  'template.tier': 'Changed a design to Free or Premium',
  'template.upload': 'Uploaded a design for review',
  'template.details': 'Changed a design’s name or occasions',
  'report.dismiss': 'Dismissed a report',
  'template.new_until': 'Set a design’s New badge',
  'template.look_save': 'Saved changes to a design’s look',
  'template.look_submit': 'Sent a design’s look for review',
  'payment.refund': 'Refunded a payment',
  'payment.undo': 'Undid an upgrade that cost nothing',
  'plan.extend': 'Gave a plan',
  'coupon.create': 'Made a coupon',
  'coupon.update': 'Changed a coupon',
  'coupon.end': 'Ended a coupon',
  'offer.save': 'Saved an offer',
  'offer.end': 'Ended an offer',
  'offer.delete': 'Deleted an offer',
  'site.edit': 'Changed the website (draft)',
  'site.publish': 'Published the website',
  'site.go_back': 'Went back to an older website version',
  'site_media.add': 'Added a photo or video for the website',
  'site_media.delete': 'Deleted a photo or video from the website',
  'article.create': 'Wrote a blog article',
  'article.update': 'Changed a blog article',
  'article.delete': 'Deleted a blog article',
  'article.publish': 'Published a blog article',
  'article.unpublish': 'Took a blog article off the website',
  'domain.check': 'Checked a couple’s own domain',
  'domain.remove': 'Removed a couple’s own domain',
  'feedback.done': 'Marked feedback as done',
  'feedback.reopen': 'Reopened feedback',
  'support.reply': 'Answered a support message',
  'support.status': 'Changed a support message’s status',
  'build.start': 'Started building a “Built for you” page',
  'build.ready': 'Sent a “Built for you” page to the couple',
  'build.done': 'Finished a “Built for you” page',
  'team.invite': 'Invited someone to the design team',
  'team.cancel_invite': 'Cancelled a design team invite',
  'team.join': 'Joined the design team',
  'team.role': 'Changed a design team member’s role',
  'team.remove': 'Removed someone from the design team',
}
export const actionLabel = (action: string) => ACTIONS[action] ?? action

/** What the audit log can show, each by the kind of thing it was done to (every kind the server records). */
export const AUDIT_FILTERS: [string, string][] = [
  ['', 'Everything'],
  ['user', 'People'],
  ['event', 'Pages'],
  ['report', 'Reports'],
  ['support', 'Support'],
  ['feedback', 'Feedback'],
  ['template', 'Designs'],
  ['build', 'Built for you'],
  ['domain', 'Domains'],
  ['payment', 'Refunds'],
  ['workspace', 'Plans given'],
  ['coupon', 'Coupons'],
  ['offer', 'Offers'],
  ['site', 'Website'],
  ['article', 'Blog'],
  ['site_media', 'Photos and videos'],
  ['staff', 'Team'],
  ['staff_invite', 'Team invites'],
  ['flag', 'Switches'],
]

/** Things with no name of their own, said in words instead of their internal code. */
const UNNAMED: Record<string, string> = {
  support: 'A support message',
  feedback: 'A note from a couple',
  report: 'A report',
  build: 'A “Built for you” request',
  site_media: 'A photo or video',
  article: 'A blog article',
  staff_invite: 'A team invite',
}

/** The words of an address, as a name: wedding-invite-wording → Wedding invite wording. */
const slugWords = (slug: string) => {
  const words = slug.replace(/-+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** What an audit entry was done to, in words, with a link where the admin has a screen for it. */
export function auditTarget(e: {
  targetType: string
  targetId: string
  targetLabel: string | null
  details: Record<string, unknown>
}): { text: string; to?: string } {
  if (e.targetType === 'site') return { text: `Website version ${e.targetId}` }
  if (
    (e.targetType === 'site_media' || e.targetType === 'offer') &&
    typeof e.details.name === 'string' &&
    e.details.name
  )
    return { text: e.details.name }
  // A deleted article has no title left: the words of its address stand in.
  if (e.targetType === 'article' && !e.targetLabel && typeof e.details.slug === 'string' && e.details.slug)
    return { text: slugWords(e.details.slug) }
  const text = e.targetLabel ?? UNNAMED[e.targetType] ?? e.targetId
  if (e.targetType === 'user') return { text, to: `/people?open=${e.targetId}` }
  if (e.targetType === 'event') return { text, to: `/pages?open=${e.targetId}` }
  return { text }
}

/** The first word of someone's name, or nothing (never the start of their email). */
export const firstName = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] ?? ''

/** A person's name, or their email when they have none (an email-code sign-in leaves the name empty). */
export const nameOrEmail = (p: { name?: string | null; email?: string | null }) =>
  p.name?.trim() || p.email || ''

const IST = 'Asia/Kolkata'
const rtf = new Intl.RelativeTimeFormat('en-IN', { numeric: 'auto' })

/** "3 hours ago", "yesterday", or a date for anything older than a week. */
export function ago(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return 'Never'
  const s = Math.round((new Date(iso).getTime() - now) / 1000)
  const abs = Math.abs(s)
  if (abs < 45) return 'Just now'
  if (abs < 3600) return rtf.format(Math.round(s / 60), 'minute')
  if (abs < 86_400) return rtf.format(Math.round(s / 3600), 'hour')
  if (abs < 7 * 86_400) return rtf.format(Math.round(s / 86_400), 'day')
  return day(iso)
}

/** Full date and time in India time, for tooltips and the audit log. */
export const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: IST, dateStyle: 'medium', timeStyle: 'short' })

/** The New badge's last day ("2026-12-20") as people read it: 20 Dec 2026. */
export const badgeDay = (date: string) => day(date)

export const day = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString('en-IN', {
    timeZone: IST,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export const initials = (name: string | null, email: string) =>
  (name?.trim() || email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`

/**
 * The small line under a payment's amount: what came off, so the numbers add up. An upgrade names the offer or
 * coupon as well as the unused days of the old plan (it can come to ₹0 when the days cover all of it).
 */
export function paymentNote(p: {
  amountPaise: number
  listPaise: number
  creditPaise: number
}): string | null {
  const off = p.listPaise - p.creditPaise - p.amountPaise
  if (p.creditPaise > 0)
    return `Upgrade: ${rupees(p.listPaise)} less ${off > 0 ? `${rupees(off)} offer or coupon and ` : ''}${rupees(p.creditPaise)} for days left on the old plan`
  return off > 0 ? `Offer or coupon, from ${rupees(p.listPaise)}` : null
}

/**
 * The words around a refund. An upgrade the unused days of the old plan covered in full cost nothing: it is
 * undone instead, and no money moves.
 */
export function refundWords(p: { amountPaise: number }) {
  return p.amountPaise === 0
    ? {
        button: 'Undo',
        title: 'Undo this upgrade?',
        action: 'Undo the upgrade',
        done: 'Upgrade undone',
        example: 'A short note for the team, e.g. “They want to stay on Plus”',
      }
    : {
        button: 'Refund',
        title: `Refund ${rupees(p.amountPaise)}?`,
        action: 'Refund in full',
        done: 'Refunded',
        example: 'A short note for the team, e.g. “The couple asked for their money back”',
      }
}
