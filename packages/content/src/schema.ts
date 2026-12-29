import { z } from 'zod'
import { isGoogleMapsUrl } from './maps'

/**
 * The shared content schema (docs/02-data-model.md).
 *
 * This is the contract. The editor, the API, the renderer and every template read and write
 * exactly this shape. Never add a field in one place only: change it here first, bump
 * CONTENT_VERSION, add a migration in migrate.ts, then update the UI.
 */
export const CONTENT_VERSION = 1 as const

export const OCCASIONS = ['wedding', 'engagement', 'birthday', 'baby_shower', 'anniversary', 'other'] as const
export type Occasion = (typeof OCCASIONS)[number]
/**
 * What a new page can be for: the celebrations that have designs (owner, 26 Dec 2026). Birthdays are open since
 * their first design, Balloon Post (29 Dec 2026). Baby showers and other functions are hidden until they get their
 * own; a page already made for one keeps working (OCCASIONS).
 */
export const OPEN_OCCASIONS = [
  'wedding',
  'engagement',
  'anniversary',
  'birthday',
] as const satisfies readonly Occasion[]
export type OpenOccasion = (typeof OPEN_OCCASIONS)[number]
export const isOpenOccasion = (v: unknown): v is OpenOccasion =>
  (OPEN_OCCASIONS as readonly unknown[]).includes(v)

export const SECTION_TYPES = [
  'cover',
  'countdown',
  'story',
  'functions',
  'rsvp',
  'album',
  'livestream',
  'links',
  'faq',
  'footer',
] as const
export type SectionType = (typeof SECTION_TYPES)[number]

export const LINK_KINDS = ['instagram', 'whatsapp', 'youtube', 'website', 'other'] as const

export const MAX_FUNCTIONS = 12

// ---------- small building blocks ----------

const text = (label: string, max: number) =>
  z
    .string({ error: `Please add ${label}.` })
    .trim()
    .min(1, `Please add ${label}.`)
    .max(max, `${capitalise(label)} is too long (up to ${max} letters).`)

const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${capitalise(label)} is too long (up to ${max} letters).`)
    .optional()

const httpsUrl = (label: string) =>
  z
    .string({ error: `Please add ${label}.` })
    .trim()
    .refine(isHttpsUrl, `${capitalise(label)} must be a full web link starting with https://`)

const prefixedId = (prefix: string) =>
  z.string().regex(new RegExp(`^${prefix}_[A-Za-z0-9_-]{4,32}$`), `Invalid ${prefix} id.`)

const isoDate = z.iso.date({ error: 'Please pick a date.' })
const isoDateTime = z.iso.datetime({ offset: true, error: 'Please pick a date and time.' })

export const TimeZoneSchema = z.string().refine(isValidTimeZone, 'Unknown time zone.')

// ---------- content pieces ----------

export const MediaRefSchema = z.object({
  id: prefixedId('med'),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  alt: optionalText('the photo description', 200),
  /**
   * A photo the couple cut to fit its spot (owner, 26 Dec 2026). `id` is the cut picture, so designs draw it
   * like any other; `full` is the whole photo it came from, kept so it can be cut again or shown in a spot of
   * another shape; `crop` is the part they chose, as fractions of the whole photo.
   */
  full: z
    .object({ id: prefixedId('med'), w: z.number().int().positive(), h: z.number().int().positive() })
    .optional(),
  crop: z
    .object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      w: z.number().positive().max(1),
      h: z.number().positive().max(1),
    })
    .optional(),
})
export type MediaRef = z.infer<typeof MediaRefSchema>

export const MapPlaceSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  label: optionalText('the place name', 200),
})

export const EventFunctionSchema = z
  .object({
    id: prefixedId('fn'),
    name: text('a name for this function', 60),
    startsAt: isoDateTime,
    endsAt: isoDateTime.optional(),
    venueName: text('the venue name', 120),
    address: optionalText('the address', 300),
    mapsUrl: z
      .string()
      .trim()
      .refine(
        isGoogleMapsUrl,
        'Please paste a Google Maps link (open the place in Google Maps and tap Share).',
      )
      .optional(),
    mapPlace: MapPlaceSchema.optional(),
    dressCode: optionalText('the dress code', 120),
    notes: optionalText('the note', 500),
    rsvpEnabled: z.boolean().default(true),
  })
  .superRefine((fn, ctx) => {
    if (fn.endsAt && Date.parse(fn.endsAt) <= Date.parse(fn.startsAt)) {
      ctx.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'The end time must be after the start time.',
      })
    }
  })
export type EventFunction = z.infer<typeof EventFunctionSchema>

