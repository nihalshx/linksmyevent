/** The event the couple is working on, as on the computer sidebar: "A&V · Anjali & Vishnu · Wedding, 7 May". */
export function EventBadge({ names, occasion, date }: { names: string; occasion: string; date?: string }) {
  const short = names
    .split('&')
    .map((n) => n.trim()[0]?.toUpperCase() ?? '')
    .filter(Boolean)
    .join('&')
  return (
    <div className="event-badge">
      <span className="event-initials" aria-hidden="true">
        {short || '?'}
      </span>
      <span className="grow">
        <strong>{names}</strong>
        <span>{date ? `${occasion}, ${date}` : occasion}</span>
      </span>
    </div>
  )
}
