import { errorMessage, Icon, Sheet, useToast } from '@linksmyevent/ui'
import { useId, useState, type FormEvent } from 'react'
import { api } from '../lib/api'

const FACES = [
  [1, '😣', 'Very hard'],
  [2, '🙁', 'Hard'],
  [3, '😐', 'OK'],
  [4, '🙂', 'Easy'],
  [5, '😍', 'Very easy'],
] as const

type Source = 'ready' | 'more'

/**
 * Feedback after the page goes live (task 1.25). On the "ready" screen one tap sends the rating at once (most people
 * stop there), then we ask for words. In More, it's a short form. Contacting them is opt-in.
 */
export function FeedbackForm({
  source,
  eventId,
  onDone,
}: {
  source: Source
  eventId?: string | null
  onDone?: () => void
}) {
  const toast = useToast()
  const textId = useId()
  const [rating, setRating] = useState<number | null>(null)
  const [noteId, setNoteId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [canContact, setCanContact] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function rate(value: number) {
    setRating(value)
    setError(null)
    if (source !== 'ready') return
    try {
      if (noteId) await api(`/v1/feedback/${noteId}`, { method: 'PATCH', json: { rating: value } })
      else
        setNoteId(
          (
            await api<{ id: string }>('/v1/feedback', {
              method: 'POST',
              json: { rating: value, source, eventId },
            })
          ).id,
        )
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  async function send(e: FormEvent) {
    e.preventDefault()
    const words = message.trim()
    if (!rating && !words) return setError('Choose how easy it was, or write a few words.')
    setBusy(true)
    setError(null)
    try {
      if (noteId) {
        if (words || canContact)
          await api(`/v1/feedback/${noteId}`, { method: 'PATCH', json: { message: words, canContact } })
      } else {
        await api('/v1/feedback', {
          method: 'POST',
          json: { rating, message: words, canContact, source, eventId },
        })
      }
      setDone(true)
      toast('Thank you. We read every note.')
      onDone?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (done)
    return (
      <p className="feedback-done" role="status">
        <Icon name="heart" size={20} /> Thank you. We read every note.
      </p>
    )

  const askWords = source === 'more' || rating !== null
  return (
    <form className="feedback" onSubmit={send} noValidate>
      <fieldset className="faces">
        <legend className="label">How easy was it to make your page?</legend>
        <div className="faces-row">
          {FACES.map(([value, face, label]) => (
            <button
              key={value}
              type="button"
              className="face"
              aria-pressed={rating === value}
              aria-label={label}
              onClick={() => void rate(value)}
            >
              <span aria-hidden="true">{face}</span>
              <span className="face-label">{label}</span>
            </button>
          ))}
        </div>
      </fieldset>
      {askWords && (
        <>
          <label className="field" htmlFor={textId}>
            <span>
              {source === 'ready'
                ? 'Thank you! Anything we should fix or add?'
                : 'What should we fix or add first?'}{' '}
              <span className="hint">(optional)</span>
            </span>
            <textarea
              id={textId}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={2000}
              placeholder="Something confusing, missing, or that you loved"
            />
          </label>
          <label className="check-line">
            <input type="checkbox" checked={canContact} onChange={(e) => setCanContact(e.target.checked)} />
            <span>You can email me about this</span>
          </label>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {askWords && (
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Sending…' : 'Send'}
        </button>
      )}
    </form>
  )
}

/** "Tell us what to improve" in More. */
export function FeedbackSheet({
  open,
  onClose,
  eventId,
}: {
  open: boolean
  onClose: () => void
  eventId?: string | null
}) {
  return (
    <Sheet open={open} title="Tell us what to improve" onClose={onClose}>
      <p className="muted">
        Linksmyevent is new and we are still improving it. Your note goes straight to our small team.
      </p>
      <FeedbackForm source="more" eventId={eventId} onDone={onClose} />
    </Sheet>
  )
}
