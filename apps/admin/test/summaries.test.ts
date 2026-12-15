import { describe, expect, it } from 'vitest'
import {
  articleSummary,
  buildSummary,
  couponSummary,
  mediaSummary,
  offerSummary,
  reportSummary,
  teamSummary,
} from '../src/lib/summaries'

// Every admin screen starts with a summary (the new look, 15 Dec 2026). These count what the screen lists.
const now = new Date('2026-12-15T12:00:00Z')

describe('reports', () => {
  it('splits what guests reported from what our own check found', () => {
    expect(reportSummary([{ source: 'guest' }, { source: 'auto' }, { source: 'guest' }])).toEqual({
      total: 3,
      guests: 2,
      auto: 1,
    })
  })
})

describe('built for you', () => {
  it('counts the requests at each step', () => {
    expect(
      buildSummary([{ status: 'new' }, { status: 'building' }, { status: 'with_couple' }, { status: 'new' }]),
    ).toEqual({ fresh: 2, building: 1, withCouple: 1, done: 0 })
  })
})

describe('coupons', () => {
  const c = (over: object) => ({
    startsAt: '2026-12-01T00:00:00Z',
    endsAt: '2026-12-31T00:00:00Z',
    endedAt: null,
    maxUses: 10,
    used: 2,
    ...over,
  })
  it('counts the codes that work today, the ones used up, and every use', () => {
    expect(
      couponSummary(
        [
          c({}),
          c({ used: 10 }),
          c({ endsAt: '2026-12-10T00:00:00Z', used: 1 }),
          c({ startsAt: '2026-12-20T00:00:00Z', used: 0 }),
          c({ endedAt: '2026-12-05T00:00:00Z', used: 3 }),
          c({ maxUses: null, used: 40 }),
        ],
        now,
      ),
    ).toEqual({ live: 2, usedUp: 1, uses: 56 })
  })
})

describe('offers', () => {
  const o = (name: string, startsAt: string, endsAt: string, endedAt: string | null = null) => ({
    name,
    startsAt,
    endsAt,
    endedAt,
  })
  it('names the one running now and counts the ones to come and the ones over', () => {
    expect(
      offerSummary(
        [
          o('Season', '2026-12-01T00:00:00Z', '2026-12-20T00:00:00Z'),
          o('New year', '2026-12-28T00:00:00Z', '2027-01-05T00:00:00Z'),
          o('Diwali', '2026-11-01T00:00:00Z', '2026-11-10T00:00:00Z'),
          o('Stopped', '2026-12-01T00:00:00Z', '2026-12-30T00:00:00Z', '2026-12-02T00:00:00Z'),
        ],
        now,
      ),
    ).toEqual({ live: 'Season', liveEnds: '2026-12-20T00:00:00Z', coming: 1, over: 2 })
  })
  it('says so when none is running', () => {
    expect(offerSummary([], now)).toEqual({ live: null, liveEnds: null, coming: 0, over: 0 })
  })
})

describe('blog', () => {
  it('counts what is on the website and what is still a draft', () => {
    expect(articleSummary([{ status: 'published' }, { status: 'draft' }, { status: 'draft' }])).toEqual({
      published: 1,
      drafts: 2,
    })
  })
})

describe('photos and videos', () => {
  it('counts each kind', () => {
    expect(
      mediaSummary([{ kind: 'photo' }, { kind: 'sticker' }, { kind: 'photo' }, { kind: 'video' }]),
    ).toEqual({ photo: 2, video: 1, sticker: 1, song: 0 })
  })
})

describe('team and switches', () => {
  it('counts the team, who has no 2-step login yet, and the switches that are on', () => {
    expect(
      teamSummary(
        [{ twoFactorEnabled: true }, { twoFactorEnabled: false }, { twoFactorEnabled: true }],
        [{ enabled: true }, { enabled: false }],
      ),
    ).toEqual({ people: 3, noTwoStep: 1, switchesOn: 1, switches: 2 })
  })
})
