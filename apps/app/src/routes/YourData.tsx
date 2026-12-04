import { errorMessage, Icon, type IconName, Sheet } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { api, API_URL } from '../lib/api'
import { usePaymentsOn } from '../lib/billing'
import { useEvents, useMe } from '../lib/queries'
import { SITE_URL } from '../lib/site'

/**
 * Your data (build roadmap Part 7, board YourData): download everything, or delete the account. The download is
 * prepared in the background and kept 7 days; deleting asks for the word "delete".
 */
interface ExportView {
  id: string
  status: 'preparing' | 'ready' | 'failed' | 'expired'
  createdAt: string
  readyAt: string | null
  expiresAt: string | null
}

const WHAT: [IconName, string, string][] = [
  ['page', 'Your pages', 'Words, functions and settings'],
  ['guests', 'Guests and replies', 'As a spreadsheet'],
  ['photos', 'Photos', 'As one ZIP file, by email link'],
]

const day = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(
    new Date(iso),
  )

function Download({ email }: { email: string }) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latest = useQuery({
    queryKey: ['export'],
    queryFn: async () => (await api<{ export: ExportView | null }>('/v1/me/exports')).export,
    // While it's being prepared, look again now and then so the button appears by itself.
    refetchInterval: (q) => (q.state.data?.status === 'preparing' ? 10_000 : false),
  })
  const ex = latest.data

  async function prepare() {
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ export: ExportView }>('/v1/me/exports', { method: 'POST' })
      qc.setQueryData(['export'], res.export)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card data-card stack" aria-labelledby="data-download">
      <h2 id="data-download">Download everything</h2>
      <ul className="data-what" role="list">
        {WHAT.map(([icon, title, hint]) => (
          <li key={title}>
            <span className="more-icon" aria-hidden="true">
              <Icon name={icon} size={20} />
            </span>
            <span className="grow">
              <strong>{title}</strong>
              <span className="xs muted">{hint}</span>
            </span>
          </li>
        ))}
      </ul>
      {ex?.status === 'preparing' ? (
        <p className="data-note" role="status">
          We’re preparing it. We’ll email {email} a link within an hour.
        </p>
      ) : ex?.status === 'ready' ? (
        <a
          className="btn btn-primary btn-lg btn-block"
          href={`${API_URL}/v1/me/exports/${ex.id}/download`}
          download="linksmyevent-data.zip"
        >
          <Icon name="download" size={20} />
          Download (ready until {day(ex.expiresAt!)})
        </a>
      ) : (
        <>
          {ex?.status === 'failed' && (
            <p className="data-note">We couldn’t prepare your last download. Please try again.</p>
          )}
          {ex?.status === 'expired' && <p className="data-note">Your last download has expired.</p>}
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={() => void prepare()}
            disabled={busy || latest.isLoading}
          >
            {busy ? 'Preparing…' : 'Prepare my download'}
          </button>
        </>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

function Delete() {
  const events = useEvents()
  const owned = (events.data ?? []).filter((e) => e.role === 'owner')
  const [open, setOpen] = useState(false)
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const wordId = useId()
  const paymentsOn = usePaymentsOn()
  // Helpers share the account's pages: ask once the dialog opens.
  const helpers = useQuery({
    queryKey: ['helpers', owned[0]?.id],
    queryFn: async () =>
      (await api<{ members: { you: boolean }[] }>(`/v1/events/${owned[0]!.id}/helpers`)).members.filter(
        (m) => !m.you,
      ).length,
    enabled: open && owned.length > 0,
  })

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      await api('/v1/me/delete', { method: 'POST', json: { confirm: word } })
      // A full page load: nothing of the old session stays in memory.
      window.location.assign(`${SITE_URL}/?account=deleted`)
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <section className="card data-card stack" aria-labelledby="data-delete">
      <h2 id="data-delete">Delete my account</h2>
      <p className="muted">
        Deletes your pages, photos and guest list. Replies are kept only as numbers, without names.
      </p>
      <button type="button" className="btn btn-danger btn-lg btn-block" onClick={() => setOpen(true)}>
        Delete my account
      </button>
      <Sheet
        open={open}
        title="Delete everything?"
        onClose={() => {
          setOpen(false)
          setWord('')
          setError(null)
        }}
      >
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (word.trim().toLowerCase() === 'delete') void remove()
          }}
        >
          <p>
            Your pages go offline, photos are deleted and guest names are removed from replies. This can’t be
            undone.
          </p>
          {Boolean(helpers.data) && <p className="data-warn">Your helpers lose these pages too.</p>}
          {paymentsOn && (
            <p className="muted small">
              If you pay every month, we stop that first, so you are not charged again. Receipts for what you
              already paid are kept for 8 years, as the law asks. They hold your name, email, the amount and
              the day, and nothing else.
            </p>
          )}
          <label className="field" htmlFor={wordId}>
            <span>Type “delete” to confirm</span>
            <input
              id={wordId}
              value={word}
              onChange={(e) => setWord(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="btn btn-danger btn-lg btn-block"
            disabled={busy || word.trim().toLowerCase() !== 'delete'}
          >
            {busy ? 'Deleting…' : 'Delete my account'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-lg btn-block"
            onClick={() => {
              setOpen(false)
              setWord('')
            }}
          >
            Keep my account
          </button>
        </form>
      </Sheet>
    </section>
  )
}

export default function YourData() {
  const me = useMe()
  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Your data</h1>
        <p className="muted">Everything you and your guests gave us, yours to take or delete.</p>
      </div>
      <Download email={me.data?.user.email ?? 'you'} />
      <Delete />
    </div>
  )
}
