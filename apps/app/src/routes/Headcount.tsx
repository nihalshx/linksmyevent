import { ErrorState, Icon, Loading } from '@linksmyevent/ui'
import { Link } from 'react-router'
import { useCurrentEventId, useEvent, useGuests } from '../lib/queries'
import { formatWhen } from '../lib/time'
import { comingLine, foodSplit, headcountText, names, whatsappUrl } from '../lib/words'

/**
 * "Headcount for the caterer" (task 2.7): per function, people coming and the food split. No names or
 * phone numbers. Sent as a WhatsApp message, or saved as PDF from the phone's print menu.
 */
export default function Headcount() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const data = useGuests(id)
  if (!id || event.isLoading || data.isLoading) return <Loading />
  if (!event.data || !data.data)
    return <ErrorState error={event.error ?? data.error} retry={() => data.refetch()} />
  const c = event.data.content
  const { summary } = data.data
  const now = new Date()
  const fns = c.functions.filter((f) => f.rsvpEnabled)

  return (
    <div className="screen stack headcount">
      <header className="stack-sm">
        <Link className="link-btn back-link no-print" to="/guests">
          <Icon name="back" size={18} /> Guests
        </Link>
        <h1>Headcount for the caterer</h1>
        <p className="muted">
          {names(c)} · updated {formatWhen(now.toISOString(), c.timeZone)}. No names or phone numbers, so it’s
          safe to share.
        </p>
      </header>

      {fns.length === 0 ? (
        <p className="card small">Add functions to your page to see who is coming to each.</p>
      ) : (
        <ul className="headcount-list">
          {fns.map((f) => {
            const line = comingLine(c, summary, f.id)
            const coming = summary.perFunction[f.id]?.coming ?? 0
            const food = foodSplit(c, summary.foodPerFunction[f.id])
            return (
              <li key={f.id} className="card headcount-fn">
                <h2>{f.name}</h2>
                <p className="small muted">
                  {formatWhen(f.startsAt, c.timeZone)}
                  {f.venueName ? ` · ${f.venueName}` : ''}
                </p>
                <p className="headcount-num">{coming ? `${coming} coming` : line}</p>
                {food.length > 0 && (
                  <ul className="row-wrap headcount-food">
                    {food.map(([name, n]) => (
                      <li key={name} className="pill pill-coming">
                        {name} {n}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="headcount-total">
        In all, <strong>{summary.coming}</strong> {summary.coming === 1 ? 'person has' : 'people have'} said
        they’re coming.
      </p>

      <div className="headcount-actions stack">
        <a
          className="btn btn-whatsapp btn-lg btn-block"
          href={whatsappUrl(headcountText(c, summary, now))}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="chat" /> Send on WhatsApp
        </a>
        <button type="button" className="btn btn-secondary btn-lg btn-block" onClick={() => window.print()}>
          <Icon name="download" /> Save as PDF
        </button>
        <p className="small muted">Save as PDF opens your phone’s print menu: choose “Save as PDF”.</p>
      </div>
    </div>
  )
}
