import { Empty, ErrorState, Loading, Sheet, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router'
import { Avatar, Pill, Sum } from '../components/bits'
import { teamSummary } from '../lib/summaries'
import { Confirm } from '../components/Confirm'
import { ADMIN_HOST, api } from '../lib/api'
import type { Me, Role } from '../lib/types'
import { ROLE_LABELS } from '../lib/words'

/**
 * Team and switches, for the super admin. The team is everyone on the Linksmyevent staff; a switch turns a
 * part of the product on or off for everyone. Both used to be command-line only (`pnpm staff`, `pnpm flag`).
 */
interface StaffMember {
  staffId: string
  name: string | null
  email: string
  role: Role
  twoFactorEnabled: boolean
  you: boolean
}
interface Switch {
  key: string
  label: string
  description: string
  enabled: boolean
}

const ROLES: [Role, string][] = [
  ['super_admin', 'Everything, including this screen'],
  ['support', 'Helps couples: people, pages, domains and the support inbox'],
  ['moderator', 'Looks at reports; unpublishes and takes down pages'],
  ['designer', 'Uploads and edits designs; can’t publish'],
  ['lead_reviewer', 'Reviews and publishes designs'],
  ['finance', 'Payments, refunds, free plans and coupons'],
]
const message = (e: unknown) => (e instanceof Error ? e.message : 'That didn’t work. Please try again.')
const nameOf = (m: StaffMember) => m.name || m.email

function RolePicker({ value, onChange, name }: { value: Role; onChange: (r: Role) => void; name: string }) {
  return (
    <div className="role-cards" role="radiogroup" aria-label="Role">
      {ROLES.map(([id, hint]) => (
        <label key={id} className="role-card">
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
          <span>
            <strong>{ROLE_LABELS[id]}</strong>
            <span className="small muted">{hint}</span>
          </span>
        </label>
      ))}
    </div>
  )
}

export default function Team() {
  const me = useOutletContext<Me>()
  return (
    <div className="screen stack-lg team-screen">
      <header className="page-head">
        <div>
          <h1>Team and switches</h1>
          <p className="muted">Who is on the Linksmyevent team, and the switches that change the product.</p>
        </div>
      </header>
      <TeamSums me={me} />
      {me.can['staff.manage'] && <People />}
      {me.can['flags.manage'] && <Switches />}
    </div>
  )
}

function People() {
  const qc = useQueryClient()
  const toast = useToast()
  const emailId = useId()
  const team = useQuery({
    queryKey: ['admin', 'staff'],
    queryFn: () => api<{ staff: StaffMember[] }>('/v1/admin/staff'),
  })
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('support')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<StaffMember | null>(null)
  const [nextRole, setNextRole] = useState<Role>('support')
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState<{ what: 'remove' | 'reset'; member: StaffMember } | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/v1/admin/staff', { method: 'POST', json: { email, role } })
      toast(`${email.trim().toLowerCase()} is on the team. They set up 2-step login when they open admin.`)
      setEmail('')
      await refresh()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  async function saveRole(m: StaffMember) {
    setSaving(true)
    try {
      await api(`/v1/admin/staff/${m.staffId}`, { method: 'PATCH', json: { role: nextRole } })
      toast(`${nameOf(m)} is now ${ROLE_LABELS[nextRole].toLowerCase()}.`)
      setEditing(null)
      await refresh()
    } catch (err) {
      toast(message(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  /** The change sheet closes first: one sheet at a time. */
  const ask = (what: 'remove' | 'reset', member: StaffMember) => {
    setEditing(null)
    setAsking({ what, member })
  }

  async function confirmed() {
    if (!asking) return
    const { what, member } = asking
    if (what === 'remove') await api(`/v1/admin/staff/${member.staffId}`, { method: 'DELETE' })
    else await api(`/v1/admin/staff/${member.staffId}/reset-2step`, { method: 'POST', json: {} })
    toast(
      what === 'remove'
        ? `${nameOf(member)} is no longer on the team.`
        : `2-step login is reset for ${nameOf(member)}.`,
    )
    await refresh()
  }

  return (
    <section className="stack" aria-labelledby="team-title">
      <h2 id="team-title">Team</h2>
      {team.isPending ? (
        <Loading />
      ) : team.error ? (
        <ErrorState error={team.error} retry={() => void team.refetch()} />
      ) : team.data.staff.length === 0 ? (
        <Empty icon="guests" title="Nobody on the team yet" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Everyone on the team</caption>
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Role</th>
                <th scope="col">2-step login</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {team.data.staff.map((m) => (
                <tr key={m.staffId}>
                  <td>
                    <span className="person">
                      <Avatar name={m.name} email={m.email} />
                      <span>
                        <strong>
                          {nameOf(m)}
                          {m.you && ' (you)'}
                        </strong>
                        <span className="small muted">{m.email}</span>
                      </span>
                    </span>
                  </td>
                  <td data-label="Role">{ROLE_LABELS[m.role]}</td>
                  <td data-label="2-step login">
                    {m.twoFactorEnabled ? (
                      <Pill tone="live">Set up</Pill>
                    ) : (
                      <Pill tone="warn">Not set up yet</Pill>
                    )}
                  </td>
                  <td className="team-action">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label={`Change ${nameOf(m)}`}
                      onClick={() => {
                        setEditing(m)
                        setNextRole(m.role)
                      }}
                    >
                      Change
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form className="card stack" onSubmit={(e) => void add(e)} aria-labelledby="add-staff-title">
        <h3 id="add-staff-title">Add a person</h3>
        <p className="small muted">
          They must have signed in once at {ADMIN_HOST} with this email. New designers who haven’t signed in
          yet can be invited from People, Design team.
        </p>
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
        <RolePicker value={role} onChange={setRole} name="add-role" />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row-wrap">
          <button type="submit" className="btn btn-primary" disabled={busy || !email.trim()}>
            {busy ? 'Adding…' : 'Add to the team'}
          </button>
        </div>
      </form>

      <Sheet
        open={Boolean(editing)}
        title={editing ? `Change ${nameOf(editing)}` : 'Change'}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <div className="stack">
            {editing.you ? (
              <p className="muted">
                This is you. You can’t change your own role or remove yourself; another super admin can.
              </p>
            ) : (
              <>
                <RolePicker value={nextRole} onChange={setNextRole} name="change-role" />
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={saving || nextRole === editing.role}
                  onClick={() => void saveRole(editing)}
                >
                  {saving ? 'Saving…' : 'Save role'}
                </button>
              </>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => ask('reset', editing)}>
              Reset 2-step login
            </button>
            {!editing.you && (
              <button type="button" className="btn btn-danger" onClick={() => ask('remove', editing)}>
                Remove from the team
              </button>
            )}
          </div>
        )}
      </Sheet>

      <Confirm
        open={Boolean(asking)}
        title={
          asking?.what === 'remove'
            ? `Remove ${asking.member.name || asking.member.email}?`
            : `Reset 2-step login for ${asking?.member.name || asking?.member.email || ''}?`
        }
        action={asking?.what === 'remove' ? 'Remove' : 'Reset'}
        onConfirm={confirmed}
        onClose={() => setAsking(null)}
      >
        {asking?.what === 'remove' ? (
          <p>They can’t open admin any more. What they did stays in the audit log.</p>
        ) : (
          <p>
            Use this for a lost phone. The next time they open admin they scan a new QR code with their
            authenticator app.
          </p>
        )}
      </Confirm>
    </section>
  )
}

function Switches() {
  const qc = useQueryClient()
  const toast = useToast()
  const flags = useQuery({
    queryKey: ['admin', 'flags'],
    queryFn: () => api<{ flags: Switch[] }>('/v1/admin/flags'),
  })
  const [turning, setTurning] = useState<Switch | null>(null)
  // The words stay put while the sheet closes.
  const [shown, setShown] = useState<Switch | null>(null)
  const open = (s: Switch) => {
    setShown(s)
    setTurning(s)
  }
  const to = shown?.enabled ? 'off' : 'on'

  async function turn() {
    if (!turning) return
    await api(`/v1/admin/flags/${turning.key}`, { method: 'PUT', json: { enabled: !turning.enabled } })
    toast(`“${turning.label}” is ${turning.enabled ? 'off' : 'on'}.`)
    await qc.invalidateQueries({ queryKey: ['admin'] })
  }

  return (
    <section className="stack" aria-labelledby="switches-title">
      <div>
        <h2 id="switches-title">Switches</h2>
        <p className="muted">A switch changes the product for everyone, straight away.</p>
      </div>
      {flags.isPending ? (
        <Loading />
      ) : flags.error ? (
        <ErrorState error={flags.error} retry={() => void flags.refetch()} />
      ) : (
        <ul className="switch-list">
          {flags.data.flags.map((s) => (
            <li key={s.key} className="card switch-row">
              <div className="switch-words">
                <strong>{s.label}</strong>
                <span className="small muted">{s.description}</span>
                <code className="small">{s.key}</code>
              </div>
              <div className="switch-state">
                <Pill tone={s.enabled ? 'live' : 'off'}>{s.enabled ? 'On' : 'Off'}</Pill>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label={`Turn ${s.enabled ? 'off' : 'on'}: ${s.label}`}
                  onClick={() => open(s)}
                >
                  Turn {s.enabled ? 'off' : 'on'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Confirm
        open={Boolean(turning)}
        title={`Turn ${to} “${shown?.label ?? ''}”?`}
        action={`Turn ${to}`}
        tone={to === 'off' ? 'danger' : 'primary'}
        onConfirm={turn}
        onClose={() => setTurning(null)}
      >
        <p>{shown?.description}</p>
        <p>This changes the product for everyone, straight away. It goes in the audit log with your name.</p>
      </Confirm>
    </section>
  )
}

/** The summary on top: the team, who still has no 2-step login, and the switches that are on. */
function TeamSums({ me }: { me: Me }) {
  const team = useQuery({
    queryKey: ['admin', 'staff'],
    queryFn: () => api<{ staff: StaffMember[] }>('/v1/admin/staff'),
    enabled: me.can['staff.manage'],
  })
  const flags = useQuery({
    queryKey: ['admin', 'flags'],
    queryFn: () => api<{ flags: Switch[] }>('/v1/admin/flags'),
    enabled: me.can['flags.manage'],
  })
  if (!team.data && !flags.data) return null
  const sum = teamSummary(team.data?.staff ?? [], flags.data?.flags ?? [])
  return (
    <section className="sum-row" aria-label="Team at a glance">
      {team.data && <Sum label="People on the team" value={String(sum.people)} />}
      {team.data && (
        <Sum
          label="No 2-step login yet"
          value={String(sum.noTwoStep)}
          sub={sum.noTwoStep ? 'They set it up at their first sign-in' : 'Everyone has it'}
          tone={sum.noTwoStep ? 'warn' : undefined}
        />
      )}
      {flags.data && <Sum label="Switches on" value={`${sum.switchesOn} of ${sum.switches}`} />}
    </section>
  )
}
