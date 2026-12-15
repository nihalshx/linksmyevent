import { Icon } from '@linksmyevent/ui'
import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import type { EventStatus, Role } from '../lib/types'
import { ago, EVENT_STATUS, initials, ROLE_LABELS, when } from '../lib/words'

export function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

export const EventPill = ({ status }: { status: EventStatus }) => (
  <Pill tone={EVENT_STATUS[status].tone}>{EVENT_STATUS[status].label}</Pill>
)

export function PersonPill({
  suspendedAt,
  staffRole,
}: {
  suspendedAt: string | null
  staffRole: Role | null
}) {
  if (suspendedAt) return <Pill tone="danger">Suspended</Pill>
  if (staffRole) return <Pill tone="staff">{ROLE_LABELS[staffRole]}</Pill>
  return <Pill tone="live">Active</Pill>
}

export function Avatar({ name, email }: { name: string | null; email: string }) {
  return (
    <span className="avatar" aria-hidden="true">
      {initials(name, email)}
    </span>
  )
}

/** "3 hours ago", with the exact time on hover and for screen readers. */
export function Ago({ iso }: { iso: string | null }) {
  if (!iso) return <span className="muted">Never</span>
  return (
    <time dateTime={iso} title={when(iso)}>
      {ago(iso)}
    </time>
  )
}

/** Shown in place of a button the staff member's role can't use. */
export function Locked({ children }: { children: ReactNode }) {
  return (
    <p className="locked">
      <Icon name="lock" size={18} />
      {children}
    </p>
  )
}

/** A search box that keeps its words in the address (?q=), so a search can be shared or reloaded. */
export function useSearch(): [string, string, (v: string) => void] {
  const [params, setParams] = useSearchParams()
  const fromUrl = params.get('q') ?? ''
  const [text, setText] = useState(fromUrl)
  useEffect(() => {
    if (text === fromUrl) return
    const t = setTimeout(() => {
      setParams(
        (p) => {
          const n = new URLSearchParams(p)
          if (text.trim()) n.set('q', text.trim())
          else n.delete('q')
          return n
        },
        { replace: true },
      )
    }, 250)
    return () => clearTimeout(t)
  }, [text, fromUrl, setParams])
  return [text, fromUrl, setText]
}

export function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (v: string) => void
  label: string
}) {
  return (
    <label className="search">
      <Icon name="search" size={20} />
      <span className="sr-only">{label}</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} />
    </label>
  )
}

/** Which row's drawer is open (?open=<id>), so a link can point straight at a person or page. */
export function useOpenParam(): [string | null, (id: string | null) => void] {
  const [params, setParams] = useSearchParams()
  const open = params.get('open')
  const set = (id: string | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      if (id) n.set('open', id)
      else n.delete('open')
      return n
    })
  return [open, set]
}

/** One number in the summary row on top of a list screen (the new look, 15 Dec 2026). */
export function Sum({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: string
  sub?: ReactNode
  tone?: 'warn' | 'money'
}) {
  return (
    <div className={`stat${tone ? ` stat-${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  )
}
