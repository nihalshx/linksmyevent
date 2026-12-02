import { EventContentSchema, type SectionType } from '@linksmyevent/content'
import showcase from '@linksmyevent/content/samples/wedding-5-functions.json'
import type { TemplateBundle } from './manifest'
import { renderSectionsAlone, type RenderRuntime } from './render'

/**
 * What a design shows (build roadmap Part 7, board AdminDesigns): every section is drawn alone with a full sample
 * wedding (every part filled in), and the ones that draw something count. Worked out when a design is uploaded,
 * so My page, the design cards and admin can say exactly what each design shows. A design only needs the names.
 */
export const SHOWN_SECTIONS = [
  'cover',
  'countdown',
  'story',
  'functions',
  'rsvp',
  'album',
  'livestream',
  'links',
  'faq',
] as const satisfies readonly SectionType[]
export type ShownSection = (typeof SHOWN_SECTIONS)[number]

export interface DesignShows {
  sections: ShownSection[]
  /** The functions section draws a directions link. */
  map: boolean
}

const SHOWCASE = EventContentSchema.parse(showcase)

/** Where a design is drawn for this check: nothing loads, no badge, a fixed day. */
const CHECK_RUNTIME: RenderRuntime = {
  eventId: 'evt_showcase',
  pageUrl: 'https://linksmyevent.com/showcase',
  rsvpUrl: '/_rsvp',
  showBadge: false,
  now: new Date('2026-01-01T06:00:00Z'),
  assetBase: '/_t/showcase',
  runtimeBase: '/_lme',
  icsBase: '/_ics/evt_showcase',
  reportUrl: 'https://linksmyevent.com/report',
  mediaUrl: (ref, w) => `/_m/evt_showcase/${ref.id}/${w}.webp`,
  preview: true,
}

/** True when the HTML draws something: comments and spaces alone don't count. */
const drawsSomething = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').trim().length > 0

export function sectionsShown(bundle: TemplateBundle, runtime: RenderRuntime = CHECK_RUNTIME): DesignShows {
  const drawn = renderSectionsAlone(bundle, SHOWCASE, runtime, SHOWN_SECTIONS)
  const sections = SHOWN_SECTIONS.filter((type) => drawsSomething(drawn[type] ?? ''))
  const map =
    sections.includes('functions') &&
    /google\.com\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(drawn.functions ?? '')
  return { sections, map }
}

const NAMES: Record<Exclude<ShownSection, 'cover'>, string> = {
  countdown: 'Countdown',
  story: 'Our story',
  functions: 'Functions',
  rsvp: 'Replies',
  album: 'Photos',
  livestream: 'Live stream',
  links: 'Links',
  faq: 'Questions',
}

/** In plain words, in the order the page draws them: "Countdown, Functions, Map, Replies…". */
export function designShows(shows: DesignShows): string[] {
  const words: string[] = []
  for (const s of shows.sections) {
    if (s === 'cover') continue
    words.push(NAMES[s])
    if (s === 'functions' && shows.map) words.push('Map')
  }
  return words.length ? words : ['Names and date only']
}

/** A design is New until the end of its `newUntil` day (YYYY-MM-DD, compared with today's date). */
export function isNewDesign(newUntil: string | null | undefined, today: string): boolean {
  return Boolean(newUntil) && newUntil! >= today
}
