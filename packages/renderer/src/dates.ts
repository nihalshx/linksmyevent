/** Date helpers for event pages. All formatting uses the event's own time zone. */

const isDateOnly = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s)

function toDate(value: string): Date {
  // A date without a time is a calendar day, not an instant: pin it to noon UTC so no zone shifts it.
  return new Date(isDateOnly(value) ? `${value}T12:00:00Z` : value)
}

export function formatDate(
  value: string,
  timeZone: string,
  style: 'long' | 'short' | 'day' = 'long',
  locale = 'en-IN',
) {
  const d = toDate(value)
  if (Number.isNaN(d.getTime())) return ''
  const tz = isDateOnly(value) ? 'UTC' : timeZone
  const options: Intl.DateTimeFormatOptions =
    style === 'long'
      ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : style === 'short'
        ? { weekday: 'short', day: 'numeric', month: 'short' }
        : { day: 'numeric', month: 'long', year: 'numeric' }
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: tz }).format(d)
}

export function formatTime(value: string, timeZone: string, locale = 'en-IN') {
  const d = toDate(value)
  if (Number.isNaN(d.getTime()) || isDateOnly(value)) return ''
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone })
    .format(d)
    .replace(/\s?(AM|PM)$/i, (m) => ' ' + m.trim().toLowerCase())
}

/** Whole days from `now` until the event day (in the event's zone). 0 = today, negative = past. */
export function daysUntil(value: string, timeZone: string, now: Date) {
  const dayKey = (d: Date, tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d)
  const target = isDateOnly(value) ? value : dayKey(toDate(value), timeZone)
  const today = dayKey(now, timeZone)
  return Math.round((Date.parse(`${target}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
}

export function countdownLabel(days: number) {
  if (days > 1) return `In ${days} days`
  if (days === 1) return 'Tomorrow'
  if (days === 0) return 'Today'
  return 'Done'
}

/** The local calendar day (YYYY-MM-DD) of an instant in a time zone. */
const localDay = (value: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(toDate(value))

/** The UTC instant of midnight at the start of `day` in `timeZone`. */
function startOfDay(day: string, timeZone: string): Date {
  const guess = Date.parse(`${day}T00:00:00Z`)
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(guess))
      .map((p) => [p.type, p.value]),
  )
  const asLocal = Date.parse(
    `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`,
  )
  return new Date(guess - (asLocal - guess))
}

/**
 * What the live countdown counts to: the earliest function on the main day, else the earliest
 * function, else the start of the main day in the event's time zone.
 */
export function countdownTarget(content: {
  mainDate: string
  timeZone: string
  functions: readonly { startsAt: string }[]
}): string {
  const times = content.functions
    .map((f) => f.startsAt)
    .filter((t) => !Number.isNaN(Date.parse(t)))
    .sort((a, b) => Date.parse(a) - Date.parse(b))
  const onMain = times.find((t) => localDay(t, content.timeZone) === content.mainDate)
  const pick = onMain ?? times[0]
  return pick ? new Date(pick).toISOString() : startOfDay(content.mainDate, content.timeZone).toISOString()
}

/** How many different days the functions fall on, in the event's time zone. */
export function dayCount(functions: readonly { startsAt: string }[], timeZone: string): number {
  return new Set(functions.map((f) => localDay(f.startsAt, timeZone))).size
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

/** 1 → "one" … 10 → "ten"; bigger numbers stay as digits. */
export function numberWords(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 10 ? WORDS[n]! : String(n)
}

/** Forever: whole years from the wedding year to the celebration; 0 when unknown or not before it. */
export function yearsTogether(content: {
  mainDate: string
  people: { marriedYear?: number | undefined }
}): number {
  const married = content.people.marriedYear
  if (married === undefined) return 0
  return Math.max(0, Number(content.mainDate.slice(0, 4)) - married)
}

/** 1 → "1st", 2 → "2nd", 11 → "11th", 22 → "22nd". */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13
  const suffix = teen ? 'th' : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th')
  return `${n}${suffix}`
}

/** The line on shared photos ("Add your names on each photo"): "Anu & Rahul · 14 Feb 2027". */
export function watermarkLine(content: {
  people: { primary: string; secondary?: string | undefined }
  mainDate: string
}): string {
  const who = [content.people.primary, content.people.secondary].filter(Boolean).join(' & ')
  const day = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(toDate(content.mainDate))
  return who ? `${who} · ${day}` : day
}

/** Days, hours and minutes left until `target` (ISO), for a countdown's first paint; never below zero. */
export function clockStart(target: string, now: Date): { days: number; hours: number; mins: number } {
  const left = Math.max(0, Math.floor((Date.parse(target) - now.getTime()) / 1000))
  return {
    days: Math.floor(left / 86_400),
    hours: Math.floor((left % 86_400) / 3600),
    mins: Math.floor((left % 3600) / 60),
  }
}
