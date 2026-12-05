import type { Occasion } from '@linksmyevent/content'
import { site } from './site'

/**
 * The designs shown on the website. Since the fresh start on 29 Nov 2026 the owner's new designs are added
 * here as each one is built (with its cover in components/covers/<id>.html). In phase 2 this comes from
 * the `templates` table and the admin chooses the order and the featured ones per occasion.
 */
export type Ornament =
  'arch' | 'line' | 'toran' | 'kasavu' | 'leaves' | 'stars' | 'flowers' | 'rings' | 'lights' | 'none'

/** A design's cover drawing in components/covers/<id>.html. */
export type CoverId = string

export interface TemplateCard {
  /** The design's id in the app (/account/make?design=), e.g. "starter" for Simple. */
  id: CoverId
  /** Its page on the website: /templates/<slug>. */
  slug: string
  name: string
  /** For its page and for Google: what it is, in one or two sentences (at most 155 characters). */
  description: string
  /** "What's inside": what the design does, one line each. */
  features: readonly string[]
  /** Its colour choices, as couples see them in the app. */
  colours: readonly { name: string; bg: string; accent: string }[]
  /** Short label under the name on cards, e.g. "Wedding", "Birthday". */
  tag: string
  blurb: string
  occasions: readonly Occasion[]
  /** Premium designs need a paid plan (Plus or Pro); the server enforces it. */
  tier: 'free' | 'premium'
  /** Shows a New badge on its card and leads "Just added" in the header (build roadmap Part 3). */
  isNew: boolean
  /** Has an opening moment before its cover (Céleste's envelope), drawn in components/covers/<id>-opening.html. */
  opening: boolean
  /** What the design draws, for "Shows …" on its card: the first word capitalised, in the page's order. */
  shows: readonly string[]
  /** How many photos the design shows: its photoSpots in template.json (Part 8d). "photos" in `shows` says it. */
  photos: number
  ornament: Ornament
  /** Which cover the real-phone preview draws. */
  cover: CoverId
  /** Card backdrop tint behind the phone. */
  tint: string
  /** Colours used to draw the preview; the real palettes live in each template.json. */
  look: { bg: string; ink: string; accent: string; soft: string; display: 'serif' | 'sans' }
  sample: { names: string; line: string }
}

