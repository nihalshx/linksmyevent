import {
  CONTENT_VERSION,
  SECTION_TYPES,
  type EventContent,
  type Occasion,
  type Section,
  type SectionType,
} from './schema'

/**
 * The free design: what a new page starts with, and what a preview falls back to when a page's own design is no
 * longer published (owner, 26 Dec 2026: Midnight Lace, when Simple was removed).
 */
export const FREE_DESIGN = 'midnight-lace'
const START = { templateId: FREE_DESIGN, palette: 'midnight-silver' }

/** Which design a new page starts with. The couple picks another on the design step or in My page. */
export const DEFAULT_LOOK: Record<Occasion, { templateId: string; palette: string }> = {
  wedding: START,
  engagement: START,
  // Birthdays start on their own design (their first, 29 Dec 2026), never on a wedding design.
  birthday: { templateId: 'balloon-post', palette: 'balloon-post' },
  baby_shower: START,
  anniversary: START,
  other: START,
}

/** Sections switched on for a new page, in order. Everything else is listed after, switched off. */
const ENABLED_SECTIONS: Record<Occasion, readonly SectionType[]> = {
  wedding: ['cover', 'countdown', 'story', 'functions', 'rsvp', 'album', 'footer'],
  engagement: ['cover', 'countdown', 'story', 'functions', 'rsvp', 'album', 'footer'],
  birthday: ['cover', 'countdown', 'functions', 'rsvp', 'album', 'footer'],
  baby_shower: ['cover', 'countdown', 'functions', 'rsvp', 'footer'],
  anniversary: ['cover', 'story', 'functions', 'rsvp', 'album', 'footer'],
  other: ['cover', 'functions', 'rsvp', 'footer'],
}

const FOOD_OCCASIONS: ReadonlySet<Occasion> = new Set(['wedding', 'engagement', 'anniversary'])

export const DEFAULT_FOOD_OPTIONS = ['Vegetarian', 'Non-vegetarian', 'Jain'] as const

/** All ten section types: the enabled ones in order, then the rest switched off. */
export function defaultSections(occasion: Occasion): Section[] {
  const on = ENABLED_SECTIONS[occasion]
  // footer always goes last
  const order: SectionType[] = [
    ...on.filter((t) => t !== 'footer'),
    ...SECTION_TYPES.filter((t) => !on.includes(t) && t !== 'footer'),
    'footer',
  ]
  return order.map((type) => ({ type, enabled: on.includes(type) }))
}

export function defaultTitle(occasion: Occasion, primary: string, secondary?: string): string {
  const who = secondary ? `${primary} & ${secondary}` : primary
  const what: Record<Occasion, string> = {
    wedding: 'wedding',
    engagement: 'engagement',
    birthday: 'birthday',
    baby_shower: 'baby shower',
    anniversary: 'anniversary',
    other: 'celebration',
  }
  return `${who}’s ${what[occasion]}`
}

export interface NewPageInput {
  primary: string
  secondary?: string | undefined
  hosts?: string | undefined
  /** Anniversary pages: the year the couple married. */
  marriedYear?: number | undefined
  /** YYYY-MM-DD */
  mainDate: string
  city?: string | undefined
  timeZone?: string | undefined
}

/** A complete, valid page for a new event, with no functions yet (draftToContent adds them). */
export function defaultContent(occasion: Occasion, input: NewPageInput): EventContent {
  const askFood = FOOD_OCCASIONS.has(occasion)
  return {
    version: CONTENT_VERSION,
    occasion,
    title: defaultTitle(occasion, input.primary.trim(), input.secondary?.trim() || undefined),
    people: {
      primary: input.primary.trim(),
      ...(input.secondary?.trim() ? { secondary: input.secondary.trim() } : {}),
      ...(input.hosts?.trim() ? { hosts: input.hosts.trim() } : {}),
      ...(input.marriedYear !== undefined ? { marriedYear: input.marriedYear } : {}),
    },
    mainDate: input.mainDate,
    timeZone: input.timeZone ?? 'Asia/Kolkata',
    ...(input.city?.trim() ? { city: input.city.trim() } : {}),
    cover: {},
    functions: [],
    rsvp: {
      enabled: true,
      askGuestCount: true,
      maxGuestsPerReply: 6,
      askFood,
      foodOptions: askFood ? [...DEFAULT_FOOD_OPTIONS] : [],
      askMessage: true,
      extraQuestions: [],
    },
    album: { photos: [], allowDownload: false, watermark: false },
    links: [],
    sections: defaultSections(occasion),
    look: { ...DEFAULT_LOOK[occasion], introAnimation: 'none' },
    settings: { showCountdown: true, easyMode: false, indexable: false },
  }
}
