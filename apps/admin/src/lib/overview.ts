import type { IconName } from '@linksmyevent/ui'
import type { Ops, Permission, TemplateRow } from './types'

/**
 * The admin's new look (owner, 15 Dec 2026; canvas page "Admin: new look"): the menu in groups with what is
 * waiting first, a search and a health chip on every screen, and screens that start with a summary.
 */
export interface NavItem {
  to: string
  label: string
  icon: IconName
  perm: Permission
}

const GROUPS: { label: string | null; items: NavItem[] }[] = [
  { label: null, items: [{ to: '/', label: 'Overview', icon: 'overview', perm: 'overview.read' }] },
  {
    label: 'Needs you',
    items: [
      { to: '/reports', label: 'Reports', icon: 'flag', perm: 'reports.read' },
      { to: '/support', label: 'Support', icon: 'chat', perm: 'support.read' },
      { to: '/feedback', label: 'Notes from couples', icon: 'star', perm: 'feedback.read' },
      { to: '/builds', label: 'Built for you', icon: 'edit', perm: 'builds.manage' },
    ],
  },
  {
    label: 'Couples',
    items: [
      { to: '/people', label: 'People', icon: 'guests', perm: 'users.read' },
      { to: '/pages', label: 'Pages', icon: 'page', perm: 'events.read' },
      { to: '/domains', label: 'Own domains', icon: 'share', perm: 'domains.read' },
    ],
  },
  {
    label: 'Money',
    items: [
      { to: '/payments', label: 'Payments', icon: 'log', perm: 'payments.read' },
      { to: '/offers', label: 'Offers', icon: 'heart', perm: 'site.edit' },
      { to: '/coupons', label: 'Coupons', icon: 'copy', perm: 'coupons.write' },
    ],
  },
  {
    label: 'Website',
    items: [
      { to: '/designs', label: 'Designs', icon: 'designs', perm: 'templates.read' },
      { to: '/website', label: 'Website words', icon: 'desktop', perm: 'site.edit' },
      { to: '/blog', label: 'Blog', icon: 'edit', perm: 'site.edit' },
      { to: '/media', label: 'Photos and videos', icon: 'photos', perm: 'site.edit' },
    ],
  },
  {
    label: 'Team',
    items: [
      { to: '/team', label: 'Team and switches', icon: 'shield', perm: 'staff.manage' },
      { to: '/audit', label: 'Audit log', icon: 'log', perm: 'audit.read' },
    ],
  },
]

/** The menu for one role: only what it can open, and no group left empty. */
export function navGroups(can: Partial<Record<Permission, boolean>> | Record<string, boolean>) {
  const allowed = can as Record<string, boolean | undefined>
  return GROUPS.map((g) => ({ label: g.label, items: g.items.filter((i) => allowed[i.perm]) })).filter(
    (g) => g.items.length > 0,
  )
}

const HOUR = 3_600_000
const DAY = 24 * HOUR
const some = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

/** "The oldest has waited 3 days." under a count of waiting things; nothing when nothing waits. */
export function waitedWords(oldest: string | null, now = Date.now()) {
  if (!oldest) return ''
  const ms = now - Date.parse(oldest)
  if (ms >= DAY) return `The oldest has waited ${some(Math.floor(ms / DAY), 'day')}.`
  if (ms >= HOUR) return `The oldest has waited ${some(Math.floor(ms / HOUR), 'hour')}.`
  return 'The oldest came in under an hour ago.'
}

/** Each plan's share of all accounts in whole percent, adding up to 100 (Free takes the rounding). */
export function planShares(plans: { free: number; plus: number; pro: number }) {
  const total = plans.free + plans.plus + plans.pro
  if (!total) return { total: 0, free: 0, plus: 0, pro: 0 }
  const plus = Math.round((plans.plus / total) * 100)
  const pro = Math.round((plans.pro / total) * 100)
  return { total, free: 100 - plus - pro, plus, pro }
}

