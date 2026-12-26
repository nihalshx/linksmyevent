import { describe, expect, it } from 'vitest'
import {
  autoPopup,
  countdown,
  defaultSiteSettings,
  HOME_STICKERS,
  SECTIONS_WITH_LIVE_WORDS,
  liveOffer,
  mediaIdsIn,
  OfferSchema,
  ReviewSchema,
  CoupleSchema,
  offerPricePaise,
  ratingLine,
  resolveSiteSettings,
  storyParts,
  SECTION_IDS,
  shownCouples,
  couplesSection,
  SiteSettingsSchema,
  type Couple,
  type Offer,
  type Review,
} from '../src'

const review = (stars: 1 | 2 | 3 | 4 | 5, verified = true): Review => ({
  id: `r${stars}${verified}`,
  names: 'A & B',
  stars,
  quote: 'Lovely.',
  pageUrl: null,
  verified,
})
const couple = (id: string, permission: boolean): Couple => ({
  id,
  names: 'A & B',
  city: 'Kochi',
  kind: 'video',
  mediaId: 'med_x',
  pageUrl: null,
  permission,
})
const offer = (over: Partial<Offer> = {}): Offer => ({
  id: 'ofr_1',
  name: 'Wedding season offer',
  barLine: '30% off Plus for a year',
  popupTitle: 'Wedding season offer',
  popupWords: 'Every design, every function.',
  popupMediaId: null,
  plusPct: 30,
  startsAt: '2026-12-01T10:00:00.000Z',
  endsAt: '2026-12-01T12:00:00.000Z',
  endedAt: null,
  show: { bar: true, popup: true, plans: true },
  ...over,
})

