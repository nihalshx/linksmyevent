import { describe, expect, it } from 'vitest'
import {
  designSummary,
  funnelSteps,
  healthWords,
  navGroups,
  planShares,
  searchTarget,
  storageWords,
  waitedWords,
} from '../src/lib/overview'

// The new look (owner, 15 Dec 2026): the menu is in groups, "Needs you" first, and every screen starts
// with a summary.
describe('the menu in groups', () => {
  const all = new Proxy({}, { get: () => true }) as Record<string, boolean>
  it('puts what is waiting first, then couples, money, website and team', () => {
    const groups = navGroups(all)
    expect(groups.map((g) => g.label)).toEqual([null, 'Needs you', 'Couples', 'Money', 'Website', 'Team'])
    expect(groups[1]!.items.map((i) => i.label)).toEqual([
      'Reports',
      'Support',
      'Notes from couples',
      'Built for you',
    ])
    expect(groups.flatMap((g) => g.items).map((i) => i.to)).toHaveLength(17)
  })
  it('leaves out what a role cannot open, and a group left empty', () => {
    const groups = navGroups({ 'overview.read': true, 'templates.read': true })
    expect(groups.map((g) => g.label)).toEqual([null, 'Website'])
    expect(groups[1]!.items.map((i) => i.label)).toEqual(['Designs'])
  })
})

describe('how long the oldest thing has waited', () => {
  const now = Date.parse('2026-12-15T12:00:00Z')
  it('counts in days, hours, or says it is new', () => {
    expect(waitedWords('2026-12-12T11:00:00Z', now)).toBe('The oldest has waited 3 days.')
    expect(waitedWords('2026-12-14T11:00:00Z', now)).toBe('The oldest has waited 1 day.')
    expect(waitedWords('2026-12-15T07:00:00Z', now)).toBe('The oldest has waited 5 hours.')
    expect(waitedWords('2026-12-15T10:40:00Z', now)).toBe('The oldest has waited 1 hour.')
    expect(waitedWords('2026-12-15T11:40:00Z', now)).toBe('The oldest came in under an hour ago.')
    expect(waitedWords(null, now)).toBe('')
  })
})

describe('plans right now', () => {
  it('gives each plan its share of all accounts, adding up to 100', () => {
    expect(planShares({ free: 25, plus: 12, pro: 7 })).toEqual({ total: 44, free: 57, plus: 27, pro: 16 })
    expect(planShares({ free: 1, plus: 1, pro: 1 })).toEqual({ total: 3, free: 34, plus: 33, pro: 33 })
  })
  it('is all zero with nobody', () => {
    expect(planShares({ free: 0, plus: 0, pro: 0 })).toEqual({ total: 0, free: 0, plus: 0, pro: 0 })
  })
})

describe('from joining to paying', () => {
  it('says how many stopped at each step', () => {
    expect(funnelSteps({ joined: 44, madePage: 39, wentLive: 35, paid: 19 })).toEqual([
      { label: 'Joined', n: 44, pct: 100, note: '' },
      { label: 'Made a page', n: 39, pct: 89, note: '5 stopped here' },
      { label: 'Went live', n: 35, pct: 80, note: '4 stopped here' },
      { label: 'Paid for a plan', n: 19, pct: 43, note: '16 stayed on Free' },
    ])
  })
  it('draws nothing wide when nobody joined', () => {
    expect(funnelSteps({ joined: 0, madePage: 0, wentLive: 0, paid: 0 }).map((s) => s.pct)).toEqual([
      0, 0, 0, 0,
    ])
  })
})

describe('what the album stores', () => {
  it('reads as MB or GB', () => {
    expect(storageWords(0)).toBe('0 MB')
    expect(storageWords(52_428_800)).toBe('50 MB')
    expect(storageWords(19_756_849_561)).toBe('18.4 GB')
  })
})

describe('the search on top of every screen', () => {
  it('sends a receipt number to Payments, a link to Pages and anything else to People', () => {
    expect(searchTarget('LME/2026/0431')).toBe('/payments?q=LME%2F2026%2F0431')
    expect(searchTarget('  anu.r@example.com ')).toBe('/people?q=anu.r%40example.com')
    expect(searchTarget('Anu')).toBe('/people?q=Anu')
    expect(searchTarget('https://anu-rahul.linksmyevent.com/')).toBe('/pages?q=anu-rahul')
    expect(searchTarget('linksmyevent.com/anu-rahul')).toBe('/pages?q=anu-rahul')
    expect(searchTarget('anu-rahul')).toBe('/pages?q=anu-rahul')
    expect(searchTarget('   ')).toBeNull()
  })
})

describe('the health chip', () => {
  const now = Date.parse('2026-12-15T12:00:00Z')
  const backup = { ok: true as const, at: '2026-12-15T00:00:00Z', key: 'k', bytes: 1, tables: 1, rows: 1 }
  const pages = { ok: true, at: '2026-12-15T11:50:00Z', ms: 400 }
  it('is green when the backup and the page check are both fresh and fine', () => {
    expect(healthWords({ backup, pages }, now)).toEqual({ tone: 'ok', words: 'Everything is working' })
  })
  it('names what is wrong', () => {
    expect(healthWords({ backup, pages: { ...pages, ok: false } }, now)).toEqual({
      tone: 'bad',
      words: 'Guest pages are failing',
    })
    expect(healthWords({ backup: { ok: false, at: backup.at, error: 'x' }, pages }, now)).toEqual({
      tone: 'bad',
      words: 'Last night’s backup failed',
    })
    expect(healthWords({ backup: null, pages }, now)).toEqual({ tone: 'warn', words: 'No backup yet' })
    expect(healthWords({ backup, pages: { ...pages, at: '2026-12-15T09:00:00Z' } }, now)).toEqual({
      tone: 'warn',
      words: 'The page check has stopped',
    })
  })
})

describe('the summary on top of Designs', () => {
  const t = (
    name: string,
    status: string,
    tier: string,
    livePages: number,
    pendingVersion: string | null = null,
  ) => ({ name, status, tier, livePages, pendingVersion }) as Parameters<typeof designSummary>[0][number]
  it('counts what couples can pick, the pages using them, the favourite and what waits', () => {
    expect(
      designSummary([
        t('Rosé Swan', 'published', 'premium', 18),
        t('Céleste', 'published', 'premium', 11, '1.4.0'),
        t('Simple', 'published', 'free', 6),
        t('Royal', 'retired', 'premium', 0),
        t('New one', 'in_review', 'free', 0),
      ]),
    ).toEqual({
      live: 3,
      premium: 2,
      free: 1,
      pages: 35,
      top: { name: 'Rosé Swan', pages: 18, pct: 51 },
      waiting: 2,
    })
  })
  it('has no favourite while no page is live', () => {
    expect(designSummary([t('Simple', 'published', 'free', 0)])).toMatchObject({ pages: 0, top: null })
  })
})
