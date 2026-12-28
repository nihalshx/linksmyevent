import { isDesignSticker, type DesignStickerId } from './design-stickers'
import { z } from 'zod'
import { defaultSiteSettings } from './site-defaults'

/**
 * The website's settings (build roadmap Part 2; golden rule 10): the words, order, pictures, video and stickers
 * of each home page section, the reviews, real couples, questions and search titles. Staff edit them in admin;
 * the site draws them. Layout, CSS and animation stay in code, so nothing here can break a page.
 */

/**
 * Home page sections, in their designed order (canvas boards SaasHome2 and SaasHome2Mobile). The owner took
 * seven off for good on 15 and 16 Dec 2026: includes, numbers, quote, photos, demo, celebrations and promise. Saved settings that still
 * name them resolve without them.
 */
export const SECTION_IDS = [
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
] as const
export type SectionId = (typeof SECTION_IDS)[number]

/** Stickers only around the hero phone (owner, 30 Nov 2026; the promise had them until it was removed). */
export const STICKER_SECTIONS: readonly SectionId[] = ['hero']

/** The words each section has. */
export const SECTION_WORDS: Record<SectionId, readonly string[]> = Object.fromEntries(
  SECTION_IDS.map((id) => [
    id,
    id === 'hero' ? ['label', 'headline', 'sub', 'button', 'line'] : ['title', 'sub'],
  ]),
) as unknown as Record<SectionId, readonly string[]>

/** Sections whose words the website draws: all of them since the new home page (build roadmap Part 3). */
export const SECTIONS_WITH_LIVE_WORDS: readonly SectionId[] = SECTION_IDS

/** Brand colours admin may pick; each keeps white button text at 4.5:1 or better. */
export const BRAND_COLOURS = ['#C2410C', '#B4235A', '#1F6F5C', '#3B4FB8', '#6B3FA0'] as const

const WORD_MAX = 300
const id = z.string().min(1).max(40)
const mediaId = z.string().regex(/^med_[A-Za-z0-9_-]{1,40}$/)
/** A sticker admin uploaded, or one of our own cut from our designs. */
const stickerId = z.union([mediaId, z.custom<DesignStickerId>(isDesignSticker)])
/** A web address (http or https only): these become links on the public website, so never script or data. */
const url = z
  .string()
  .url()
  .max(300)
  .refine((u) => /^https?:\/\//i.test(u), { message: 'Use a web address starting with https://' })

const SectionSchema = z
  .object({
    id: z.enum(SECTION_IDS),
    shown: z.boolean(),
    words: z.record(z.string(), z.string().max(WORD_MAX)),
    photos: z.array(mediaId).max(12),
    video: mediaId.nullable(),
    stickers: z.array(stickerId).max(12),
  })
  .superRefine((s, ctx) => {
    const allowed = SECTION_WORDS[s.id]
    for (const key of Object.keys(s.words)) {
      if (!allowed.includes(key))
        ctx.addIssue({ code: 'custom', path: ['words', key], message: 'Unknown word' })
    }
    if (s.stickers.length && !STICKER_SECTIONS.includes(s.id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['stickers'],
        message: 'Stickers go only in the hero.',
      })
    }
  })
export type HomeSection = z.infer<typeof SectionSchema>

/** Occasions a review can be filed under on the Reviews page (board WebReviews). */
export const REVIEW_OCCASIONS = ['wedding', 'engagement', 'birthday', 'baby_shower', 'anniversary'] as const

export const ReviewSchema = z.object({
  id,
  names: z.string().min(1).max(80),
  stars: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  quote: z.string().min(1).max(400),
  pageUrl: url.nullable(),
  verified: z.boolean(),
  /** Optional details for the Reviews page (build roadmap Part 7): "Wedding · Kochi · Nov 2026". */
  // A label we no longer use (festivals, owner 3 Dec 2026) is dropped; the review itself stays.
  occasion: z.preprocess(
    (v) => ((REVIEW_OCCASIONS as readonly unknown[]).includes(v) ? v : undefined),
    z.enum(REVIEW_OCCASIONS).optional(),
  ),
  city: z.string().trim().min(1).max(60).optional(),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
})
export type Review = z.infer<typeof ReviewSchema>