export interface Funnel {
  joined: number
  madePage: number
  wentLive: number
  paid: number
}

/** The way from joining to paying, each step as a share of those who joined. */
export function funnelSteps(f: Funnel) {
  const pct = (n: number) => (f.joined ? Math.round((n / f.joined) * 100) : 0)
  const stopped = (n: number) => (n > 0 ? `${n} stopped here` : '')
  return [
    { label: 'Joined', n: f.joined, pct: pct(f.joined), note: '' },
    { label: 'Made a page', n: f.madePage, pct: pct(f.madePage), note: stopped(f.joined - f.madePage) },
    { label: 'Went live', n: f.wentLive, pct: pct(f.wentLive), note: stopped(f.madePage - f.wentLive) },
    {
      label: 'Paid for a plan',
      n: f.paid,
      pct: pct(f.paid),
      note: f.wentLive - f.paid > 0 ? `${f.wentLive - f.paid} stayed on Free` : '',
    },
  ]
}

/** Bytes as people say them: whole MB, or GB with one decimal. */
export function storageWords(bytes: number) {
  const mb = bytes / 1_048_576
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`
}

/**
 * Where the search on top of every screen goes: a receipt number to Payments, a page link (or a link name,
 * which has a hyphen and no space) to Pages, anything else (a name or an email) to People.
 */
export function searchTarget(text: string) {
  const q = text.trim()
  if (!q) return null
  const to = (path: string, value: string) => `${path}?q=${encodeURIComponent(value)}`
  if (/^LME\//i.test(q)) return to('/payments', q)
  const link = q.replace(/^https?:\/\//i, '').replace(/\/+$/, '')
  const sub = /^([a-z0-9-]+)\.(?:staging\.)?linksmyevent\.com$/i.exec(link)
  if (sub && sub[1] !== 'www') return to('/pages', sub[1]!)
  const path = /^(?:www\.|staging\.)?linksmyevent\.com\/([a-z0-9-]+)$/i.exec(link)
  if (path) return to('/pages', path[1]!)
  if (/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(q)) return to('/pages', q)
  return to('/people', q)
}

/** The chip on top of every screen: one line on whether the platform looks after itself. */
export function healthWords(ops: Ops, now = Date.now()): { tone: 'ok' | 'warn' | 'bad'; words: string } {
  const { backup, pages } = ops
  if (pages && !pages.ok) return { tone: 'bad', words: 'Guest pages are failing' }
  if (backup && !backup.ok) return { tone: 'bad', words: 'Last night’s backup failed' }
  if (!backup) return { tone: 'warn', words: 'No backup yet' }
  if (!pages) return { tone: 'warn', words: 'Guest pages not checked yet' }
  if (now - Date.parse(pages.at) > HOUR) return { tone: 'warn', words: 'The page check has stopped' }
  if (now - Date.parse(backup.at) > 36 * HOUR) return { tone: 'warn', words: 'The backup is late' }
  return { tone: 'ok', words: 'Everything is working' }
}

/** The summary on top of Designs: what couples can pick, the pages using them, the favourite, what waits. */
export function designSummary(
  templates: Pick<TemplateRow, 'name' | 'status' | 'tier' | 'livePages' | 'pendingVersion'>[],
) {
  const live = templates.filter((t) => t.status === 'published')
  const pages = templates.reduce((sum, t) => sum + t.livePages, 0)
  const best = [...templates].sort((a, b) => b.livePages - a.livePages)[0]
  return {
    live: live.length,
    premium: live.filter((t) => t.tier === 'premium').length,
    free: live.filter((t) => t.tier === 'free').length,
    pages,
    top:
      best && best.livePages > 0
        ? { name: best.name, pages: best.livePages, pct: Math.round((best.livePages / pages) * 100) }
        : null,
    waiting: templates.filter((t) => t.status === 'in_review' || t.pendingVersion).length,
  }
}
