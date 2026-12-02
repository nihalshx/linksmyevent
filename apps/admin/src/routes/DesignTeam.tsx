import { Empty, ErrorState, Loading, Sheet, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { Avatar, Pill } from '../components/bits'
import { api, ApiError } from '../lib/api'
import { ROLE_LABELS } from '../lib/words'

/**
 * Design team accounts (build roadmap Part 8, board StudioTeam): our own designers only. They sign in with two
 * steps, like all staff. The super admin invites, changes roles and removes people here.
 */
type TeamRole = 'designer' | 'lead_reviewer'
interface Member {
  staffId: string
  name: string | null
  email: string
  role: TeamRole
  twoFactorEnabled: boolean
}
interface Invite {
  id: string
  email: string
  role: TeamRole
  expiresAt: string
}

const ROLES: [TeamRole, string, string][] = [
  ['designer', 'Designer', 'Uploads and edits designs; can’t publish'],
  ['lead_reviewer', 'Lead reviewer', 'Reviews and publishes designs'],
]
const message = (e: unknown, fallback: string) =>
  e instanceof ApiError || e instanceof Error ? e.message : fallback

function RolePicker({
  value,
  onChange,
  name,
}: {
  value: TeamRole
  onChange: (r: TeamRole) => void
  name: string
}) {
  return (
    <div className="role-cards" role="radiogroup" aria-label="Role">
      {ROLES.map(([id, label, hint]) => (
        <label key={id} className="role-card">
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
          <span>
            <strong>{label}</strong>
            <span className="small muted">{hint}</span>
          </span>
        </label>
      ))}
    </div>
  )
}

export default function DesignTeam() {
  const qc = useQueryClient()
  const toast = useToast()
  const emailId = useId()
  const team = useQuery({
    queryKey: ['admin', 'team'],
    queryFn: () => api<{ members: Member[]; invites: Invite[] }>('/v1/admin/team'),
  })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<TeamRole>('designer')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Member | null>(null)
  const [nextRole, setNextRole] = useState<TeamRole>('designer')
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'team'] })

  async function invite(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/v1/admin/team/invites', { method: 'POST', json: { email, role } })
      toast(`Invite sent to ${email.trim().toLowerCase()}.`)
      setEmail('')
      await refresh()
    } catch (err) {
      setError(message(err, 'The invite didn’t send.'))
    } finally {
      setBusy(false)
    }
  }

  async function act(run: () => Promise<unknown>, done: string) {
    try {
      await run()
      toast(done)
      setEditing(null)
      await refresh()
    } catch (err) {
      toast(message(err, 'That didn’t work. Please try again.'))
    }
  }

  return (
    <div className="stack-lg">
      <p className="muted">Our own designers only. They sign in with two steps, like all staff.</p>
      {team.isPending ? (
        <Loading />
      ) : team.error ? (
        <ErrorState error={team.error} retry={() => void team.refetch()} />
      ) : team.data.members.length + team.data.invites.length === 0 ? (
        <Empty icon="designs" title="No designers yet">
          <p>Invite one below.</p>
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {team.data.members.map((m) => (
                <tr key={m.staffId}>
                  <td>
                    <span className="person">
                      <Avatar name={m.name} email={m.email} />
                      <span>
                        <strong>{m.name || m.email}</strong>
                        <span className="small muted">{m.email}</span>
                      </span>
                    </span>
                  </td>
                  <td>{ROLE_LABELS[m.role]}</td>
                  <td>
                    {m.twoFactorEnabled ? (
                      <Pill tone="live">Active</Pill>
                    ) : (
                      <Pill tone="warn">Setting up 2-step login</Pill>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setEditing(m)
                        setNextRole(m.role)
                      }}
                    >
                      Change role
                    </button>
                  </td>
                </tr>
              ))}
              {team.data.invites.map((i) => {
                const expired = new Date(i.expiresAt).getTime() < Date.now()
                return (
                  <tr key={i.id}>
                    <td>
                      <span className="person">
                        <Avatar name={null} email={i.email} />
                        <strong>{i.email}</strong>
                      </span>
                    </td>
                    <td>{ROLE_LABELS[i.role]}</td>
                    <td>
                      <Pill tone={expired ? 'off' : 'draft'}>
                        {expired ? 'Invite expired' : 'Invite sent'}
                      </Pill>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          void act(
                            () => api(`/v1/admin/team/invites/${i.id}`, { method: 'DELETE' }),
                            'Invite cancelled.',
                          )
                        }
                      >
                        Cancel invite
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <form className="card stack" onSubmit={(e) => void invite(e)} aria-labelledby="invite-title">
        <h2 id="invite-title">Invite a designer</h2>
        <label className="field" htmlFor={emailId}>
          <span>Work email</span>
          <input
            id={emailId}
            type="email"
            autoComplete="off"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <RolePicker value={role} onChange={setRole} name="invite-role" />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row-wrap">
          <button type="submit" className="btn btn-primary" disabled={busy || !email.trim()}>
            {busy ? 'Sending…' : 'Send invite'}
          </button>
          <span className="small muted">The invite works for 7 days.</span>
        </div>
      </form>

      <Sheet
        open={Boolean(editing)}
        title={`Change role: ${editing?.name || editing?.email || ''}`}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <div className="stack">
            <RolePicker value={nextRole} onChange={setNextRole} name="change-role" />
            <button
              type="button"
              className="btn btn-primary"
              disabled={nextRole === editing.role}
              onClick={() =>
                void act(
                  () =>
                    api(`/v1/admin/team/${editing.staffId}`, { method: 'PATCH', json: { role: nextRole } }),
                  `${editing.name || editing.email} is now ${ROLE_LABELS[nextRole].toLowerCase()}.`,
                )
              }
            >
              Save role
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() =>
                void act(
                  () => api(`/v1/admin/team/${editing.staffId}`, { method: 'DELETE' }),
                  `${editing.name || editing.email} is no longer on the team.`,
                )
              }
            >
              Remove from the team
            </button>
          </div>
        )}
      </Sheet>
    </div>
  )
}
