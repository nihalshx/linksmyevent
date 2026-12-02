import {
  CONTENT_VERSION,
  SECTION_TYPES,
  type EventContent,
  type Occasion,
  type Section,
  type SectionType,
} from './schema'

/** Which design a new page starts with. The couple changes it in step 5 of setup. */
export const DEFAULT_LOOK: Record<Occasion, { templateId: string; palette: string }> = {
  // The built-in Simple design until the owner's new designs arrive (docs/status.md).
  wedding: { templateId: 'starter', palette: 'light' },
  engagement: { templateId: 'starter', palette: 'light' },
  birthday: { templateId: 'starter', palette: 'light' },
  baby_shower: { templateId: 'starter', palette: 'light' },
  anniversary: { templateId: 'starter', palette: 'light' },
  festive: { templateId: 'starter', palette: 'light' },
  other: { templateId: 'starter', palette: 'light' },
}

/** Sections switched on for a new page, in order. Everything else is listed after, switched off. */
const ENABLED_SECTIONS: Record<Occasion, readonly SectionType[]> = {
  wedding: ['cover', 'countdown', 'story', 'functions', 'rsvp', 'album', 'footer'],
  engagement: ['cover', 'countdown', 'story', 'functions', 'rsvp', 'album', 'footer'],
  birthday: ['cover', 'countdown', 'functions', 'rsvp', 'album', 'footer'],
  baby_shower: ['cover', 'countdown', 'functions', 'rsvp', 'footer'],
  anniversary: ['cover', 'story', 'functions', 'rsvp', 'album', 'footer'],
  festive: ['cover', 'countdown', 'functions', 'rsvp', 'footer'],
  other: ['cover', 'functions', 'rsvp', 'footer'],
}

const FOOD_OCCASIONS: ReadonlySet<Occasion> = new Set(['wedding', 'engagement', 'festive', 'anniversary'])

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
    festive: 'celebration',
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

/** A complete, valid page for a new event (functions are added in setup step 3). */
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
