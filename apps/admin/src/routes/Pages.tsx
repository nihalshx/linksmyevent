import { OCCASION_LABELS, type Occasion } from '@linksmyevent/content'
import { Empty, ErrorState, Icon, Loading } from '@linksmyevent/ui'
import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { Ago, EventPill, Locked, Pill, SearchBox, Sum, useOpenParam, useSearch } from '../components/bits'
import { Confirm } from '../components/Confirm'
import { Drawer, Facts } from '../components/Drawer'
import { TakeDownConfirm } from '../components/TakeDown'
import { History } from '../components/History'
import { useAction, useEvent, useEvents, useOverview } from '../lib/queries'
import type { EventStatus, Me } from '../lib/types'
import { day, EVENT_STATUS, REPORT_REASONS, when } from '../lib/words'

const FILTERS: ('' | EventStatus)[] = ['', 'live', 'draft', 'unpublished', 'taken_down']

export default function Pages() {
  const me = useOutletContext<Me>()
  const [text, q, setText] = useSearch()
  const [params, setParams] = useSearchParams()
  const status = (FILTERS.find((f) => f && f === params.get('status')) ?? '') as '' | EventStatus
  const [open, setOpen] = useOpenParam()
  const { data, error, refetch, isPending, isFetching } = useEvents(q, status)
  const pages = useOverview().data?.pages
  const setStatus = (s: string) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      if (s) n.set('status', s)
      else n.delete('status')
      return n
    })

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Pages</h1>
          <p className="muted">
            Every event page. Open one to unpublish it, take it down or move it to someone else.
          </p>
        </div>
      </header>
      {pages && (
        <section className="sum-row" aria-label="Pages at a glance">
          <Sum
            label="Live"
            value={pages.live.toLocaleString('en-IN')}
            sub="Guests can open them"
            tone="money"
          />
          <Sum label="Drafts" value={pages.draft.toLocaleString('en-IN')} sub="Not shared yet" />
          <Sum
            label="Unpublished"
            value={pages.unpublished.toLocaleString('en-IN')}
            sub="Taken offline by the couple or a plan"
          />
          <Sum
            label="Taken down"
            value={pages.taken_down.toLocaleString('en-IN')}
            sub="By our team"
            tone={pages.taken_down ? 'warn' : undefined}
          />
        </section>
      )}
      <div className="toolbar">
        <SearchBox value={text} onChange={setText} label="Search by link, title or ID" />
        <div className="filter-chips" role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <button
              key={f || 'all'}
              type="button"
              className="chip chip-sm"
              aria-pressed={status === f}
              onClick={() => setStatus(f)}
            >
              {f ? EVENT_STATUS[f].label : 'All'}
            </button>
          ))}
        </div>
        {isFetching && !isPending && <span className="spinner spinner-sm" aria-label="Searching" />}
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : data.events.length === 0 ? (
        <Empty icon="search" title={q ? `No pages match “${q}”` : 'No pages here'} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Pages, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Page</th>
                <th scope="col">Owner</th>
                <th scope="col">Event date</th>
                <th scope="col">Made</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.events.map((e) => (
                <tr key={e.id} data-selected={open === e.id || undefined}>
                  <td>
                    <button type="button" className="row-open" onClick={() => setOpen(e.id)}>
                      <span className="cell-main">
                        <strong>{e.title}</strong>
                        <span className="muted small">{e.slug}</span>
                      </span>
                    </button>
                  </td>
                  <td data-label="Owner" className="truncate">
                    {e.ownerEmail}
                  </td>
                  <td data-label="Event date">{day(e.mainDate)}</td>
                  <td data-label="Made">
                    <Ago iso={e.createdAt} />
                  </td>
                  <td data-label="Status">
                    <EventPill status={e.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.events.length === 50 && (
            <p className="muted small table-note">Showing the newest 50. Search to find others.</p>
          )}
        </div>
      )}
      <PageDrawer id={open} me={me} onClose={() => setOpen(null)} />
    </div>
  )
}

type Ask = 'unpublish' | 'take_down' | 'restore' | 'transfer' | null

