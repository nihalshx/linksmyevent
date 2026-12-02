import { Empty, ErrorState, Loading, useToast } from '@linksmyevent/ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { Ago, Locked, Pill } from '../components/bits'
import { Confirm } from '../components/Confirm'
import { api } from '../lib/api'
import type { Me } from '../lib/types'

/** Couples' own web addresses (build roadmap Part 6, board AdminDomains). */
type DomainStatus = 'active' | 'pending' | 'failed'
interface DomainRow {
  id: string
  hostname: string
  recordName: string
  target: string
  status: DomainStatus
  error: string | null
  checkedAt: string | null
  event: { id: string; title: string; slug: string }
}

const STATUS: Record<DomainStatus, { label: string; tone: string }> = {
  active: { label: 'Live', tone: 'live' },
  pending: { label: 'Waiting for a record', tone: 'warn' },
  failed: { label: 'Needs help', tone: 'danger' },
}

export default function Domains() {
  const me = useOutletContext<Me>()
  const qc = useQueryClient()
  const toast = useToast()
  const [removing, setRemoving] = useState<DomainRow | null>(null)
  const { data, error, refetch, isPending } = useQuery({
    queryKey: ['admin', 'domains'],
    queryFn: () =>
      api<{ counts: Record<DomainStatus, number>; domains: DomainRow[] }>('/v1/admin/domains'),
    enabled: me.can['domains.read'],
  })
  const check = useMutation({
    mutationFn: (id: string) =>
      api<{ domain: DomainRow }>(`/v1/admin/domains/${id}/check`, { method: 'POST', json: {} }),
    onSuccess: async ({ domain }) => {
      toast(`${domain.hostname}: ${STATUS[domain.status].label}`)
      await qc.invalidateQueries({ queryKey: ['admin', 'domains'] })
    },
    onError: (err) => toast(err instanceof Error ? err.message : 'That didn’t work.', 'error'),
  })

  if (!me.can['domains.read']) return <Locked>Domains are for support and the super admin.</Locked>
  const canAct = me.can['domains.action']

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Domains</h1>
          <p className="muted">Couples’ own web addresses. We check each one every few minutes.</p>
        </div>
      </header>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : (
        <>
          <section className="stats" aria-label="Addresses">
            {(['active', 'pending', 'failed'] as const).map((s) => (
              <div key={s} className="stat">
                <span className="stat-label">{STATUS[s].label}</span>
                <strong className="stat-value">{data.counts[s].toLocaleString('en-IN')}</strong>
              </div>
            ))}
          </section>
          {data.domains.length === 0 ? (
            <Empty icon="page" title="No own addresses yet" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">Own addresses, oldest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Address</th>
                    <th scope="col">Page</th>
                    <th scope="col">Status</th>
                    <th scope="col">Checked</th>
                    {canAct && (
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.domains.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <span className="cell-main">
                          <strong>{d.hostname}</strong>
                          {d.error && <span className="muted small">{d.error}</span>}
                        </span>
                      </td>
                      <td data-label="Page">
                        {me.can['events.read'] ? (
                          <Link to={`/pages?open=${d.event.id}`}>{d.event.title}</Link>
                        ) : (
                          d.event.title
                        )}
                        <span className="muted small"> · {d.event.slug}</span>
                      </td>
                      <td data-label="Status">
                        <Pill tone={STATUS[d.status].tone}>{STATUS[d.status].label}</Pill>
                      </td>
                      <td data-label="Checked">
                        <Ago iso={d.checkedAt} />
                      </td>
                      {canAct && (
                        <td className="actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={check.isPending && check.variables === d.id}
                            onClick={() => check.mutate(d.id)}
                          >
                            Check again
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setRemoving(d)}
                          >
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small">
            “Needs help”: the couple can see the exact record to fix on their Own domain screen.
          </p>
        </>
      )}
      <Confirm
        open={removing !== null}
        title={`Remove ${removing?.hostname ?? ''}?`}
        action="Remove address"
        onConfirm={async () => {
          await api(`/v1/admin/domains/${removing!.id}`, { method: 'DELETE' })
          toast(`${removing!.hostname} removed`)
          await qc.invalidateQueries({ queryKey: ['admin', 'domains'] })
        }}
        onClose={() => setRemoving(null)}
      >
        <p>
          The address stops opening the page. The couple’s linksmyevent.com link keeps working, and they
          can add the address again.
        </p>
      </Confirm>
    </div>
  )
}
