import { ErrorState, Loading } from '@linksmyevent/ui'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent } from '../lib/queries'

/**
 * Page stats (board PageStats; plan 2026-12-02-page-features): visits, people and the reply rate, per day
 * and by where visitors came from. Counted without cookies or names.
 */
interface Stats {
  available: boolean
  visits: number
  people: number
  /** fromPage: replies from people who are not on the guest list. */
  replied: { replied: number; invited: number; fromPage: number }
  perDay: { day: string; visits: number }[]
  sources: { source: string; visits: number }[]
}

const RANGES = [
  { id: '7', label: '7 days' },
  { id: '14', label: '14 days' },
  { id: 'all', label: 'All time' },
] as const

const SOURCE_NAMES: Record<string, string> = {
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  facebook: 'Facebook',
  other: 'Other websites',
  direct: 'Direct',
}

const fmt = (n: number) => n.toLocaleString('en-IN')
const dayName = (day: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T12:00:00Z`),
  )

function Bars({ rows, label }: { rows: { name: string; value: number }[]; label: string }) {
  const top = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="stats-bars" aria-label={label}>
      {rows.map((r) => (
        <li key={r.name}>
          <span className="stats-bar-name">{r.name}</span>
          <span className="stats-bar-track" aria-hidden="true">
            <span className="stats-bar" style={{ width: `${(r.value / top) * 100}%` }} />
          </span>
          <span className="stats-bar-value">{fmt(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}

export default function Stats() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('7')
  const [table, setTable] = useState(false)
  const stats = useQuery({
    queryKey: ['stats', id, range],
    queryFn: () => api<Stats>(`/v1/events/${id}/stats?days=${range}`),
    enabled: Boolean(id),
    staleTime: 60_000,
  })

  if (event.isLoading || stats.isLoading) return <Loading />
  if (!event.data || !stats.data)
    return <ErrorState error={event.error ?? stats.error} retry={() => void stats.refetch()} />
  const s = stats.data
  const rate = s.replied.invited ? `${Math.round((s.replied.replied / s.replied.invited) * 100)}%` : '—'

  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Page stats</h1>
        <p className="muted">{event.data.title}</p>
      </div>
      <div className="row-wrap" role="group" aria-label="How far back">
        {RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            className="chip"
            aria-pressed={range === r.id}
            onClick={() => setRange(r.id)}
          >
            {r.label}
          </button>
        ))}
      </div>
      <ul className="stats-tiles">
        <li>
          <strong>{s.available ? fmt(s.visits) : '—'}</strong>
          <span>Visits</span>
        </li>
        <li>
          <strong>{s.available ? fmt(s.people) : '—'}</strong>
          <span>People</span>
          <span className="xs muted">on different phones</span>
        </li>
        {s.replied.invited > 0 ? (
          <li>
            <strong>{rate}</strong>
            <span>Replied</span>
            <span className="xs muted">of your guest list</span>
          </li>
        ) : (
          <li>
            <strong>{fmt(s.replied.fromPage ?? 0)}</strong>
            <span>Replies</span>
            <span className="xs muted">from your page</span>
          </li>
        )}
      </ul>
      {!s.available ? (
        <p className="card settings-group muted">
          Visit counts will show here soon. Your replies already show above.
        </p>
      ) : (
        <>
          <section className="card settings-group" aria-labelledby="stats-days">
            <div className="spread">
              <h2 id="stats-days">Visits per day</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTable(!table)}>
                {table ? 'See as bars' : 'See as a table'}
              </button>
            </div>
            {s.perDay.length === 0 ? (
              <p className="muted">No visits yet. Share your link and they will show here.</p>
            ) : table ? (
              <table className="stats-table">
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Visits</th>
                  </tr>
                </thead>
                <tbody>
                  {s.perDay.map((d) => (
                    <tr key={d.day}>
                      <td>{dayName(d.day)}</td>
                      <td>{fmt(d.visits)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Bars
                label="Visits per day"
                rows={s.perDay.map((d) => ({ name: dayName(d.day), value: d.visits }))}
              />
            )}
          </section>
          <section className="card settings-group" aria-labelledby="stats-from">
            <h2 id="stats-from">Where visitors came from</h2>
            {s.sources.length === 0 ? (
              <p className="muted">No visits yet.</p>
            ) : (
              <Bars
                label="Where visitors came from"
                rows={s.sources.map((r) => ({ name: SOURCE_NAMES[r.source] ?? r.source, value: r.visits }))}
              />
            )}
          </section>
        </>
      )}
      <p className="small muted">
        We count visits without cookies and without names. Nobody’s visit is linked to them.
      </p>
    </div>
  )
}
