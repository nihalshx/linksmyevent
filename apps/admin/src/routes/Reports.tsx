import { Empty, ErrorState, Icon, Loading } from '@linksmyevent/ui'
import { useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router'
import { Ago, EventPill, Locked, Pill, useOpenParam } from '../components/bits'
import { Confirm } from '../components/Confirm'
import { useAction, useReports } from '../lib/queries'
import type { Me, ReportRow, ReportStatus } from '../lib/types'
import { REPORT_REASONS } from '../lib/words'
import { PageDrawer } from './Pages'

const TABS: [ReportStatus, string][] = [
  ['open', 'Open'],
  ['actioned', 'Dealt with'],
  ['dismissed', 'Dismissed'],
]

/** Guests' reports (task 1.21 Moderation). Scam pages first: take down fast, explain later. */
export default function Reports() {
  const me = useOutletContext<Me>()
  const [params, setParams] = useSearchParams()
  const status = TABS.find(([s]) => s === params.get('status'))?.[0] ?? 'open'
  const { data, error, refetch, isPending } = useReports(status)
  const [page, setPage] = useState<{ eventId: string; reportId: string } | null>(null)
  const [highlight] = useOpenParam()

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Reports</h1>
          <p className="muted">
            Guests report pages from the “Report this page” link. Look at the page, then take it down or
            dismiss the report.
          </p>
        </div>
      </header>
      <div className="tabs" role="tablist" aria-label="Reports">
        {TABS.map(([s, label]) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            className="tab-btn"
            onClick={() => setParams(s === 'open' ? {} : { status: s })}
          >
            {label}
            {s === 'open' && status === 'open' && data && data.reports.length > 0 && (
              <span className="count">{data.reports.length}</span>
            )}
          </button>
        ))}
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : data.reports.length === 0 ? (
        <Empty
          icon={status === 'open' ? 'check' : 'flag'}
          title={status === 'open' ? 'No open reports' : 'Nothing here yet'}
        >
          {status === 'open' && <p>When a guest reports a page, it shows up here.</p>}
        </Empty>
      ) : (
        <ul className="report-list">
          {data.reports.map((r) => (
            <ReportCard
              key={r.id}
              report={r}
              me={me}
              highlight={highlight === r.id}
              onLook={() => setPage({ eventId: r.eventId, reportId: r.id })}
            />
          ))}
        </ul>
      )}
      {!me.can['reports.action'] && <Locked>Your role can read reports. Moderators take pages down.</Locked>}
      <PageDrawer
        id={page?.eventId ?? null}
        reportId={page?.reportId}
        me={me}
        onClose={() => setPage(null)}
      />
    </div>
  )
}

function ReportCard({
  report: r,
  me,
  highlight,
  onLook,
}: {
  report: ReportRow
  me: Me
  highlight: boolean
  onLook: () => void
}) {
  const action = useAction()
  const [ask, setAsk] = useState<'take_down' | 'dismiss' | null>(null)
  const canAct = me.can['reports.action'] && r.status === 'open'
  return (
    <li className="card report" data-highlight={highlight || undefined}>
      <div className="spread report-top">
        <Pill tone={r.reason === 'scam' || r.reason === 'harmful' ? 'danger' : 'warn'}>
          {REPORT_REASONS[r.reason]}
        </Pill>
        <span className="muted small">
          <Ago iso={r.createdAt} />
        </span>
      </div>
      <div>
        <h3>{r.title}</h3>
        <p className="muted small">
          {r.slug} · <EventPill status={r.eventStatus} />
        </p>
      </div>
      {r.details ? (
        <blockquote>{r.details}</blockquote>
      ) : (
        <p className="muted small">The guest didn’t add details.</p>
      )}
      <div className="actions">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onLook}>
          <Icon name="eye" />
          Look at page
        </button>
        {canAct && r.eventStatus !== 'taken_down' && (
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setAsk('take_down')}>
            <Icon name="ban" />
            Take down
          </button>
        )}
        {canAct && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsk('dismiss')}>
            Dismiss
          </button>
        )}
      </div>
      <Confirm
        open={ask === 'take_down'}
        title={`Take down “${r.title}”?`}
        action="Take down"
        reason={{ initial: `Report: ${REPORT_REASONS[r.reason]}` }}
        onClose={() => setAsk(null)}
        onConfirm={(reason) =>
          action.mutateAsync({
            path: `/v1/admin/events/${r.eventId}/take-down`,
            body: { reason, reportId: r.id },
            done: 'Taken down. The report is marked as dealt with.',
          })
        }
      >
        Guests see “This page has been removed” within a minute, and the couple can’t publish it again. You
        can restore it from Pages.
      </Confirm>
      <Confirm
        open={ask === 'dismiss'}
        title="Dismiss this report?"
        action="Dismiss"
        tone="primary"
        onClose={() => setAsk(null)}
        onConfirm={() =>
          action.mutateAsync({
            path: `/v1/admin/reports/${r.id}/dismiss`,
            done: 'Report dismissed. The page stays up.',
          })
        }
      >
        The page stays up. Use this when the page is fine.
      </Confirm>
    </li>
  )
}