export function PageDrawer({
  id,
  me,
  onClose,
  reportId,
}: {
  id: string | null
  me: Me
  onClose: () => void
  reportId?: string
}) {
  const { data, error, refetch, isPending } = useEvent(id)
  const action = useAction()
  const [ask, setAsk] = useState<Ask>(null)
  const e = data?.event
  const openReports = data?.reports.filter((r) => r.status === 'open') ?? []
  const can = me.can

  return (
    <Drawer open={Boolean(id)} title={e?.title ?? 'Page'} onClose={onClose}>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : (
        e && (
          <div className="stack-lg">
            <div className="spread">
              <EventPill status={e.status} />
              {e.status === 'live' && (
                <a
                  className="btn btn-secondary btn-sm"
                  href={e.url}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <Icon name="external" />
                  Open page
                </a>
              )}
            </div>
            {e.status === 'taken_down' && (
              <div className="notice notice-danger" role="note">
                <Icon name="ban" size={20} />
                <p>
                  <strong>Taken down.</strong> Guests see “This page has been removed”, and the couple can’t
                  publish it again until it’s restored.
                </p>
              </div>
            )}
            <Facts
              items={[
                ['Link', <code key="slug">{e.slug}</code>],
                [
                  'Owner',
                  can['users.read'] ? (
                    <Link key="o" to={`/people?open=${e.ownerId}`}>
                      {e.ownerEmail}
                    </Link>
                  ) : (
                    e.ownerEmail
                  ),
                ],
                ['Event date', day(e.mainDate)],
                ['Occasion', OCCASION_LABELS[e.occasion as Occasion] ?? e.occasion.replace(/_/g, ' ')],
                ['Published', e.publishedAt ? when(e.publishedAt) : 'Never'],
                ['Design', e.publishedTemplateName ?? e.publishedTemplate ?? 'Not published yet'],
                ['ID', <code key="id">{e.id}</code>],
              ]}
            />

            <section className="stack">
              <h3>
                Reports {data.reports.length > 0 && <span className="muted">({data.reports.length})</span>}
              </h3>
              {data.reports.length === 0 ? (
                <p className="muted small">No guest has reported this page.</p>
              ) : (
                <ul className="timeline">
                  {data.reports.map((r) => (
                    <li key={r.id}>
                      <span className="row">
                        <strong>{r.source === 'auto' ? 'Automatic check' : REPORT_REASONS[r.reason]}</strong>
                        <Pill tone={r.status === 'open' ? 'warn' : 'off'}>
                          {r.status === 'open'
                            ? 'Open'
                            : r.status === 'actioned'
                              ? 'Dealt with'
                              : 'Dismissed'}
                        </Pill>
                      </span>
                      <span className="muted small">{when(r.createdAt)}</span>
                      {r.details &&
                        (r.source === 'auto' ? (
                          <span className="small">{r.details}</span>
                        ) : (
                          <q>{r.details}</q>
                        ))}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="stack">
              <h3>Actions</h3>
              <div className="actions">
                {e.status === 'live' && can['events.unpublish'] && (
                  <button type="button" className="btn btn-secondary" onClick={() => setAsk('unpublish')}>
                    <Icon name="eye" />
                    Unpublish
                  </button>
                )}
                {e.status !== 'taken_down' && can['events.take_down'] && (
                  <button type="button" className="btn btn-danger" onClick={() => setAsk('take_down')}>
                    <Icon name="ban" />
                    Take down
                  </button>
                )}
                {e.status === 'taken_down' && can['events.restore'] && (
                  <button type="button" className="btn btn-secondary" onClick={() => setAsk('restore')}>
                    <Icon name="undo" />
                    Restore
                  </button>
                )}
                {can['events.transfer'] && (
                  <button type="button" className="btn btn-secondary" onClick={() => setAsk('transfer')}>
                    <Icon name="swap" />
                    Move to another person
                  </button>
                )}
              </div>
              {!can['events.take_down'] && (
                <Locked>Only moderators and super admins can take pages down.</Locked>
              )}
            </section>

            {can['audit.read'] && <History entries={data.history} />}

            <Confirm
              open={ask === 'unpublish'}
              title="Unpublish this page?"
              action="Unpublish"
              reason={{}}
              onClose={() => setAsk(null)}
              onConfirm={(reason) =>
                action.mutateAsync({
                  path: `/v1/admin/events/${e.id}/unpublish`,
                  body: { reason },
                  done: 'Unpublished.',
                })
              }
            >
              The link stops working for guests. The couple keeps everything and can publish again. For pages
              that break the rules, take them down instead.
            </Confirm>
            <TakeDownConfirm
              open={ask === 'take_down'}
              eventId={e.id}
              title={e.title}
              report={(reportId ? data.reports.find((r) => r.id === reportId) : undefined) ?? openReports[0]}
              onClose={() => setAsk(null)}
            >
              Guests see “This page has been removed” within a minute, and the couple can’t publish it again.
              {openReports.length > 0 &&
                ` The ${openReports.length} open report${openReports.length === 1 ? '' : 's'} will be marked as dealt with.`}
            </TakeDownConfirm>
            <Confirm
              open={ask === 'restore'}
              title="Restore this page?"
              action="Restore"
              tone="primary"
              onClose={() => setAsk(null)}
              onConfirm={() =>
                action.mutateAsync({
                  path: `/v1/admin/events/${e.id}/restore`,
                  done: (r) =>
                    r.emailed === false
                      ? 'Restored, but the email to the couple didn’t send. Please write to them.'
                      : 'Restored. We emailed the couple.',
                })
              }
            >
              {e.publishedAt
                ? 'The page goes live again at the same link.'
                : 'The couple can change and publish the page again.'}
            </Confirm>
            <Confirm
              open={ask === 'transfer'}
              title="Move this page to another person"
              action="Move page"
              tone="primary"
              input={{
                label: 'Their email',
                type: 'email',
                placeholder: 'name@example.com',
                hint: 'They must have signed in once. Photos, guests and replies move with the page.',
              }}
              onClose={() => setAsk(null)}
              onConfirm={(email) =>
                action.mutateAsync({
                  path: `/v1/admin/events/${e.id}/transfer`,
                  body: { email },
                  done: `Moved to ${email}.`,
                })
              }
            >
              Use this when a couple signed up with the wrong email. {e.ownerEmail} loses access.
            </Confirm>
          </div>
        )
      )}
    </Drawer>
  )
}
