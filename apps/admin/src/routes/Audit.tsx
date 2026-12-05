import { Empty, ErrorState, Loading } from '@linksmyevent/ui'
import { Link, useSearchParams } from 'react-router'
import { Ago } from '../components/bits'
import { useAudit } from '../lib/queries'
import type { AuditEntry } from '../lib/types'
import type { Role } from '../lib/types'
import { actionLabel, ROLE_LABELS, when } from '../lib/words'

const FILTERS: [string, string][] = [
  ['', 'Everything'],
  ['user', 'People'],
  ['event', 'Pages'],
  ['report', 'Reports'],
  ['template', 'Designs'],
  ['staff', 'Team'],
  ['flag', 'Switches'],
  ['payment', 'Refunds'],
  ['workspace', 'Plans given'],
  ['coupon', 'Coupons'],
  ['offer', 'Offers'],
  ['site', 'Website'],
]

function Target({ e }: { e: AuditEntry }) {
  const label = e.targetLabel ?? e.targetId
  if (e.targetType === 'user') return <Link to={`/people?open=${e.targetId}`}>{label}</Link>
  if (e.targetType === 'event') return <Link to={`/pages?open=${e.targetId}`}>{label}</Link>
  return <code>{label}</code>
}

function Details({ e }: { e: AuditEntry }) {
  const d = e.details
  if (typeof d.reason === 'string') return <q>{d.reason}</q>
  if (typeof d.version === 'string') return <span>Version {d.version}</span>
  if (e.action === 'event.transfer') return <span>To {String(d.toUser)}</span>
  if (e.targetType === 'staff' && typeof d.role === 'string')
    return <span>{ROLE_LABELS[d.role as Role] ?? d.role}</span>
  return <span className="muted">—</span>
}

/** Every staff action, newest first (task 1.20). Nothing here can be changed or deleted. */
export default function Audit() {
  const [params, setParams] = useSearchParams()
  const type = FILTERS.find(([t]) => t === params.get('type'))?.[0] ?? ''
  const { data, error, refetch, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } = useAudit(type)
  const entries = data?.pages.flatMap((p) => p.entries) ?? []

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Audit log</h1>
          <p className="muted">Everything the team did, newest first. It can’t be changed or deleted.</p>
        </div>
      </header>
      <div className="filter-chips" role="group" aria-label="Show">
        {FILTERS.map(([t, label]) => (
          <button
            key={t || 'all'}
            type="button"
            className="chip chip-sm"
            aria-pressed={type === t}
            onClick={() => setParams(t ? { type: t } : {})}
          >
            {label}
          </button>
        ))}
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : entries.length === 0 ? (
        <Empty icon="log" title="Nothing yet" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Audit log, newest first</caption>
            <thead>
              <tr>
                <th scope="col">What</th>
                <th scope="col">Who</th>
                <th scope="col">When</th>
                <th scope="col">On</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td>
                    <strong>{actionLabel(e.action)}</strong>
                  </td>
                  <td data-label="Who" className="truncate">
                    {e.staffEmail}
                  </td>
                  <td data-label="When" className="nowrap" title={when(e.createdAt)}>
                    <Ago iso={e.createdAt} />
                  </td>
                  <td data-label="On" className="truncate">
                    <Target e={e} />
                  </td>
                  <td data-label="Note" className="note-cell">
                    <Details e={e} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {hasNextPage && (
            <button
              type="button"
              className="btn btn-secondary table-more"
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              {isFetchingNextPage ? 'Loading…' : 'Show older entries'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