describe('website settings (build roadmap Part 2)', () => {
  it('has valid defaults with every section once, in order', () => {
    const d = defaultSiteSettings()
    expect(SiteSettingsSchema.safeParse(d).success).toBe(true)
    expect(d.home.sections.map((s) => s.id)).toEqual([...SECTION_IDS])
  })

  it('reads nothing as the defaults', () => {
    expect(resolveSiteSettings(null)).toEqual(defaultSiteSettings())
    expect(resolveSiteSettings('not json')).toEqual(defaultSiteSettings())
  })

  it('keeps a stored order, drops unknown sections and fills the rest from the defaults', () => {
    const r = resolveSiteSettings({ home: { sections: [{ id: 'faq', shown: false }, { id: 'nope' }] } })
    const ids = r.home.sections.map((s) => s.id)
    expect(ids[0]).toBe('faq')
    expect(r.home.sections[0]!.shown).toBe(false)
    expect(ids).not.toContain('nope')
    expect(ids).toHaveLength(SECTION_IDS.length)
    expect(ids.slice(1)).toEqual(SECTION_IDS.filter((id) => id !== 'faq'))
    const hero = r.home.sections.find((s) => s.id === 'hero')!
    expect(hero.words.headline).toBe(defaultSiteSettings().home.sections[0]!.words.headline)
  })

  it('falls back for a word that is too long and drops stickers where they are not allowed', () => {
    const r = resolveSiteSettings({
      home: {
        sections: [
          {
            id: 'hero',
            shown: true,
            words: { headline: 'x'.repeat(400) },
            photos: [],
            video: null,
            stickers: [],
          },
          { id: 'faq', shown: true, words: {}, photos: [], video: null, stickers: ['med_rose'] },
        ],
      },
    })
    const hero = r.home.sections.find((s) => s.id === 'hero')!
    expect(hero.words.headline).toBe(defaultSiteSettings().home.sections[0]!.words.headline)
    expect(r.home.sections.find((s) => s.id === 'faq')!.stickers).toEqual([])
  })

  // The owner took six sections off the home page for good (15 Dec 2026): what the page includes, the big
  // sentence, the function photos, the live demo, "Not a wedding?" and the promise.
  it('has no place for the seven sections the owner removed, and drops them from saved settings', () => {
    for (const gone of ['includes', 'numbers', 'quote', 'photos', 'demo', 'celebrations', 'promise'])
      expect(SECTION_IDS as readonly string[]).not.toContain(gone)
    expect([...SECTION_IDS]).toEqual([
      'hero',
      'strip',
      'designs',
      'how',
      'team',
      'reviews',
      'couples',
      'pricing',
      'faq',
      'seo',
    ])
    const old = {
      home: {
        sections: [
          { id: 'demo', shown: true, words: { title: 'Old demo' }, photos: [], video: null, stickers: [] },
          { id: 'hero', shown: true, words: {}, photos: [], video: null, stickers: [] },
          { id: 'quote', shown: true, words: { line1: 'Old' }, photos: [], video: null, stickers: [] },
        ],
      },
    }
    const r = resolveSiteSettings(old)
    expect(r.home.sections.map((s) => s.id).sort()).toEqual([...SECTION_IDS].sort())
    expect(SiteSettingsSchema.safeParse(r).success).toBe(true)
  })

  it('puts our own stickers around the phone until admin chooses others, and drops names we do not have', () => {
    const hero = (r: ReturnType<typeof resolveSiteSettings>) => r.home.sections.find((s) => s.id === 'hero')!
    expect(hero(resolveSiteSettings(null)).stickers).toEqual([...HOME_STICKERS])
    expect(SiteSettingsSchema.safeParse(defaultSiteSettings()).success).toBe(true)
    const saved = (stickers: string[]) =>
      hero(
        resolveSiteSettings({
          home: {
            sections: [{ id: 'hero', shown: true, words: {}, photos: ['art_lotus'], video: null, stickers }],
          },
        }),
      )
    expect(saved([]).stickers).toEqual([])
    expect(saved(['art_lotus', 'art_gone', 'art_toString', 'med_a']).stickers).toEqual(['art_lotus', 'med_a'])
    expect(saved([]).photos).toEqual([])
  })

  it('refuses stickers outside the hero when saving', () => {
    const d = defaultSiteSettings()
    d.home.sections.find((s) => s.id === 'faq')!.stickers = ['med_rose']
    expect(SiteSettingsSchema.safeParse(d).success).toBe(false)
  })

  it('works the rating line out from verified reviews only', () => {
    expect(ratingLine([])).toBeNull()
    expect(ratingLine([review(5), review(4), review(1, false)])).toEqual({ average: 4.5, count: 2 })
  })

  it('shows real couples only with permission, and only three or more', () => {
    expect(shownCouples([couple('a', true), couple('b', true)])).toEqual([])
    const three = shownCouples([couple('a', true), couple('b', true), couple('c', true), couple('d', false)])
    expect(three.map((c) => c.id)).toEqual(['a', 'b', 'c'])
  })

  it("lends a design's page the real couples' section, with admin's words, unless admin turned it off", () => {
    const d = defaultSiteSettings()
    const home = d.home.sections.find((s) => s.id === 'couples')!
    home.shown = true
    home.words = { ...home.words, title: 'Hear it from them' }
    expect(couplesSection(d)?.words.title).toBe('Hear it from them')
    home.shown = false
    expect(couplesSection(d)).toBeNull()
  })
})

describe('offers', () => {
  it('is live from its start up to (not including) its end', () => {
    const o = offer()
    expect(liveOffer([o], new Date('2026-12-01T09:59:59.000Z'))).toBeNull()
    expect(liveOffer([o], new Date('2026-12-01T10:00:00.000Z'))).toEqual(o)
    expect(liveOffer([o], new Date('2026-12-01T12:00:00.000Z'))).toBeNull()
  })

  it('stops at once when ended early', () => {
    const o = offer({ endedAt: '2026-12-01T11:00:00.000Z' })
    expect(liveOffer([o], new Date('2026-12-01T11:00:00.000Z'))).toBeNull()
  })

  it('picks the latest start when two are live', () => {
    const a = offer({ id: 'ofr_a' })
    const b = offer({ id: 'ofr_b', startsAt: '2026-12-01T10:30:00.000Z' })
    expect(liveOffer([a, b], new Date('2026-12-01T11:00:00.000Z'))?.id).toBe('ofr_b')
  })

  it('works the offer price out to whole rupees', () => {
    expect(offerPricePaise(299000, 30)).toBe(209300)
    expect(offerPricePaise(699000, 30)).toBe(489300)
  })

  it('refuses a percent outside 1–90 and an end before the start', () => {
    expect(OfferSchema.safeParse(offer({ plusPct: 0 })).success).toBe(false)
    expect(OfferSchema.safeParse(offer({ plusPct: 95 })).success).toBe(false)
    expect(OfferSchema.safeParse(offer({ endsAt: '2026-12-01T09:00:00.000Z' })).success).toBe(false)
    expect(OfferSchema.safeParse(offer()).success).toBe(true)
    // An offer saved while there was a Pro plan still reads; its Pro percentage is dropped.
    const old = OfferSchema.parse({ ...offer(), proPct: 30 })
    expect('proPct' in old).toBe(false)
  })
})