export const templates: readonly TemplateCard[] = [
  {
    id: 'rose-swan',
    slug: 'rose-swan',
    name: 'Rosé Swan',
    description:
      'A rosé wedding invitation: a velvet envelope opens with a wax seal, two swans glide on a painted lake, and roses and gold leaves carry your day.',
    features: [
      'A velvet envelope with your initials on the wax seal that opens with a tap',
      'Two swans on a painted lake under your names and the date',
      'A live countdown, and a rose that moves down your schedule as guests scroll',
      'Every venue with its map, directions and Add to calendar, with gold leaves drifting by',
      'A dress code for each function, and four framed photos of your moments',
      'Guests tap a wax seal to reply, and answer for each function',
    ],
    colours: [
      { name: 'Rosé and burgundy', bg: '#F3CFC4', accent: '#5A1A24' },
      { name: 'Rosé and chocolate', bg: '#F3CFC4', accent: '#3B1F1B' },
    ],
    tag: 'Wedding',
    blurb: 'A velvet envelope, swans on a painted lake, roses and gold leaves.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 4,
    ornament: 'none',
    cover: 'rose-swan',
    tint: '#F6DCD3',
    look: { bg: '#F3CFC4', ink: '#5A1A24', accent: '#5A1A24', soft: '#F4E6E2', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'celeste',
    slug: 'celeste',
    name: 'Céleste',
    description:
      'A French-romantic wedding invitation: a sealed envelope opens, blue silk curtains part, and lace frames, swans and birds carry your day.',
    features: [
      'A sealed envelope with a wax seal and tassel that opens with a tap',
      'Blue silk curtains that part to show your names in a lace frame with swans',
      'Every function on a painted band, with directions and Add to calendar',
      'Your photo behind sheer curtains, and an album that fades through your photos',
      'The reply card comes out of a mailbox; guests answer for each function',
    ],
    colours: [
      { name: 'Powder blue', bg: '#F6EEE2', accent: '#3F5A80' },
      { name: 'Blush and ivory', bg: '#F8EFEA', accent: '#8A4A5A' },
    ],
    tag: 'Wedding',
    blurb: 'A sealed envelope, blue silk curtains, lace frames and swans.',
    occasions: ['wedding', 'engagement', 'anniversary'],
    tier: 'premium',
    isNew: true,
    opening: true,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 6,
    ornament: 'none',
    cover: 'celeste',
    tint: '#D6E4F2',
    look: { bg: '#F6EEE2', ink: '#24324D', accent: '#3F5A80', soft: '#D6E4F2', display: 'serif' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
  {
    id: 'starter',
    slug: 'simple',
    name: 'Simple',
    tag: 'Every occasion',
    blurb: 'Big names, a live countdown and every function, quick to load on any phone.',
    description:
      'A clean page for any celebration: big names, a live countdown, every function with a map, replies and photos. Free on every plan.',
    features: [
      'Your names and the date, big and clear on the first screen',
      'A live countdown to the day',
      'Every function with its time, venue, map and Add to calendar',
      'Replies for each function, with how many people are coming',
      'An album for your photos',
      'Loads quickly even on a slow phone connection',
    ],
    colours: [
      { name: 'Light', bg: '#FFFFFF', accent: '#0E7A55' },
      { name: 'Night', bg: '#111814', accent: '#7FD9B0' },
    ],
    occasions: ['wedding', 'engagement', 'birthday', 'baby_shower', 'anniversary', 'other'],
    tier: 'free',
    isNew: false,
    opening: false,
    shows: ['countdown', 'functions', 'map', 'replies', 'photos'],
    photos: 6,
    ornament: 'none',
    cover: 'simple',
    tint: '#E5F2EC',
    look: { bg: '#FFFFFF', ink: '#111814', accent: '#0E7A55', soft: '#E5F2EC', display: 'sans' },
    sample: { names: 'Priya & Rahul', line: 'Sunday, 14 February 2027, Kochi' },
  },
]

/** "Shows Countdown, functions, map, replies, 6 photos" for a design's card. */
export const showsLine = (t: TemplateCard) => {
  const words = t.shows.flatMap((w) =>
    w !== 'photos' ? [w] : t.photos === 0 ? [] : [t.photos === 1 ? '1 photo' : `${t.photos} photos`],
  )
  const [first = '', ...rest] = words
  return `Shows ${[first.charAt(0).toUpperCase() + first.slice(1), ...rest].join(', ')}`
}

/** A design's page on the website. */
export const designPath = (t: TemplateCard) => `/templates/${t.slug}`

/** "Use it": make a page on this design (by its real id), starting at the names. */
export const useItUrl = (t: TemplateCard) => `${site.brand.appUrl}/make?design=${t.id}`

/** Up to three other designs, those for the same occasions first. */
export function relatedDesigns(t: TemplateCard): TemplateCard[] {
  const others = templates.filter((x) => x.id !== t.id)
  const shared = (x: TemplateCard) => x.occasions.filter((o) => t.occasions.includes(o)).length
  return [...others].sort((a, b) => shared(b) - shared(a)).slice(0, 3)
}

/** Look up a design by id; unknown ids fail the build instead of drawing an empty phone. */
export function templateById(id: string): TemplateCard {
  const t = templates.find((x) => x.id === id)
  if (!t) throw new Error(`Unknown design id: ${id}`)
  return t
}

export const occasionFilters: readonly { id: Occasion | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'wedding', label: 'Weddings' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'birthday', label: 'Birthdays' },
  { id: 'baby_shower', label: 'Baby showers' },
  { id: 'anniversary', label: 'Anniversaries' },
]
