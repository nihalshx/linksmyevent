import type { EventContent } from '@linksmyevent/content'
import type { GuestView, ReplyView, RsvpSummary } from '@linksmyevent/db'
import type { SheetOut } from '@linksmyevent/sheets'

const REPLY = { yes: 'Coming', no: 'Not coming', maybe: 'Maybe' } as const

/** "Sat 6 Mar 2027, 10:00 am" in the event's time zone. */
function when(iso: string, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-IN', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  )
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} ${String(parts.dayPeriod).toLowerCase()}`
}

/**
 * The couple's download (task 2.7): every guest with their reply, then the headcount per function and
 * food. Replies from people not on the list come last, marked "Replied on the page".
 */
export function guestWorkbook(
  content: EventContent,
  data: { guests: GuestView[]; fromPage: ReplyView[]; summary: RsvpSummary },
): SheetOut[] {
  const fns = content.functions.filter((f) => f.rsvpEnabled)
  const answers = (reply: ReplyView | null) =>
    fns.map((f) => {
      const a = reply?.functions.find((x) => x.functionId === f.id)
      return a ? (a.attending ? 'Coming' : 'Can’t come') : ''
    })
  const coming = (reply: ReplyView | null) => (reply ? (reply.attending === 'no' ? 0 : reply.guestCount) : '')

  const guests: SheetOut['rows'] = [
    [
      'Name',
      'Phone',
      'Group',
      'People invited',
      'Reply',
      'People coming',
      'Food',
      ...fns.map((f) => f.name),
      'Notes',
      'Message',
    ],
    ...data.guests.map((g) => [
      g.name,
      g.phone ?? '',
      g.group ?? '',
      g.partySize,
      g.reply ? REPLY[g.reply.attending] : 'Waiting',
      coming(g.reply),
      g.reply?.food ?? '',
      ...answers(g.reply),
      g.notes ?? '',
      g.reply?.message ?? '',
    ]),
    ...data.fromPage.map((r) => [
      r.name,
      r.phone ?? '',
      'Replied on the page',
      '',
      REPLY[r.attending],
      coming(r),
      r.food ?? '',
      ...answers(r),
      '',
      r.message ?? '',
    ]),
  ]
  const foods = content.rsvp.foodOptions
  const headcount: SheetOut['rows'] = [
    ['Function', 'Date', 'People coming', ...foods],
    ...fns.map((f) => [
      f.name,
      when(f.startsAt, content.timeZone),
      data.summary.perFunction[f.id]?.coming ?? 0,
      ...foods.map((food) => data.summary.foodPerFunction[f.id]?.[food] ?? 0),
    ]),
  ]
  return [
    { name: 'Guests', rows: guests },
    { name: 'Headcount', rows: headcount },
  ]
}
