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
