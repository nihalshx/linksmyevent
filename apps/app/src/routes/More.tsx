import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorMessage, Icon, type IconName, useToast } from '@linksmyevent/ui'
import { FeedbackSheet } from '../components/Feedback'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent, useMe } from '../lib/queries'

function Row({
  icon,
  label,
  hint,
  to,
  href,
  onClick,
  danger,
}: {
  icon: IconName
  label: string
  hint?: string
  to?: string
  href?: string
  onClick?: () => void
  danger?: boolean
}) {
  const body = (
    <>
      <span
        className="avatar"
        style={danger ? { background: 'var(--no-bg)', color: 'var(--no-ink)' } : undefined}
        aria-hidden="true"
      >
        <Icon name={icon} size={20} />
      </span>
      <span className="grow">
        <strong style={{ display: 'block', color: danger ? 'var(--no-ink)' : undefined }}>{label}</strong>
        {hint && <span className="xs muted">{hint}</span>}
      </span>
      <Icon name="right" size={20} />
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
  const me = useMe()
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const toast = useToast()
  const [feedbackOpen, setFeedbackOpen] = useState(false)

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

  async function signOut() {
    await api('/v1/auth/sign-out', { method: 'POST', json: {} }).catch(() => {})
    qc.clear()
    navigate('/signin', { replace: true })
  }

  return (
    <div className="screen stack">
      <header className="head">
        <h1>More</h1>
      </header>
      <section className="card" style={{ padding: '4px 16px' }}>
        <ul className="list">
          <li>
            <Row icon="qr" label="Share and QR code" hint="WhatsApp message, printable card" to="/share" />
          </li>
          <li>
            <Row
              icon="edit"
              label="Change my link name"
              hint={event.data ? event.data.url.replace(/^https?:\/\//, '') : undefined}
              to={`/setup/link?e=${id}`}
            />
          </li>
          <li>
            <Row
              icon="plus"
              label="Make another page"
              hint="Engagement, reception, a birthday…"
              to="/setup"
            />
          </li>
        </ul>
      </section>
      <section className="card" style={{ padding: '4px 16px' }}>
        <ul className="list">
          <li>
            <Row
              icon="star"
              label="Tell us what to improve"
              hint="Two minutes. Our team reads every note."
              onClick={() => setFeedbackOpen(true)}
            />
          </li>
          <li>
            <Row
              icon="chat"
              label="Help"
              hint="Write to us. Real people answer."
              href="mailto:hello@linksmyevent.com?subject=Help%20with%20my%20page"
            />
          </li>
          <li>
            <Row icon="eye" label="Privacy" href="https://linksmyevent.com/privacy" />
          </li>
          <li>
            <Row icon="page" label="Terms" href="https://linksmyevent.com/terms" />
          </li>
        </ul>
      </section>
      <FeedbackSheet open={feedbackOpen} onClose={() => setFeedbackOpen(false)} eventId={id} />
      <section className="card" style={{ padding: '4px 16px' }}>
        <ul className="list">
          {event.data?.status === 'live' && event.data.role === 'owner' && (
            <li>
              <Row
                icon="close"
                label="Take my page offline"
                hint="Nothing is deleted"
                onClick={unpublish}
                danger
              />
            </li>
          )}
          <li>
            <Row icon="logout" label="Sign out" hint={me.data?.user.email} onClick={signOut} />
          </li>
        </ul>
      </section>
    </div>
  )
}
