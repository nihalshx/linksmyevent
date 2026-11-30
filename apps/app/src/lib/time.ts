/** Wall-clock date and time in the event's time zone  <->  ISO string with offset. */

function offsetMinutes(utcMs: number, timeZone: string) {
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
      .formatToParts(new Date(utcMs))
      .map((p) => [p.type, p.value]),
  )
  const asUtc = Date.UTC(
    +parts.year!,
    +parts.month! - 1,
    +parts.day!,
    +parts.hour!,
    +parts.minute!,
    +parts.second!,
  )
  return Math.round((asUtc - utcMs) / 60000)
}

/** "2027-02-14" + "10:30" in Asia/Kolkata -> "2027-02-14T10:30:00+05:30" */
export function toIso(date: string, time: string, timeZone: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const naive = Date.UTC(y!, m! - 1, d!, hh!, mm!)
  const utc = naive - offsetMinutes(naive, timeZone) * 60000
  const off = offsetMinutes(utc, timeZone)
  const sign = off >= 0 ? '+' : '-'
  const abs = Math.abs(off)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date}T${pad(hh!)}:${pad(mm!)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

/** "2027-02-14T10:30:00+05:30" -> { date: "2027-02-14", time: "10:30" } in the event's zone. */
export function fromIso(iso: string, timeZone: string): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

export function formatWhen(iso: string, timeZone: string) {
  const d = new Date(iso)
  const day = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone,
  }).format(d)
  const time = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  })
    .format(d)
    .replace(/\s?(am|pm)$/i, (m) => ' ' + m.trim().toLowerCase())
  return `${day}, ${time}`
}

export function formatDay(date: string) {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))
}

/** Days from today until the event's main day (0 = today). */
export function daysUntil(date: string, now = new Date()) {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
}

export function daysLabel(days: number) {
  if (days > 1) return `${days} days to go`
  if (days === 1) return 'Tomorrow!'
  if (days === 0) return 'Today is the day'
  return 'Hope it was wonderful'
}

/** "10 Mar": a page's main day (a date without a time). */
export const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  )
