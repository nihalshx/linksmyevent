import { errorMessage, Icon, TextArea } from '@linksmyevent/ui'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent, useMe } from '../lib/queries'

/**
 * Help (build roadmap Part 7): write to the team from the account. The message goes to the support inbox
 * with the account's email and the page they're working on; replies come by email.
 */
const TOPICS = [
  ['help', 'Help with my page'],
  ['feedback', 'An idea'],
  ['report', 'Report a page'],
  ['other', 'Something else'],
] as const
type Topic = (typeof TOPICS)[number][0]

export default function HelpForm() {
  const me = useMe()
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const [topic, setTopic] = useState<Topic>('help')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const email = me.data?.user.email

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!message.trim()) return setError('Please write your message.')
    setBusy(true)
    setError(null)
    try {
      await api('/v1/support', { method: 'POST', json: { topic, message, eventId: id ?? undefined } })
      setSent(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (sent)
    return (
      <div className="screen settings-screen">
        <div className="stack help-sent" role="status">
          <span className="help-sent-icon" aria-hidden="true">
            <Icon name="check" size={26} />
          </span>
          <h1>Thanks, we have your message</h1>
          <p className="muted">We’ll reply{email ? ` to ${email}` : ' by email'} within one working day.</p>
          <Link className="btn btn-secondary btn-lg btn-block" to="/more">
            Back to More
          </Link>
        </div>
      </div>
    )

  return (
    <form className="screen settings-screen" onSubmit={send} noValidate>
      <div className="stack" style={{ gap: 6 }}>
        <h1>Write to us</h1>
        <p className="muted">
          Real people answer, usually within one working day. We’ll reply
          {email ? ` to ${email}` : ' by email'}.
        </p>
      </div>
      <fieldset className="stack-sm help-topics">
        <legend>What it’s about</legend>
        <div className="chips">
          {TOPICS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={topic === value}
              onClick={() => setTopic(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <TextArea
        label="Your message"
        hint={
          event.data
            ? `We’ll see that it’s about ${event.data.title || 'your page'}.`
            : 'If it’s about a page, add its link.'
        }
        rows={7}
        maxLength={4000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        error={error}
      />
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
        {busy ? 'Sending…' : 'Send message'}
      </button>
      <p className="small muted center">
        Or email <a href="mailto:hello@linksmyevent.com">hello@linksmyevent.com</a>
      </p>
    </form>
  )
}