describe('the new website (build roadmap Part 3)', () => {
  it('keeps the couples number empty until admin enters a real one', () => {
    expect(resolveSiteSettings(null).stats).toEqual({ couples: null })
    expect(resolveSiteSettings({ stats: { couples: 2400 } }).stats).toEqual({ couples: 2400 })
    expect(resolveSiteSettings({ stats: { couples: -3 } }).stats).toEqual({ couples: null })
  })

  it('draws every section’s words', () => {
    expect([...SECTIONS_WITH_LIVE_WORDS].sort()).toEqual([...SECTION_IDS].sort())
  })

  it('counts down to the end, and stops at it', () => {
    const end = '2026-12-03T18:30:00.000Z'
    const before = new Date(Date.parse(end) - ((3 * 24 + 14) * 3600 + 22 * 60 + 9) * 1000)
    expect(countdown(end, before)).toEqual({ days: 3, hours: 14, minutes: 22, seconds: 9 })
    expect(countdown(end, new Date(end))).toBeNull()
    expect(countdown(end, new Date(Date.parse(end) + 1000))).toBeNull()
  })
})

describe('media the website uses (build roadmap Part 3)', () => {
  it('lists every picture, video and sticker the settings point at, once each', () => {
    const d = defaultSiteSettings()
    expect(mediaIdsIn(d)).toEqual([])
    d.home.sections.find((s) => s.id === 'team')!.photos = ['med_a', 'med_b']
    d.home.sections.find((s) => s.id === 'team')!.video = 'med_v'
    d.home.sections.find((s) => s.id === 'hero')!.stickers = ['med_s', 'med_a']
    d.couples = [couple('c1', true)]
    expect(mediaIdsIn(d).sort()).toEqual(['med_a', 'med_b', 'med_s', 'med_v', 'med_x'])
  })
})

describe('links on the website (final review)', () => {
  it('accepts only web addresses for review and couple pages, never script or data links', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'JAVASCRIPT:alert(1)']) {
      expect(ReviewSchema.safeParse({ ...review(5), pageUrl: bad }).success).toBe(false)
      expect(CoupleSchema.safeParse({ ...couple('a', true), kind: 'page', pageUrl: bad }).success).toBe(false)
    }
    expect(
      ReviewSchema.safeParse({ ...review(5), pageUrl: 'https://linksmyevent.com/anu-rahul' }).success,
    ).toBe(true)
  })

  it('drops a stored review or couple whose link is not a web address', () => {
    const r = resolveSiteSettings({
      reviews: [{ ...review(5), pageUrl: 'javascript:alert(1)' }, review(4)],
      couples: [{ ...couple('a', true), kind: 'page', pageUrl: 'javascript:alert(1)' }],
    })
    expect(r.reviews.map((x) => x.stars)).toEqual([4])
    expect(r.couples).toEqual([])
  })
})