export const ExtraQuestionSchema = z
  .object({
    id: z.string().min(1).max(40),
    label: text('the question', 120),
    type: z.enum(['text', 'yesno', 'choice']),
    options: z.array(text('an option', 60)).max(10).optional(),
  })
  .superRefine((q, ctx) => {
    if (q.type === 'choice' && (!q.options || q.options.length < 2)) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'Add at least two choices.' })
    }
  })

export const RsvpSettingsSchema = z.object({
  enabled: z.boolean(),
  deadline: isoDate.optional(),
  askGuestCount: z.boolean(),
  maxGuestsPerReply: z.number().int().min(1).max(20).default(6),
  askFood: z.boolean(),
  foodOptions: z.array(text('a food option', 40)).max(8, 'Up to 8 food options.'),
  askMessage: z.boolean(),
  /** Phase 2. Kept in the schema now so templates and the editor never need a migration for it. */
  extraQuestions: z.array(ExtraQuestionSchema).max(10).default([]),
})

export const AlbumSchema = z.object({
  photos: z.array(MediaRefSchema).max(500),
  allowDownload: z.boolean().default(false),
  watermark: z.boolean().default(false),
})

/** Save-the-date (build roadmap Part 5): the page shows only names, date and these parts until turned off. */
export const SaveTheDateSchema = z.object({
  on: z.boolean(),
  /** Guests scratch a card to see the date. */
  scratch: z.boolean(),
  /** The first four album photos in a strip. */
  photoStrip: z.boolean(),
  countdown: z.boolean(),
})
export type SaveTheDate = z.infer<typeof SaveTheDateSchema>

/** After the day (build roadmap Part 8): the page becomes a thank-you page and replies close. */
export const ThankYouSchema = z.object({ on: z.boolean() })
export type ThankYou = z.infer<typeof ThankYouSchema>

/** A song file id: the couple's own upload (sng_) or one from our library (med_). Never a path. */
export const SongSchema = z.object({
  kind: z.enum(['own', 'library']),
  id: z.string().regex(/^(sng|med)_[A-Za-z0-9_-]{8,40}$/, 'Please choose the song again.'),
  title: z.string().trim().min(1).max(60, 'Please keep the song name under 60 letters.'),
})
export type Song = z.infer<typeof SongSchema>

/** "Play our song": a button guests tap; nothing plays by itself. */
export const MusicSchema = z.object({ on: z.boolean(), song: SongSchema.optional() })
export type Music = z.infer<typeof MusicSchema>

export const LinkSchema = z.object({
  id: z.string().min(1).max(40),
  label: text('a label for the link', 40),
  url: httpsUrl('the link'),
  kind: z.enum(LINK_KINDS),
})

export const FaqItemSchema = z.object({
  q: text('the question', 200),
  a: text('the answer', 1000),
})

export const SectionSchema = z.object({
  type: z.enum(SECTION_TYPES),
  enabled: z.boolean(),
})
export type Section = z.infer<typeof SectionSchema>

export const MARRIED_YEAR_MESSAGE = 'Please check the year you married.'
/** Anniversary pages: the year the couple married ("Which year did you marry?"). */
export const MarriedYearSchema = z
  .number({ error: MARRIED_YEAR_MESSAGE })
  .int(MARRIED_YEAR_MESSAGE)
  .min(1900, MARRIED_YEAR_MESSAGE)
  .max(2100, MARRIED_YEAR_MESSAGE)
export const MARRIED_AFTER_MESSAGE = 'The year you married can’t be after the celebration.'
/** A married year after the year of the main day can't be right. */
export const marriedAfter = (marriedYear: number | undefined, mainDate: string) =>
  marriedYear !== undefined && marriedYear > Number(mainDate.slice(0, 4))

// ---------- the whole page ----------

