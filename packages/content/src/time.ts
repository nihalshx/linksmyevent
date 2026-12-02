/** Wall-clock date and time in the event's time zone -> ISO string with offset (shared by the app and the API). */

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
