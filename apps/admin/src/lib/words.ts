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
  'template.retire': 'Retired a design',
  'template.tier': 'Changed a design to Free or Premium',
  'template.upload': 'Uploaded a design for review',
  'template.details': 'Changed a design’s name or occasions',
  'report.dismiss': 'Dismissed a report',
}
export const actionLabel = (action: string) => ACTIONS[action] ?? action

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