export const EventContentSchema = z
  .object({
    version: z.literal(CONTENT_VERSION),
    // Festival pages are gone (owner, 3 Dec 2026); one stored before reads as "something else".
    occasion: z.preprocess(
      (v) => (v === 'festive' ? 'other' : v),
      z.enum(OCCASIONS, { error: 'Please choose what you are celebrating.' }),
    ),
    title: text('a title', 120),
    people: z.object({
      primary: text('a name', 80),
      secondary: optionalText('the second name', 80),
      hosts: optionalText('the hosts line', 200),
      /** Anniversary pages: the year the couple married ("Which year did you marry?"). */
      marriedYear: MarriedYearSchema.optional(),
    }),
    mainDate: isoDate,
    timeZone: TimeZoneSchema.default('Asia/Kolkata'),
    city: optionalText('the city', 80),
    cover: z.object({
      photo: MediaRefSchema.optional(),
      tagline: optionalText('the tagline', 160),
    }),
    story: z
      .object({
        heading: optionalText('the heading', 80),
        text: text('your story', 3000),
        photo: MediaRefSchema.optional(),
      })
      .optional(),
    // 0 while a draft is being set up; publishing needs at least 1 (see readiness.ts).
    functions: z.array(EventFunctionSchema).max(MAX_FUNCTIONS, `Up to ${MAX_FUNCTIONS} functions per page.`),
    rsvp: RsvpSettingsSchema,
    album: AlbumSchema,
    livestream: z
      .object({
        url: httpsUrl('the live stream link'),
        label: optionalText('the live stream label', 60),
      })
      .optional(),
    links: z.array(LinkSchema).max(10, 'Up to 10 links.'),
    faq: z.array(FaqItemSchema).max(20, 'Up to 20 questions.').optional(),
    sections: z.array(SectionSchema),
    look: z.object({
      templateId: z.string().regex(/^[a-z0-9-]{2,40}$/, 'Unknown design.'),
      palette: z.string().regex(/^[a-z0-9-]{1,40}$/, 'Unknown colour choice.'),
      introAnimation: z
        .string()
        .regex(/^[a-z0-9-]{1,40}$/)
        .optional(),
      /** One of the design's font choices; missing or unknown means "As designed". */
      fonts: z
        .string()
        .regex(/^[a-z0-9-]{1,40}$/)
        .optional(),
    }),
    settings: z.object({
      showCountdown: z.boolean().default(true),
      /** Shows the "Bigger text" button on the page. */
      easyMode: z.boolean().default(false),
      /** "Let Google show my page" (off when missing). The page password lives outside content. */
      indexable: z.boolean().optional(),
      /** Guests can leave a wish (on when missing): read it with wishesOn(). */
      wishes: z.boolean().optional(),
      /**
       * The Linksmyevent badge at the end of the page (on when missing): a Plus couple may turn it off (owner,
       * 28 Dec 2026). Read it with badgeOn(); on Free the page server shows the badge whatever this says.
       */
      badge: z.boolean().optional(),
      /**
       * The couple's design switches (owner, 26 Dec 2026), for designs whose manifest offers them: a live Google
       * map of each venue (off when missing: the design as drawn), and the design's dress-colour dots (on when
       * missing). Read them with liveMapOn() and dressColoursOn().
       */
      liveMap: z.boolean().optional(),
      dressColours: z.boolean().optional(),
    }),
    /** Missing on pages made before Part 5: read it with saveTheDateOf(). */
    saveTheDate: SaveTheDateSchema.optional(),
    /** Missing on pages made before Part 8: read them with thankYouOf() and musicOf(). */
    thankYou: ThankYouSchema.optional(),
    music: MusicSchema.optional(),
  })
  .superRefine((content, ctx) => {
    if (marriedAfter(content.people.marriedYear, content.mainDate)) {
      ctx.addIssue({ code: 'custom', path: ['people', 'marriedYear'], message: MARRIED_AFTER_MESSAGE })
    }
    // Every section type appears exactly once. This is what makes switching templates lossless.
    const seen = new Set<string>()
    content.sections.forEach((s, i) => {
      if (seen.has(s.type)) {
        ctx.addIssue({
          code: 'custom',
          path: ['sections', i],
          message: `The ${s.type} section is listed twice.`,
        })
      }
      seen.add(s.type)
    })
    for (const type of SECTION_TYPES) {
      if (!seen.has(type)) {
        ctx.addIssue({ code: 'custom', path: ['sections'], message: `The ${type} section is missing.` })
      }
    }
    // Function ids are unique (RSVP answers point at them).
    const ids = new Set<string>()
    content.functions.forEach((fn, i) => {
      if (ids.has(fn.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['functions', i, 'id'],
          message: 'Two functions have the same id.',
        })
      }
      ids.add(fn.id)
    })
    const ask = content.rsvp
    if (ask.askFood && ask.foodOptions.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['rsvp', 'foodOptions'],
        message: 'Add at least one food option.',
      })
    }
  })

/** What every template, the editor and the API work with (after defaults are applied). */
export type EventContent = z.infer<typeof EventContentSchema>
/** What may be sent in (defaults can be left out). */
export type EventContentInput = z.input<typeof EventContentSchema>

// ---------- helpers ----------

function capitalise(s: string) {
  const t = s.replace(/^(a|an|the|your) /, '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname.includes('.')
  } catch {
    return false
  }
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/**
 * Content read without being parsed again (a stored draft, a published snapshot) may still say `festive`, an
 * occasion we no longer have (owner, 3 Dec 2026). It is read as "something else", as the schema does.
 */
export function withCurrentOccasion<C extends { occasion: string }>(content: C): C {
  return (content.occasion as string) === 'festive' ? { ...content, occasion: 'other' } : content
}
