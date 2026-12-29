/**
 * The website's "Try it live" sample pages (spec 2026-11-29-design-pages): a design filled with one of our
 * sample couples. Nothing here is anyone's real data; the photos ship in public/_demo/m/.
 */
import { EventContentSchema, type EventContent } from '@linksmyevent/content'
import anniversary from '@linksmyevent/content/samples/anniversary.json'
import babyShower from '@linksmyevent/content/samples/baby-shower.json'
import birthday from '@linksmyevent/content/samples/birthday.json'
import engagement from '@linksmyevent/content/samples/engagement.json'
import longNames from '@linksmyevent/content/samples/long-names.json'
import malayalam from '@linksmyevent/content/samples/malayalam.json'
import noPhotos from '@linksmyevent/content/samples/no-photos.json'
import wedding from '@linksmyevent/content/samples/wedding-5-functions.json'
import kitPhotos from './demo-photos.json'

/** Every sample file by name (admin's review screen can ask for any of them). */
const FILES: Record<string, unknown> = {
  'anniversary.json': anniversary,
  'baby-shower.json': babyShower,
  'birthday.json': birthday,
  'engagement.json': engagement,
  'long-names.json': longNames,
  'malayalam.json': malayalam,
  'no-photos.json': noPhotos,
  'wedding-5-functions.json': wedding,
}

/** The sample used for a design made for this occasion. */
const BY_OCCASION: Record<string, string> = {
  wedding: 'wedding-5-functions.json',
  engagement: 'engagement.json',
  anniversary: 'anniversary.json',
  birthday: 'birthday.json',
  baby_shower: 'baby-shower.json',
  other: 'birthday.json',
}
const parsed = new Map<string, EventContent>()

/** A sample file by name, or null when there is no such sample. */
export function sampleNamed(name: string): EventContent | null {
  if (!(name in FILES)) return null
  let content = parsed.get(name)
  if (!content) {
    content = EventContentSchema.parse(FILES[name])
    parsed.set(name, content)
  }
  return structuredClone(content)
}

/** The sample for a design's first occasion that has one (weddings when none fits). */
export function sampleFor(occasions: readonly string[]): EventContent {
  const occasion = occasions.find((o) => o in BY_OCCASION) ?? 'wedding'
  return sampleNamed(BY_OCCASION[occasion]!)!
}

/**
 * A design whose kit came with its own couple photos shows those on its sample page, in place of the shared sample
 * couple (owner, 29 Dec 2026): `demo-photos.json`, written by scripts/demo-photos.mjs. A sample without photos
 * stays without them, unless `fill` is set: a visitor's sample page then shows the kit's album even where the
 * sample for that occasion has no photos of its own (the engagement sample, for The Ring Box).
 */
export function withKitPhotos(content: EventContent, designId: string, fill = false): EventContent {
  const own = (kitPhotos as Record<string, KitPhotos | undefined>)[designId]
  if (!own) return content
  return {
    ...content,
    cover: { ...content.cover, ...(content.cover.photo && own.cover ? { photo: own.cover } : {}) },
    ...(content.story
      ? { story: { ...content.story, ...(content.story.photo && own.story ? { photo: own.story } : {}) } }
      : {}),
    album: {
      ...content.album,
      ...((fill || content.album.photos.length) && own.album?.length ? { photos: own.album } : {}),
    },
  }
}
type Ref = EventContent['album']['photos'][number]
interface KitPhotos {
  cover?: Ref
  story?: Ref
  album?: Ref[]
}

const DAY = 86_400_000
const DATE = /^(\d{4})-(\d{2})-(\d{2})(T.*)?$/

function addDays(value: string, days: number): string {
  const m = DATE.exec(value)
  if (!m) return value
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + days * DAY)
  return d.toISOString().slice(0, 10) + (m[4] ?? '')
}

function shiftAll(value: unknown, days: number): unknown {
  if (typeof value === 'string') return DATE.test(value) ? addDays(value, days) : value
  if (Array.isArray(value)) return value.map((v) => shiftAll(v, days))
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shiftAll(v, days)]))
  return value
}

/**
 * Move every date in the sample by the same whole number of days, so the main day is about `daysAhead`
 * days from now: the countdown always runs, and times of day, gaps and order stay as written.
 */
export function shiftDates(content: EventContent, now: Date, daysAhead = 60): EventContent {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const main = Date.parse(`${content.mainDate}T00:00:00Z`)
  const days = Math.round((today + daysAhead * DAY - main) / DAY)
  return shiftAll(content, days) as EventContent
}

/**
 * "Try it live" asks a visitor as little as a page can (owner, 28 Dec 2026): their name and whether they are
 * coming to the main day. Every function still shows; only the main one takes replies, with no food, note or
 * extra questions, and the page keeps one question in "Good to know".
 */
export function fewQuestions(content: EventContent): EventContent {
  const main =
    content.functions.find((f) => f.startsAt.slice(0, 10) === content.mainDate) ?? content.functions[0]
  return {
    ...content,
    functions: content.functions.map((f) => ({ ...f, rsvpEnabled: f.id === main?.id })),
    rsvp: { ...content.rsvp, askGuestCount: false, askFood: false, askMessage: false, extraQuestions: [] },
    faq: (content.faq ?? []).slice(0, 1),
  }
}
