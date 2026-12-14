import { ApiError, errorMessage, ErrorState, Loading, TextField, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { isOwner } from '../lib/role'
import { PlansLink } from '../components/PlansLink'

/**
 * Helpers (board Helpers; build roadmap Part 6): family or friends who help with the page, each with their
 * own sign-in. "Can change the page" (editor) or "Can see replies only" (viewer). Only the owner sees this
 * screen. Plus includes 1 helper, Pro 5; the server decides.
 */
type HelperRole = 'editor' | 'viewer'
interface Member {
  userId: string
  name: string | null
  email: string
  role: 'owner' | HelperRole
  you: boolean
}
interface Invite {
  id: string
  email: string
  role: HelperRole
  sentAt: string
}
interface HelpersAnswer {
  members: Member[]
  invites: Invite[]
  limit: number
}

const ROLE_WORDS: Record<Member['role'], string> = {
  owner: 'Owner',
  editor: 'Can change the page',
  viewer: 'Can see replies only',
}

const ROLES: { id: HelperRole; name: string; hint: string }[] = [
  { id: 'editor', name: 'Change the page', hint: 'Edit words, functions, photos and guests' },
  { id: 'viewer', name: 'See replies only', hint: 'Good for parents who want the headcount' },
]

const initials = (s: string) =>
  s
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

export default function Helpers() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const owner = isOwner(event.data?.role)
  const list = useQuery({
    queryKey: ['helpers', id],
    queryFn: () => api<HelpersAnswer>(`/v1/events/${id}/helpers`),
    enabled: Boolean(id) && owner,
  })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<HelperRole>('editor')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)

  if (event.isLoading || (owner && list.isLoading)) return <Loading />
  if (event.data && !owner) return <Navigate to="/more" replace />
  if (!event.data || !list.data)
    return <ErrorState error={event.error ?? list.error} retry={() => void list.refetch()} />
  const { members, invites, limit } = list.data
  const refresh = () => qc.invalidateQueries({ queryKey: ['helpers', id] })

  async function invite(ev: FormEvent) {
    ev.preventDefault()
    if (!email.trim()) return setError('Type their email address.')
    setBusy('invite')
    setError(null)
    try {
      const { invite: sent } = await api<{ invite: Invite }>(`/v1/events/${id}/helpers`, {
        method: 'POST',
        json: { email, role },
      })
      toast(`Invite sent to ${sent.email}`)
      setEmail('')
      await refresh()
    } catch (err) {
      if (err instanceof ApiError && err.code === 'plan') setLocked(true)
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function act(key: string, path: string, method: 'POST' | 'DELETE', done: string) {
    setBusy(key)
    try {
      await api(path, { method, json: method === 'POST' ? {} : undefined })
      toast(done)
      setRemoving(null)
      await refresh()
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  const noHelpers = limit === 0 || locked

  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Helpers</h1>
        <p className="muted">
          Family or friends who can help with your page. They sign in with their own email.
        </p>
      </div>

      <section className="card settings-group" aria-labelledby="who-h">
        <h2 id="who-h">Who can help</h2>
        <ul className="list">
          {members.map((m) => (
            <li key={m.userId} className="helper-row">
              <span className="avatar" aria-hidden="true">
                {initials(m.name || m.email)}
              </span>
              <span className="grow">
                <strong>{m.you ? `${m.name || m.email} (you)` : m.name || m.email}</strong>
                <span className="xs muted">
                  {m.name && !m.you ? `${m.email} · ` : ''}
                  {ROLE_WORDS[m.role]}
                </span>
              </span>
              {m.role !== 'owner' &&
                (removing === m.userId ? (
                  <span className="row">
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busy !== null}
                      onClick={() =>
                        act(
                          m.userId,
                          `/v1/events/${id}/helpers/${m.userId}`,
                          'DELETE',
                          `${m.name || m.email} can no longer open your page here`,
                        )
                      }
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setRemoving(null)}
                    >
                      Keep
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label={`Remove ${m.name || m.email}`}
                    onClick={() => setRemoving(m.userId)}
                  >
                    Remove
                  </button>
                ))}
            </li>
          ))}
          {invites.map((i) => (
            <li key={i.id} className="helper-row">
              <span className="avatar" aria-hidden="true">
                {initials(i.email)}
              </span>
              <span className="grow">
                <strong>{i.email}</strong>
                <span className="xs muted">{ROLE_WORDS[i.role]} · Invite sent</span>
              </span>
              <span className="row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label={`Resend the invite to ${i.email}`}
                  disabled={busy !== null}
                  onClick={() =>
                    act(
                      i.id,
                      `/v1/events/${id}/helpers/invites/${i.id}/resend`,
                      'POST',
                      `Sent again to ${i.email}`,
                    )
                  }
                >
                  Resend
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label={`Cancel the invite to ${i.email}`}
                  disabled={busy !== null}
                  onClick={() =>
                    act(i.id, `/v1/events/${id}/helpers/invites/${i.id}`, 'DELETE', 'Invite cancelled')
                  }
                >
                  Cancel
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {noHelpers ? (
        <section className="card settings-group">
          <h2>Helpers come with a paid plan.</h2>
          <PlansLink className="btn btn-primary" plan="plus" />
        </section>
      ) : (
        <form className="card settings-group" onSubmit={invite} noValidate aria-labelledby="invite-h">
          <h2 id="invite-h">Invite someone</h2>
          <TextField
            label="Their email"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            placeholder="amma@example.com"
            value={email}
            error={error}
            onChange={(e) => {
              setEmail(e.target.value)
              setError(null)
            }}
          />
          <fieldset className="look-options helper-roles">
            <legend className="field-label">They can</legend>
            {ROLES.map((r) => (
              <label key={r.id} className="look-option helper-role">
                <input
                  type="radio"
                  name="helper-role"
                  value={r.id}
                  checked={role === r.id}
                  onChange={() => setRole(r.id)}
                />
                <span>
                  <span className="look-name">{r.name}</span>
                  <span className="small muted" style={{ display: 'block' }}>
                    {r.hint}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy !== null}>
            {busy === 'invite' ? 'Sending…' : 'Send invite'}
          </button>
        </form>
      )}

      <p className="small muted">
        {limit > 0 && `Your plan includes ${limit === 1 ? '1 helper' : `${limit} helpers`}. `}
        Only you can delete the page or change the plan.
      </p>
    </div>
  )
}
