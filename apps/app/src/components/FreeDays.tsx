import { FREE_OPEN_DAYS } from '@linksmyevent/content'
import { useState } from 'react'
import type { EventView } from '../lib/types'
import { names } from '../lib/words'
import { PlansLink } from './PlansLink'

const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(
    new Date(iso),
  )

/**
 * Free is open to guests for FREE_OPEN_DAYS (14) days (spec 2026-12-03 section 7, board FreeEnding): on Home, for a live page
 * on the Free plan, how many days are left, what happens after, and what guests will see. The server decides
 * the dates; this card only shows them.
 */
export function FreeDays({ event: e }: { event: EventView }) {
  const [open, setOpen] = useState(false)
  const free = e.free
  if (!free || e.status !== 'live') return null
  const c = e.content
  const until = dayMonth(free.until)
  const soon = free.paused || free.daysLeft <= 5
  const couple = c.people.secondary ? `${c.people.primary} and ${c.people.secondary}` : c.people.primary
  return (
    <section className={`card home-alert free-days${soon ? ' card-warn' : ''}`} data-free-days>
      <h2>
        {free.paused
          ? 'Your page is paused for guests'
          : `Open to guests for ${free.daysLeft} more ${free.daysLeft === 1 ? 'day' : 'days'}`}
      </h2>
      <p className="small">
        {free.paused
          ? `Your ${FREE_OPEN_DAYS} days on the Free plan ended on ${until}. Guests see that it is paused. Nothing is lost: you and your helpers can still open and change it.`
          : `On the Free plan your page is open to every guest for ${FREE_OPEN_DAYS} days from the day it went live, until ${until}. After that guests see that it is paused. Nothing is lost: you and your helpers can still open and change it.`}
      </p>
      <div className="free-days-actions">
        <PlansLink className="btn btn-primary" plan="plus">
          {free.paused ? 'Open it again: choose Plus' : 'Keep it open: choose Plus'}
        </PlansLink>
        <button
          type="button"
          className="btn btn-white"
          aria-expanded={open}
          aria-controls="free-days-guests"
          onClick={() => setOpen((v) => !v)}
        >
          What guests will see
        </button>
      </div>
      {open && (
        <div className="free-days-guests" id="free-days-guests">
          <p className="free-days-names">{names(c)}</p>
          <p className="free-days-title">This invitation is paused</p>
          <p className="small">
            Please ask {couple} for the details. When they open it again, this same link shows the whole
            invitation.
          </p>
        </div>
      )}
      {!free.paused && <p className="small muted">We email you 5 days and 1 day before.</p>}
    </section>
  )
}