export const CoupleSchema = z.object({
  id,
  names: z.string().min(1).max(80),
  city: z.string().max(60),
  kind: z.enum(['video', 'page']),
  mediaId: mediaId.nullable(),
  pageUrl: url.nullable(),
  permission: z.boolean(),
})
export type Couple = z.infer<typeof CoupleSchema>

/** The Reviews page shows them all; the home page shows its first few. */
export const REVIEWS_MAX = 60

const StorySchema = z.object({
  line: z.string().max(300),
  parts: z.array(z.object({ title: z.string().min(1).max(60), text: z.string().max(600) })).max(6),
})
export type Story = z.infer<typeof StorySchema>

const Seo = z.object({ title: z.string().min(1).max(70), description: z.string().min(1).max(160) })

/** A design's id, as in `templates/<id>` ("celeste", "starter"). */
const designId = z.string().regex(/^[a-z0-9-]{2,40}$/)
/** How many designs admin may tick for the home page, and how many of them the home page draws. */
export const FEATURED_DESIGNS_MAX = 24
export const HOME_DESIGNS_MAX = 9
/**
 * How many cards the home page draws when admin has chosen none: three full lines on a computer. Their pictures wait until the visitor gets near
 * (apps/site/src/scripts/later-pictures.ts), so they don't weigh on the first look at the page.
 */
export const HOME_DESIGNS_DEFAULT = 9

/**
 * Where the line at the top may lead: a page on this website ("/pricing", "/#how") or an https address.
 * Never script, data, plain http or another site written as "//host". Empty means no link.
 */
export const isSafeSiteLink = (v: string) => {
  if (v === '') return true
  // No spaces, backslashes or control characters anywhere: browsers read some of them as "/".
  // eslint-disable-next-line no-control-regex
  if (/[\s\\\u0000-\u001f]/.test(v)) return false
  if (v.startsWith('/')) return !v.startsWith('//')
  if (!/^https:\/\/[^/]/i.test(v)) return false
  try {
    return new URL(v).protocol === 'https:'
  } catch {
    return false
  }
}

/** The line at the top of the website. The two times are UTC; null means "no start" or "no end". */
export const AnnouncementSchema = z
  .object({
    enabled: z.boolean(),
    text: z.string().max(140),
    link: z.string().max(300).refine(isSafeSiteLink, {
      message: 'Use a page on the website (like /pricing) or an address starting with https://',
    }),
    linkText: z.string().max(40),
    startsAt: z.string().datetime().nullable(),
    endsAt: z.string().datetime().nullable(),
  })
  .refine((a) => !a.startsAt || !a.endsAt || Date.parse(a.endsAt) > Date.parse(a.startsAt), {
    message: 'The end must be after the start.',
    path: ['endsAt'],
  })
export type Announcement = z.infer<typeof AnnouncementSchema>

/**
 * The pop-up a new visitor sees once (owner, 6 Dec 2026). Admin picks one: "free" says the page is free to
 * start and shows no price anywhere; "offer" is the running offer's own pop-up (admin → Offers); "none" shows
 * nothing. The words here are the free pop-up's.
 */
export const POPUP_KINDS = ['free', 'offer', 'none'] as const
export type PopupKind = (typeof POPUP_KINDS)[number]
export const PopupSchema = z.object({
  show: z.enum(POPUP_KINDS),
  title: z.string().min(1).max(60),
  words: z.string().max(200),
  /** Short lines with a tick, up to four. */
  points: z.array(z.string().min(1).max(60)).max(4),
  button: z.string().min(1).max(30),
  /** A picture from the library; null draws a design's cover. */
  picture: mediaId.nullable(),
})
export type Popup = z.infer<typeof PopupSchema>

/** Which pop-up opens by itself: the offer's needs an offer that is running with its pop-up switched on. */
export function autoPopup(show: PopupKind, offerPopupOn: boolean): PopupKind {
  if (show === 'offer') return offerPopupOn ? 'offer' : 'none'
  return show
}

/**
 * How the "Made with Linksmyevent" badge looks at the end of a Free page (owner, 28 Dec 2026). `simple` is a small
 * white pill, `quiet` one soft line, `bold` the large moving pill. Plus pages always carry the quiet line.
 */