describe('review details and our story (plan 2026-12-02-website-pages-and-blog, Task 1)', () => {
  const review = {
    id: 'r1',
    names: 'Lakshmi & Vivek',
    stars: 5,
    quote: 'Lovely',
    pageUrl: null,
    verified: true,
  }
  it('reviews may carry an occasion, a city and a month', () => {
    const s = resolveSiteSettings({
      reviews: [
        review,
        { ...review, id: 'r2', occasion: 'wedding', city: 'Kochi', month: '2026-11' },
        { ...review, id: 'r3', month: '2026-13' },
      ],
    })
    expect(s.reviews.map((r) => r.id)).toEqual(['r1', 'r2'])
    expect(s.reviews[1]).toMatchObject({ occasion: 'wedding', city: 'Kochi', month: '2026-11' })
  })
  it('keeps up to 60 reviews', () => {
    const many = Array.from({ length: 61 }, (_, i) => ({ ...review, id: `r${i}` }))
    expect(resolveSiteSettings({ reviews: many }).reviews).toHaveLength(60)
  })
  it('older settings get the story defaults, with only the parts we can write ourselves', () => {
    const s = resolveSiteSettings({})
    expect(storyParts(s).map((p) => p.title)).toEqual(['What we saw', 'What we made'])
    // No "[In your words…]" placeholders ever ship.
    for (const words of [s.story.line, ...s.story.parts.map((p) => p.text)]) expect(words).not.toContain('[')
  })
  it('the owner’s parts show once they have words', () => {
    const s = resolveSiteSettings({
      story: {
        line: 'Made so families can celebrate.',
        parts: [
          { title: 'How it started', text: 'At my cousin’s wedding.' },
          { title: 'Today', text: '' },
        ],
      },
    })
    expect(s.story.line).toBe('Made so families can celebrate.')
    expect(storyParts(s).map((p) => p.title)).toEqual(['How it started'])
  })
})

// The first-visit pop-up (owner, 6 Dec 2026): admin picks which one a new visitor sees. "Free" shows no
// prices at all; "offer" is the offer's own pop-up; "none" shows nothing.
describe('the first-visit pop-up', () => {
  it('starts on the free pop-up, with words that fit', () => {
    const { popup } = defaultSiteSettings()
    expect(popup.show).toBe('free')
    expect(popup.title).toBe('Make your wedding page, free')
    expect(popup.points).toHaveLength(3)
    expect(popup.button).toBe('Make my page, free')
    expect(popup.picture).toBeNull()
    expect(JSON.stringify(popup)).not.toMatch(/₹|\d+ ?%/)
    expect(SiteSettingsSchema.safeParse(defaultSiteSettings()).success).toBe(true)
  })

  it('older saved settings without it get the default', () => {
    const { popup, ...old } = defaultSiteSettings()
    expect(resolveSiteSettings(old).popup).toEqual(popup)
  })

  it('keeps what admin saved, and falls back whole when it is broken', () => {
    const d = defaultSiteSettings()
    const mine = { ...d.popup, show: 'offer' as const, title: 'Start free today', points: ['One', 'Two'] }
    expect(resolveSiteSettings({ ...d, popup: mine }).popup).toEqual(mine)
    expect(resolveSiteSettings({ ...d, popup: { ...mine, show: 'loud' } }).popup).toEqual(d.popup)
    expect(resolveSiteSettings({ ...d, popup: { ...mine, title: '' } }).popup).toEqual(d.popup)
  })

  it('which pop-up opens by itself', () => {
    expect(autoPopup('free', true)).toBe('free')
    expect(autoPopup('free', false)).toBe('free')
    expect(autoPopup('offer', true)).toBe('offer')
    // No offer running (or its pop-up switched off): nothing, never a surprise.
    expect(autoPopup('offer', false)).toBe('none')
    expect(autoPopup('none', true)).toBe('none')
  })
})

// Owner, 6 Dec 2026: admin picks the design that plays in the home page's phone.
describe('the design in the home page phone', () => {
  it('starts as the website’s own choice', () => {
    expect(defaultSiteSettings().heroDesign).toBeNull()
    expect(resolveSiteSettings({}).heroDesign).toBeNull()
  })
  it('keeps a chosen design, and drops anything that is not a design id', () => {
    expect(resolveSiteSettings({ heroDesign: 'rose-swan' }).heroDesign).toBe('rose-swan')
    expect(resolveSiteSettings({ heroDesign: '<script>' }).heroDesign).toBeNull()
    expect(SiteSettingsSchema.safeParse({ ...defaultSiteSettings(), heroDesign: 'rose-swan' }).success).toBe(
      true,
    )
  })
})
