import { linkAround } from '@linksmyevent/content'
import { errorMessage, Icon } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import type { EventView } from '../lib/types'

interface SlugCheck {
  slug: string
  available: boolean
  message: string
  suggestions: string[]
  url: string | null
}

/**
 * "Choose your link name", checked as they type, with free suggestions when it is taken. Used after sign-in
 * while making a page (/make/link) and by More → Change my link name (/more/link).
 */
export function LinkForm({
  event,
  submitLabel,
  onSaved,
}: {
  event: EventView
  submitLabel: string
  onSaved: (event: EventView) => void
}) {
  const qc = useQueryClient()
  const id = event.id
  const [value, setValue] = useState(event.slug)
  // The answer for what was typed (`for`): until the answer for the text now in the box arrives, nothing
  // shows and the button waits, so a quick tap can't save the name that was there before.
  const [answer, setAnswer] = useState<(SlugCheck & { for: string }) | null>(null)
  const check = answer?.for === value ? answer : null
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!value) return setAnswer(null)
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      api<SlugCheck>(`/v1/slugs/${encodeURIComponent(value.toLowerCase())}?eventId=${id}`, {
        signal: ctrl.signal,
      })
        .then((res) => setAnswer({ ...res, for: value }))
        .catch(() => {})
    }, 350)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [value, id])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!check?.available) return setError(check?.message ?? 'Please choose a link name.')
    setBusy(true)
    try {
      const res = await api<{ event: EventView }>(`/v1/events/${id}/slug`, {
        method: 'PUT',
        json: { slug: check.slug },
      })
      qc.setQueryData(['event', id], res.event)
      onSaved(res.event)
    } catch (err) {
      setBusy(false)
      setError(errorMessage(err))
    }
  }

  const around = linkAround(event.url, event.slug)
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <label className="field">
        <span>Your link</span>
        <span className="prefix-input">
          {around.before && <span className="prefix">{around.before}</span>}
          <input
            value={value}
            onChange={(e) => {
              setError(null)
              setValue(e.target.value.toLowerCase().replace(/\s+/g, '-'))
            }}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={40}
            aria-describedby="slug-status"
          />
          {around.after && <span className="suffix">{around.after}</span>}
        </span>
      </label>
      <div id="slug-status" aria-live="polite">
        {check &&
          (check.available ? (
            <p className="ok row">
              <Icon name="check" size={18} /> {check.message}
            </p>
          ) : (
            <p className="error">{check.message}</p>
          ))}
      </div>
      {check && !check.available && check.suggestions.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <p className="label">These are free</p>
          <div className="row-wrap">
            {check.suggestions.map((s) => (
              <button key={s} type="button" className="chip" onClick={() => setValue(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      <div className="setup-cta">
        <button
          type="submit"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy || !check?.available}
        >
          {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