export const BADGE_STYLES = ['simple', 'quiet', 'bold'] as const
export type BadgeStyle = (typeof BADGE_STYLES)[number]
export const DEFAULT_BADGE: BadgeStyle = 'simple'
/** A paid page keeps only the quietest line. */
export const PAID_BADGE: BadgeStyle = 'quiet'

export const SiteSettingsSchema = z.object({
  brand: z.object({
    colour: z.enum(BRAND_COLOURS),
    /** The badge on Free pages. */
    badge: z.enum(BADGE_STYLES),
    /** Admin's own logo and small browser-tab icon (media ids); null draws the built-in ones. */
    logo: mediaId.nullable(),
    favicon: mediaId.nullable(),
  }),
  /** Designs on the home page, in order. Empty: every design, in the usual order. */
  featuredDesigns: z
    .array(designId)
    .max(FEATURED_DESIGNS_MAX)
    .refine((list) => new Set(list).size === list.length, { message: 'Each design once' }),
  /** The design that plays in the home page's phone; null is the website's own choice. */
  heroDesign: designId.nullable(),
  announcement: AnnouncementSchema,
  popup: PopupSchema,
  home: z.object({
    sections: z
      .array(SectionSchema)
      .refine(
        (list) => new Set(list.map((s) => s.id)).size === list.length && list.length === SECTION_IDS.length,
        {
          message: 'Every section once',
        },
      ),
  }),
  reviews: z.array(ReviewSchema).max(REVIEWS_MAX),
  couples: z.array(CoupleSchema).max(12),
  faq: z.array(z.object({ q: z.string().min(1).max(200), a: z.string().min(1).max(600) })).max(12),
  seo: z.object({ home: Seo, pricing: Seo, templates: Seo }),
  /** Real numbers admin enters; each stays hidden while null (build roadmap Part 3). */
  stats: z.object({ couples: z.number().int().min(0).nullable() }),
  /** Our story page (board WebStory; build roadmap Part 7): the owner's words. Parts without text stay hidden. */
  story: StorySchema,
})
export type SiteSettings = z.infer<typeof SiteSettingsSchema>

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}

/**
 * Settings as stored (any shape, maybe from an older version) → settings the site can always draw.
 * Never throws: unknown sections are dropped, missing ones added in the designed order, missing or invalid
 * words and fields come from the defaults.
 */
