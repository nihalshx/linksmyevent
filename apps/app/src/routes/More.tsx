import { shortLink } from '@linksmyevent/content'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { errorMessage, Icon, type IconName, useToast } from '@linksmyevent/ui'
import { FeedbackSheet } from '../components/Feedback'
import { PagesSheet, useManyPages } from '../components/PageSwitcher'
import { api } from '../lib/api'
import { useSignOut } from '../lib/auth'
import { usePaymentsOn } from '../lib/billing'
import { useCurrentEventId, useEvent, useMe } from '../lib/queries'
import { canEdit, isOwner } from '../lib/role'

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
  const paymentsOn = usePaymentsOn()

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
          <span className="home-avatar" aria-hidden="true">
            {(who.trim()[0] ?? '?').toUpperCase()}
          </span>
          <span className="grow">
            <strong>{who}</strong>
            {who !== user.email && <span className="small muted">{user.email}</span>}
          </span>
        </section>
      )}
      <section className="card more-group">
        <ul className="list">
          <li>
            <Row
              icon="qr"
              tint="#EAE2FA"
              label="Share and QR code"
              hint="WhatsApp message, printable card"
              to="/share"
            />
          </li>
          <li>
            <Row
              icon="heart"
              tint="#FCE6CC"
              label="Wishes"
              hint="Guests’ wishes; you choose which to show"
              to="/wishes"
            />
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
          {canEdit(role) && (
            <>
              <li>
                <Row
                  icon="settings"
                  tint="#FCE6CC"
                  label="Page settings"
                  hint="Photos, password, Bigger text, Google"
                  to="/page/settings"
                />
              </li>
              <li>
                <Row
                  icon="calendar"
                  tint="#DDF0E3"
                  label="Save-the-date"
                  hint="A short page first; the full invitation later"
                  to="/page/save-the-date"
                />
              </li>
              {isOwner(role) && (
                <li>
                  <Row
                    icon="mail"
                    tint="#D7ECF0"
                    label="Emails about replies"
                    hint="Every reply, once a day, or none"
                    to="/more/emails"
                  />
                </li>
              )}
              {isOwner(role) && (
                <li>
                  <Row
                    icon="guests"
                    tint="#DDF0E3"
                    label="Helpers"
                    hint="Family who can help, with their own sign-in"
                    to="/more/helpers"
                  />
                </li>
              )}
              {isOwner(role) && (
                <li>
                  <Row
                    icon="share"
                    tint="#FFF1E6"
                    label="Your own domain"
                    hint="Use a web address you already own"
                    to="/page/domain"
                  />
                </li>
              )}
              <li>
                <Row
                  icon="designs"
                  tint="#EAE2FA"
                  label="Colours, fonts and opening"
                  hint="What your design offers"
                  to="/page/look"
                />
              </li>
              <li>
                <Row
                  icon="edit"
                  tint="#D7ECF0"
                  label="Change my link name"
                  hint={event.data ? shortLink(event.data.url) : undefined}
                  to={`/setup/link?e=${id}`}
                />
              </li>
            </>
          )}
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
          {isOwner(role) && (
            <li>
              <Row
                icon="copy"
                tint="#FCE6CC"
                label="Make a copy of a page"
                hint="For your next celebration, with the same guests"
                to="/more/pages"
              />
            </li>
          )}
          <li>
            <Row
              icon="star"
              tint="#FFF1E6"
              label="Built for you"
              hint="Send your details; our team makes your page"
              to="/more/built-for-you"
            />
          </li>
          <li>
            <Row
              icon="plus"
              tint="#FFF1B8"
              label="Make another page"
              hint="Engagement, reception, a birthday…"
              to="/make"
            />
          </li>
        </ul>
      </section>
      <section className="card more-group">
        <ul className="list">
          {paymentsOn && (
            <li>
              <Row
                icon="star"
                tint="#FCE6CC"
                label="Plan and billing"
                hint="Your plan, receipts and auto-renew"
                to="/more/plan"
              />
            </li>
          )}
          <li>
            <Row
              icon="star"
              tint="#DDF0E3"
              label="Tell us what to improve"
              hint="Two minutes. Our team reads every note."
              onClick={() => setFeedbackOpen(true)}
            />
          </li>
          <li>
            <Row
              icon="chat"
              tint="#FCE6CC"
              label="Help"
              hint="Write to us. Real people answer."
              to="/more/help"
            />
          </li>
          <li>
            <Row
              icon="download"
              tint="#EAE2FA"
              label="Your data"
              hint="Download everything, or delete your account"
              to="/more/data"
            />
          </li>
          <li>
            <Row
              icon="shield"
              tint="#F4EEE9"
              label="Privacy"
              hint="How we keep your guests’ details safe"
              href="https://linksmyevent.com/privacy"
            />
          </li>
          <li>
            <Row
              icon="page"
              tint="#F4EEE9"
              label="Terms"
              hint="The rules for using Linksmyevent"
              href="https://linksmyevent.com/terms"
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
