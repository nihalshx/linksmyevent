import type { EventContent, EventFunction } from '@linksmyevent/content'

/** "Add to calendar" for one function: an .ics file and a Google Calendar link. */

const DEFAULT_HOURS = 3

function utcStamp(d: Date) {
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
}

function endOf(fn: EventFunction) {
  return fn.endsAt ? new Date(fn.endsAt) : new Date(Date.parse(fn.startsAt) + DEFAULT_HOURS * 3_600_000)
}

function where(fn: EventFunction) {
  return [fn.venueName, fn.address].filter(Boolean).join(', ')
}

export function googleCalendarUrl(content: EventContent, fn: EventFunction, pageUrl: string) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${fn.name}: ${content.title}`,
    dates: `${utcStamp(new Date(fn.startsAt))}/${utcStamp(endOf(fn))}`,
    location: where(fn),
    details: [fn.dressCode && `Dress code: ${fn.dressCode}`, fn.notes, pageUrl].filter(Boolean).join('\n'),
    ctz: content.timeZone,
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

/** RFC 5545 text escaping and 75-octet line folding. */
const esc = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
function fold(line: string) {
  const out: string[] = []
  let rest = line
  while (new TextEncoder().encode(rest).length > 75) {
    let cut = 75
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 75) cut--
    out.push(rest.slice(0, cut))
    rest = ' ' + rest.slice(cut)
  }
  out.push(rest)
  return out.join('\r\n')
}

export function icsFile(content: EventContent, fn: EventFunction, pageUrl: string, now = new Date()) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Linksmyevent//Event page//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${fn.id}@linksmyevent.com`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(new Date(fn.startsAt))}`,
    `DTEND:${utcStamp(endOf(fn))}`,
    `SUMMARY:${esc(`${fn.name}: ${content.title}`)}`,
    `LOCATION:${esc(where(fn))}`,
    `DESCRIPTION:${esc([fn.dressCode && `Dress code: ${fn.dressCode}`, fn.notes, pageUrl].filter(Boolean).join('\n'))}`,
    `URL:${pageUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}