export function resolveSiteSettings(stored: unknown): SiteSettings {
  const d = defaultSiteSettings()
  const s = obj(stored)
  const defaults = new Map(d.home.sections.map((sec) => [sec.id, sec]))
  const seen = new Set<SectionId>()
  const sections: HomeSection[] = []
  const raw = Array.isArray(obj(s.home).sections) ? (obj(s.home).sections as unknown[]) : []
  for (const item of raw) {
    const r = obj(item)
    const sid = r.id as SectionId
    if (!defaults.has(sid) || seen.has(sid)) continue
    seen.add(sid)
    const base = defaults.get(sid)!
    const words: Record<string, string> = { ...base.words }
    for (const [k, v] of Object.entries(obj(r.words))) {
      if (SECTION_WORDS[sid].includes(k) && typeof v === 'string' && v.length <= WORD_MAX) words[k] = v
    }
    const ids = (v: unknown, of: z.ZodType<string> = mediaId) =>
      Array.isArray(v) ? v.filter((x) => of.safeParse(x).success).slice(0, 12) : []
    sections.push({
      id: sid,
      shown: typeof r.shown === 'boolean' ? r.shown : base.shown,
      words,
      photos: 'photos' in r ? ids(r.photos) : base.photos,
      video: mediaId.safeParse(r.video).success ? (r.video as string) : 'video' in r ? null : base.video,
      stickers: STICKER_SECTIONS.includes(sid)
        ? 'stickers' in r
          ? ids(r.stickers, stickerId)
          : base.stickers
        : [],
    })
  }
  for (const sec of d.home.sections) if (!seen.has(sec.id)) sections.push(sec)

  const list = <T>(v: unknown, schema: z.ZodType<T>, fallback: T[]) => {
    if (!Array.isArray(v)) return fallback
    return v.flatMap((x) => {
      const p = schema.safeParse(x)
      return p.success ? [p.data] : []
    })
  }
  const seo = obj(s.seo)
  const pickSeo = (k: 'home' | 'pricing' | 'templates') => {
    const p = Seo.safeParse(seo[k])
    return p.success ? p.data : d.seo[k]
  }
  const colour = obj(s.brand).colour
  const couples = obj(s.stats).couples
  const media = (v: unknown) => (mediaId.safeParse(v).success ? (v as string) : null)
  const featured = Array.isArray(s.featuredDesigns)
    ? [...new Set(s.featuredDesigns.filter((x): x is string => designId.safeParse(x).success))]
    : []
  const line = AnnouncementSchema.safeParse(s.announcement)
  const popup = PopupSchema.safeParse(s.popup)
  return {
    brand: {
      colour: (BRAND_COLOURS as readonly unknown[]).includes(colour)
        ? (colour as SiteSettings['brand']['colour'])
        : d.brand.colour,
      badge: (BADGE_STYLES as readonly unknown[]).includes(obj(s.brand).badge)
        ? (obj(s.brand).badge as BadgeStyle)
        : d.brand.badge,
      logo: media(obj(s.brand).logo),
      favicon: media(obj(s.brand).favicon),
    },
    featuredDesigns: featured.slice(0, FEATURED_DESIGNS_MAX),
    heroDesign: designId.safeParse(s.heroDesign).success ? (s.heroDesign as string) : null,
    // One bad value (a script link, a broken date) and the whole line stays off: it is never half drawn.
    announcement: line.success ? line.data : d.announcement,
    popup: popup.success ? popup.data : d.popup,
    home: { sections },
    reviews: list(s.reviews, ReviewSchema, d.reviews).slice(0, REVIEWS_MAX),
    couples: list(s.couples, CoupleSchema, d.couples).slice(0, 12),
    faq: list(s.faq, z.object({ q: z.string().min(1).max(200), a: z.string().min(1).max(600) }), d.faq).slice(
      0,
      12,
    ),
    seo: { home: pickSeo('home'), pricing: pickSeo('pricing'), templates: pickSeo('templates') },
    stats: { couples: Number.isInteger(couples) && (couples as number) >= 0 ? (couples as number) : null },
    story: StorySchema.safeParse(s.story).success ? StorySchema.parse(s.story) : d.story,
  }
}

/**
 * Is the line at the top showing at this moment? Switched on, with words, and inside its dates
 * (from the start up to, not including, the end; no date means no limit on that side).
 */
export function announcementLive(s: Pick<SiteSettings, 'announcement'>, now: Date): boolean {
  const a = s.announcement
  if (!a.enabled || !a.text.trim()) return false
  const t = now.getTime()
  if (a.startsAt && t < Date.parse(a.startsAt)) return false
  if (a.endsAt && t >= Date.parse(a.endsAt)) return false
  return true
}

/**
 * Admin types the line's start and end in India time (Asia/Kolkata, always UTC+5:30); they are stored in UTC.
 * `toIndiaInput` gives the value for a date-and-time box ("2026-12-10T09:30", or "" for no date);
 * `fromIndiaInput` reads it back (null when the box is empty or unreadable).
 */
const INDIA_OFFSET_MS = 5.5 * 3_600_000
export const toIndiaInput = (iso: string | null): string => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isFinite(t) ? new Date(t + INDIA_OFFSET_MS).toISOString().slice(0, 16) : ''
}
export const fromIndiaInput = (local: string): string | null => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null
  const t = Date.parse(`${local}:00+05:30`)
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

/**
 * The designs the home page draws, from all the designs the website has: admin's chosen ones in admin's order
 * (unknown and retired ids are skipped, never more than HOME_DESIGNS_MAX), or the first HOME_DESIGNS_DEFAULT
 * when none is chosen or none of the chosen ones is left. The designs page shows them all.
 */
export function homeDesigns<T extends { id: string }>(
  s: Pick<SiteSettings, 'featuredDesigns'>,
  all: readonly T[],
): T[] {
  const byId = new Map(all.map((t) => [t.id, t]))
  const chosen = s.featuredDesigns.flatMap((id) => byId.get(id) ?? [])
  return chosen.length ? chosen.slice(0, HOME_DESIGNS_MAX) : all.slice(0, HOME_DESIGNS_DEFAULT)
}

