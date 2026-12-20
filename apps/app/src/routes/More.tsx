import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { errorMessage, Icon, type IconName, useToast } from '@linksmyevent/ui'
import { FeedbackSheet } from '../components/Feedback'
import { PagesSheet, useManyPages } from '../components/PageSwitcher'
import { api } from '../lib/api'
import { useSignOut } from '../lib/auth'
import { useBilling } from '../lib/billing'
import { useCurrentEventId, useEvent, useMe } from '../lib/queries'
import { canEdit, isOwner } from '../lib/role'
import { SITE_URL } from '../lib/site'

function Row({
  icon,
  tint,
  label,
  hint,
  to,
  href,
  onClick,
}: {
  icon: IconName
  /** Soft colour behind the icon (board AppMore). */
  tint: string
  label: string
  hint?: string
  to?: string
  href?: string
  onClick?: () => void
}) {
  const body = (
    <>
      <span className="more-icon" style={{ background: tint }} aria-hidden="true">
        <Icon name={icon} size={20} />
      </span>
      <span className="grow">
        <strong>{label}</strong>
        {hint && <span className="xs muted">{hint}</span>}
      </span>
      <Icon name="right" size={18} />
    </>
  )
  if (to)
    return (
      <Link className="list-row" to={to}>
        {body}
      </Link>
    )
  if (href)
    return (
      <a className="list-row" href={href} target="_blank" rel="noreferrer">
        {body}
      </a>
    )
  return (
    <button type="button" className="list-row" onClick={onClick}>
      {body}
    </button>
  )
}

const PLAN_NAME = { free: 'Free', plus: 'Plus', pro: 'Pro' } as const

export default function More() {
  const { many, current } = useManyPages()
  const [pagesOpen, setPagesOpen] = useState(false)
  const me = useMe()
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const role = event.data?.role
  // Hidden until payments are open (the `payments_on` switch): with it off, More is exactly as before.
  const billing = useBilling()
  const paymentsOn = billing.data?.on === true

  async function unpublish() {
    if (
      !confirm(
        'Take your page offline? Guests will see “This link doesn’t go anywhere” until you make it live again. Nothing is deleted.',
      )
    )
      return
    try {
      await api(`/v1/events/${id}/unpublish`, { method: 'POST', json: {} })
      await qc.invalidateQueries()
      toast('Your page is offline. Make it live again any time.')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const signOut = useSignOut()

  const user = me.data?.user
  const who = user?.name && !user.name.includes('@') ? user.name : (user?.email ?? '')

  return (
    <div className="screen stack more">
      <header className="head">
        <h1>More</h1>
      </header>
      {user && (
        <section className="card account-card" aria-label="Your account">
          <div className="account-who">
            <span className="home-avatar" aria-hidden="true">
              {(who.trim()[0] ?? '?').toUpperCase()}
            </span>
            <span className="grow">
              <strong>{who}</strong>
              {who !== user.email && <span className="small muted">{user.email}</span>}
            </span>
            {billing.data?.on && (
              <span
                className={`pill ${billing.data.plan === 'free' ? 'pill-off' : 'pill-draft'}`}
                data-plan-chip
              >
                {PLAN_NAME[billing.data.plan]}
              </span>
            )}
          </div>
          {paymentsOn && (
            <Link className="btn btn-secondary btn-block" to="/more/plan">
              Plan and billing
            </Link>
          )}
        </section>
      )}

      <h2 className="more-h">From your guests</h2>
      <section className="card more-group">
        <ul className="list">
          <li>
            <Row icon="heart" tint="#FCE6CC" label="Wishes" hint="You choose which to show" to="/wishes" />
          </li>
          <li>
            <Row
              icon="overview"
              tint="#D7ECF0"
              label="Page stats"
              hint="Visits, people and replies"
              to="/page/stats"
            />
          </li>
          {isOwner(role) && (
            <li>
              <Row
                icon="mail"
                tint="#DDF0E3"
                label="Emails about replies"
                hint="Every reply, once a day, or none"
                to="/more/emails"
              />
            </li>
          )}
        </ul>
      </section>

      {isOwner(role) && (
        <>
          <h2 className="more-h">Family who help</h2>
          <section className="card more-group">
            <ul className="list">
              <li>
                <Row
                  icon="guests"
                  tint="#EAE2FA"
                  label="Helpers"
                  hint="Family, with their own sign-in"
                  to="/more/helpers"
                />
              </li>
            </ul>
          </section>
        </>
      )}

      <h2 className="more-h">More pages</h2>
      <section className="card more-group">
        <ul className="list">
          {many && (
            <li>
              <Row
                icon="swap"
                tint="#EAE2FA"
                label="Your pages"
                hint={current ? `Now on ${current.title}` : undefined}
                onClick={() => setPagesOpen(true)}
              />
            </li>
          )}
          <li>
            <Row
              icon="plus"
              tint="#FFF0D1"
              label="Make another page"
              hint="Engagement, reception, a birthday"
              to="/make"
            />
          </li>
          {isOwner(role) && (
            <li>
              <Row
                icon="copy"
                tint="#FCE6CC"
                label="Make a copy of a page"
                hint="Same guests for your next function"
                to="/more/pages"
              />
            </li>
          )}
          {canEdit(role) && (
            <li>
              <Row
                icon="calendar"
                tint="#DDF0E3"
                label="Save-the-date"
                hint="A short page first, the full invitation later"
                to="/page/save-the-date"
              />
            </li>
          )}
          <li>
            <Row
              icon="star"
              tint="#EAE2FA"
              label="Built for you"
              hint="Our team makes your page"
              to="/more/built-for-you"
            />
          </li>
        </ul>
      </section>

      <h2 className="more-h">Help</h2>
      <section className="card more-group">
        <ul className="list">
          <li>
            <Row
              icon="chat"
              tint="#DDF0E3"
              label="Help"
              hint="Write to us. Real people answer."
              to="/more/help"
            />
          </li>
          <li>
            <Row
              icon="edit"
              tint="#D7ECF0"
              label="Tell us what to improve"
              hint="Two minutes. Our team reads every note."
              onClick={() => setFeedbackOpen(true)}
            />
          </li>
        </ul>
      </section>

      <h2 className="more-h">Your data and our rules</h2>
      <section className="card more-group">
        <ul className="list">
          <li>
            <Row
              icon="download"
              tint="#F4EEE9"
              label="Your data"
              hint="Download it, or delete your account"
              to="/more/data"
            />
          </li>
          <li>
            <Row
              icon="shield"
              tint="#F4EEE9"
              label="Privacy"
              hint="How we keep your guests’ details safe"
              href={`${SITE_URL}/privacy`}
            />
          </li>
          <li>
            <Row
              icon="page"
              tint="#F4EEE9"
              label="Terms"
              hint="The rules for using Linksmyevent"
              href={`${SITE_URL}/terms`}
            />
          </li>
        </ul>
      </section>
      <FeedbackSheet open={feedbackOpen} onClose={() => setFeedbackOpen(false)} eventId={id} />
      <PagesSheet open={pagesOpen} onClose={() => setPagesOpen(false)} />
      <button type="button" className="btn btn-secondary btn-lg btn-block" onClick={signOut}>
        Sign out
      </button>
      {event.data?.status === 'live' && event.data.role === 'owner' && (
        <button type="button" className="danger-link" onClick={unpublish}>
          Take my page offline (nothing is deleted)
        </button>
      )}
    </div>
  )
}
