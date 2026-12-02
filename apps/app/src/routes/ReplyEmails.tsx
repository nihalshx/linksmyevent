import { errorMessage, ErrorState, Loading, Toggle, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent } from '../lib/queries'

type Mode = 'every' | 'daily' | 'off'
interface Settings {
  mode: Mode
  alsoTo: string[]
  to: string | null
  helpers: { userId: string; name: string | null; email: string }[]
}

const CHOICES: [Mode, string, string][] = [
  ['every', 'Every reply', 'An email each time someone replies (up to 20 a day)'],
  ['daily', 'Once a day', 'One summary at 8 pm, only on days with replies'],
  ['off', 'No emails', 'Check replies in Guests'],
]

/**
 * Emails about replies (build roadmap Part 8, board ReplyEmails): how often the owner hears about replies, and
 * which helpers hear too. The emails carry counts only.
 */
export default function ReplyEmails() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const settings = useQuery({
    queryKey: ['reply-emails', id],
    queryFn: () => api<Settings>(`/v1/events/${id}/reply-emails`),
    enabled: Boolean(id),
  })
  const [mode, setMode] = useState<Mode>('daily')
  const [alsoTo, setAlsoTo] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!settings.data) return
    setMode(settings.data.mode)
    setAlsoTo(settings.data.alsoTo)
  }, [settings.data])

  if (event.isLoading || settings.isLoading) return <Loading />
  if (!settings.data) return <ErrorState error={settings.error} retry={() => void settings.refetch()} />
  const s = settings.data
  const fn = event.data?.content.functions.find((f) => f.rsvpEnabled)

  async function save() {
    setBusy(true)
    try {
      const next = await api<Settings>(`/v1/events/${id}/reply-emails`, {
        method: 'PUT',
        json: { mode, alsoTo },
      })
      qc.setQueryData(['reply-emails', id], next)
      toast('Saved.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Emails about replies</h1>
        {s.to && <p className="muted">Sent to {s.to}</p>}
      </div>
      <div className="card settings-group" role="radiogroup" aria-label="How often">
        {CHOICES.map(([value, name, hint]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            className="look-option"
            onClick={() => setMode(value)}
          >
            <span className="look-name">{name}</span>
            <span className="small muted">{hint}</span>
          </button>
        ))}
      </div>
      {s.helpers.length > 0 && mode !== 'off' && (
        <div className="card settings-group">
          {s.helpers.map((h) => (
            <Toggle
              key={h.userId}
              label={`Also send to ${h.name && !h.name.includes('@') ? h.name : h.email}`}
              hint={h.email}
              checked={alsoTo.includes(h.userId)}
              onChange={(on) =>
                setAlsoTo((list) => (on ? [...list, h.userId] : list.filter((x) => x !== h.userId)))
              }
            />
          ))}
        </div>
      )}
      <section className="card reply-example" aria-label="Example">
        <p className="xs muted">Example</p>
        <p className="reply-example-title">6 new replies today</p>
        <p className="small">5 coming (11 people), 1 can’t come.</p>
        {fn && <p className="small muted">{fn.name}: 11 coming</p>}
        <span className="btn btn-primary btn-sm" aria-hidden="true">
          See who replied
        </span>
      </section>
      <p className="small muted">Names stay in your account. The email shows counts only.</p>
      <div className="settings-save">
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy}
          onClick={() => void save()}
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}
