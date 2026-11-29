/**
 * The website's "Try it live" sample pages (spec 2026-11-29-design-pages): a design filled with one of our
 * sample couples. Nothing here is anyone's real data; the photos ship in public/_demo/m/.
 */
import { EventContentSchema, type EventContent } from '@linksmyevent/content'
import anniversary from '@linksmyevent/content/samples/anniversary.json'
import babyShower from '@linksmyevent/content/samples/baby-shower.json'
import birthday from '@linksmyevent/content/samples/birthday.json'
import engagement from '@linksmyevent/content/samples/engagement.json'
import onam from '@linksmyevent/content/samples/onam.json'
import wedding from '@linksmyevent/content/samples/wedding-5-functions.json'

const RAW: Record<string, unknown> = {
  wedding,
  engagement,
  anniversary,
  birthday,
  baby_shower: babyShower,
  festive: onam,
  other: birthday,
}
const parsed = new Map<string, EventContent>()

/** The sample for a design's first occasion that has one (weddings when none fits). */
export function sampleFor(occasions: readonly string[]): EventContent {
  const occasion = occasions.find((o) => o in RAW) ?? 'wedding'
  let content = parsed.get(occasion)
  if (!content) {
    content = EventContentSchema.parse(RAW[occasion])
    parsed.set(occasion, content)
  }
  return structuredClone(content)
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