/** The home page's moving row: every design the website has, admin's chosen ones first (owner, 26 Dec 2026). */
export function rowDesigns<T extends { id: string }>(
  s: Pick<SiteSettings, 'featuredDesigns'>,
  all: readonly T[],
): T[] {
  const first = s.featuredDesigns.flatMap((id) => all.find((t) => t.id === id) ?? [])
  return [...first, ...all.filter((t) => !first.includes(t))]
}

/** The story's parts that have words: the owner's own parts stay hidden until they are written. */
export function storyParts(s: Pick<SiteSettings, 'story'>) {
  return s.story.parts.filter((p) => p.text.trim())
}

/** "4.9 from 128 reviews", worked out from verified reviews only; null when there are none (real numbers only). */
export function ratingLine(reviews: Review[]): { average: number; count: number } | null {
  const real = reviews.filter((r) => r.verified)
  if (!real.length) return null
  const average = Math.round((real.reduce((n, r) => n + r.stars, 0) / real.length) * 10) / 10
  return { average, count: real.length }
}

/** Real couples who gave permission; the section stays hidden until at least three can show. */
export function shownCouples(couples: Couple[]): Couple[] {
  const ok = couples.filter((c) => c.permission)
  return ok.length >= 3 ? ok : []
}

/** The home page's real couples' section, lent to each design's page; null when admin turned the section off. */
export function couplesSection(s: Pick<SiteSettings, 'home'>): HomeSection | null {
  const section = s.home.sections.find((x) => x.id === 'couples')
  return section?.shown ? section : null
}

/** What the website knows about a picture, video or sticker admin chose (build roadmap Part 3): its name, used as
 * the caption and the alt text, and its shape. Written beside the settings when they are published or previewed. */
export interface SiteMediaInfo {
  name: string
  kind: 'photo' | 'video' | 'sticker' | 'logo' | 'favicon'
  width: number
  height: number
}
export type SiteMediaMap = Record<string, SiteMediaInfo>

/** Every uploaded media id the settings point at (section photos, videos and stickers, couples' videos), once each.
 * Our own stickers (art_…) are files of the website, not uploads. */
export function mediaIdsIn(s: SiteSettings): string[] {
  const ids = new Set<string>()
  for (const sec of s.home.sections) {
    for (const id of [...sec.photos, ...sec.stickers]) if (!isDesignSticker(id)) ids.add(id)
    if (sec.video) ids.add(sec.video)
  }
  for (const c of s.couples) if (c.mediaId) ids.add(c.mediaId)
  // The logo and the small browser-tab icon.
  for (const id of [s.brand.logo, s.brand.favicon]) if (id) ids.add(id)
  if (s.popup.picture) ids.add(s.popup.picture)
  return [...ids]
}

// ---------------------------------------------------------------- offers

/** One offer drives the top bar, the pop-up and the plans (board AdminOffer). Times are UTC ISO strings. */
export const OfferSchema = z
  .object({
    id: z.string().regex(/^ofr_[A-Za-z0-9_-]{1,40}$/),
    name: z.string().min(1).max(60),
    barLine: z.string().min(1).max(90),
    popupTitle: z.string().min(1).max(60),
    popupWords: z.string().max(200),
    popupMediaId: mediaId.nullable(),
    plusPct: z.number().int().min(1).max(90),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    endedAt: z.string().datetime().nullable(),
    show: z.object({ bar: z.boolean(), popup: z.boolean(), plans: z.boolean() }),
  })
  .refine((o) => Date.parse(o.endsAt) > Date.parse(o.startsAt), {
    message: 'The end must be after the start.',
    path: ['endsAt'],
  })
export type Offer = z.infer<typeof OfferSchema>

/** When an offer stops showing: ended early, or its end time. */
export const offerEnd = (o: Offer) => Date.parse(o.endedAt ?? o.endsAt)

/** The offer showing now: started and not yet ended; of several, the one that started last. */
export function liveOffer(offers: Offer[], now: Date): Offer | null {
  const t = now.getTime()
  const live = offers.filter((o) => Date.parse(o.startsAt) <= t && t < offerEnd(o))
  live.sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
  return live[0] ?? null
}

/** The offer price in paise, rounded to whole rupees: offerPricePaise(299000, 30) → 209300 (₹2,093). */
export const offerPricePaise = (paise: number, pct: number) =>
  Math.round((paise * (100 - pct)) / 100 / 100) * 100

export { countdown } from './countdown'
