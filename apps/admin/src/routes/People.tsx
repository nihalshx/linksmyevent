import { Empty, ErrorState, Icon, Loading, Sheet, useToast } from '@linksmyevent/ui'
import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import {
  Ago,
  Avatar,
  EventPill,
  Locked,
  PersonPill,
  Pill,
  SearchBox,
  Sum,
  useOpenParam,
  useSearch,
} from '../components/bits'
import { Confirm } from '../components/Confirm'
import { Drawer, Facts } from '../components/Drawer'
import { History } from '../components/History'
import { useAction, useOverview, useUser, useUsers, useViewAs } from '../lib/queries'
import type { Me } from '../lib/types'
import DesignTeam from './DesignTeam'
import { day, plural, ROLE_LABELS, when } from '../lib/words'

/** People: couples, and the design team for the super admin (build roadmap Part 8, board StudioTeam). */
export default function People() {
  const me = useOutletContext<Me>()
  const [params, setParams] = useSearchParams()
  const tab = me.can['team.manage'] && params.get('tab') === 'team' ? 'team' : 'couples'
  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>People</h1>
          <p className="muted">
            {tab === 'team'
              ? 'The design team: designers and lead reviewers.'
              : 'Everyone who has signed in. Open a person to see their pages or suspend them.'}
          </p>
        </div>
      </header>
      {me.can['team.manage'] && (
        <div className="tabs" role="tablist" aria-label="People">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'couples'}
            onClick={() => setParams({})}
          >
            Couples
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'team'}
            onClick={() => setParams({ tab: 'team' })}
          >
            Design team
          </button>
        </div>
      )}
      {tab === 'team' ? <DesignTeam /> : <Couples me={me} />}
    </div>
  )
}

function Couples({ me }: { me: Me }) {
  const [text, q, setText] = useSearch()
  const [open, setOpen] = useOpenParam()
  const [plan, setPlan] = useState<'' | 'free' | 'plus' | 'pro'>('')
  const { data, error, refetch, isPending, isFetching } = useUsers(q, plan)
  const overview = useOverview()
  const plans = overview.data?.plans
  const count = (id: 'free' | 'plus' | 'pro') => (plans ? ` ${plans[id].toLocaleString('en-IN')}` : '')

  return (
    <div className="stack-lg">
      {plans && (
        <section className="sum-row" aria-label="People at a glance">
          <Sum
            label="Accounts"
            value={(plans.free + plans.plus + plans.pro).toLocaleString('en-IN')}
            sub={`${overview.data!.stats.usersToday} joined today`}
          />
          <Sum
            label="On Free"
            value={plans.free.toLocaleString('en-IN')}
            sub={plans.freePausing ? `${plans.freePausing} pause this week` : 'None pauses this week'}
            tone={plans.freePausing ? 'warn' : undefined}
          />
          <Sum label="On Plus" value={plans.plus.toLocaleString('en-IN')} tone="money" />
          <Sum label="On Pro" value={plans.pro.toLocaleString('en-IN')} />
          <Sum
            label="Plans ending soon"
            value={plans.endingSoon.toLocaleString('en-IN')}
            sub="In the next 30 days"
          />
        </section>
      )}
      <div className="toolbar">
        <SearchBox value={text} onChange={setText} label="Search by name, email or ID" />
        <div className="filter-chips" role="group" aria-label="Show">
          {(
            [
              ['', 'Everyone'],
              ['free', `Free${count('free')}`],
              ['plus', `Plus${count('plus')}`],
              ['pro', `Pro${count('pro')}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id || 'all'}
              type="button"
              className="chip chip-sm"
              aria-pressed={plan === id}
              onClick={() => setPlan(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {isFetching && !isPending && <span className="spinner spinner-sm" aria-label="Searching" />}
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : data.users.length === 0 ? (
        <Empty
          icon="search"
          title={q ? `Nobody matches “${q}”` : plan ? 'Nobody on this plan' : 'Nobody yet'}
        >
          {q && <p>Try part of the email, or the full ID (usr_…).</p>}
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">People, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Plan</th>
                <th scope="col">Joined</th>
                <th scope="col">Last sign-in</th>
                <th scope="col">Pages</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.id} data-selected={open === u.id || undefined}>
                  <td>
                    <button type="button" className="row-open" onClick={() => setOpen(u.id)}>
                      <Avatar name={u.name} email={u.email} />
                      <span className="cell-main">
                        <strong>{u.name || u.email.split('@')[0]}</strong>
                        <span className="muted small">{u.email}</span>
                      </span>
                    </button>
                  </td>
                  <td data-label="Plan">
                    <Pill tone={u.plan === 'pro' ? 'staff' : u.plan === 'plus' ? 'waiting' : 'off'}>
                      {u.plan === 'pro' ? 'Pro' : u.plan === 'plus' ? 'Plus' : 'Free'}
                    </Pill>
                  </td>
                  <td data-label="Joined">
                    <Ago iso={u.createdAt} />
                  </td>
                  <td data-label="Last sign-in">
                    <Ago iso={u.lastLoginAt} />
                  </td>
                  <td data-label="Pages" className="num">
                    {u.events}
                  </td>
                  <td data-label="Status">
                    <PersonPill suspendedAt={u.suspendedAt} staffRole={u.staffRole} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.users.length === 50 && (
            <p className="muted small table-note">Showing the newest 50. Search to find someone else.</p>
          )}
        </div>
      )}
      <PersonDrawer id={open} me={me} onClose={() => setOpen(null)} />
    </div>
  )
}

function PersonDrawer({ id, me, onClose }: { id: string | null; me: Me; onClose: () => void }) {
  const { data, error, refetch, isPending } = useUser(id)
  const action = useAction()
  const toast = useToast()
  const [ask, setAsk] = useState<'suspend' | 'restore' | null>(null)
  const [viewing, setViewing] = useState(false)
  const u = data?.user
  const isMe = u?.id === me.user.id

  return (
    <Drawer open={Boolean(id)} title={u ? u.name || u.email : 'Person'} onClose={onClose}>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : (
        u && (
          <div className="stack-lg">
            <div className="who-head">
              <Avatar name={u.name} email={u.email} />
              <div className="grow">
                <strong className="who-email">{u.email}</strong>
                <PersonPill suspendedAt={u.suspendedAt} staffRole={u.staffRole} />
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Copy email"
                onClick={() => navigator.clipboard.writeText(u.email).then(() => toast('Email copied.'))}
              >
                <Icon name="copy" />
              </button>
            </div>

            {u.suspendedAt && (
              <div className="notice notice-danger" role="note">
                <Icon name="ban" size={20} />
                <p>
                  <strong>Suspended {day(u.suspendedAt)}.</strong> {u.suspendedReason}
                </p>
              </div>
            )}

            <Facts
              items={[
                ['Joined', when(u.createdAt)],
                ['Last sign-in', u.lastLoginAt ? when(u.lastLoginAt) : 'Never'],
                ['Team role', u.staffRole ? ROLE_LABELS[u.staffRole] : 'Not on the team'],
                ['ID', <code key="id">{u.id}</code>],
              ]}
            />

            <section className="stack">
              <h3>Pages</h3>
              {data.events.length === 0 ? (
                <p className="muted">No pages yet.</p>
              ) : (
                <ul className="list list-card">
                  {data.events.map((e) => (
                    <li key={e.id}>
                      <Link to={`/pages?open=${e.id}`} className="list-row">
                        <span className="grow">
                          <strong>{e.title}</strong>
                          <span className="muted small">
                            {e.slug} · {day(e.mainDate)} · {e.role === 'owner' ? 'Owner' : 'Co-editor'}
                          </span>
                        </span>
                        <EventPill status={e.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="stack">
              <h3>Actions</h3>
              <div className="actions">
                {me.can['users.view_as'] ? (
                  <button type="button" className="btn btn-secondary" onClick={() => setViewing(true)}>
                    <Icon name="eye" />
                    See what they see
                  </button>
                ) : null}
                {me.can['users.suspend'] && !isMe ? (
                  u.suspendedAt ? (
                    <button type="button" className="btn btn-secondary" onClick={() => setAsk('restore')}>
                      <Icon name="undo" />
                      Restore
                    </button>
                  ) : (
                    <button type="button" className="btn btn-danger" onClick={() => setAsk('suspend')}>
                      <Icon name="ban" />
                      Suspend
                    </button>
                  )
                ) : null}
              </div>
              {!me.can['users.suspend'] && <Locked>Your role can look but not suspend people.</Locked>}
              {isMe && <Locked>You can’t suspend yourself.</Locked>}
            </section>

            {me.can['audit.read'] && <History entries={data.history} />}

            <Confirm
              open={ask === 'suspend'}
              title={`Suspend ${u.name || u.email}?`}
              action="Suspend"
              reason={{}}
              onClose={() => setAsk(null)}
              onConfirm={(reason) =>
                action.mutateAsync({
                  path: `/v1/admin/users/${u.id}/suspend`,
                  body: { reason },
                  done: 'Suspended. They’re signed out everywhere.',
                })
              }
            >
              They’re signed out on every device and can’t sign in again. Their pages stay as they are; take a
              page down separately if it breaks the rules.
            </Confirm>
            <Confirm
              open={ask === 'restore'}
              title={`Restore ${u.name || u.email}?`}
              action="Restore"
              tone="primary"
              onClose={() => setAsk(null)}
              onConfirm={() =>
                action.mutateAsync({
                  path: `/v1/admin/users/${u.id}/restore`,
                  done: 'Restored. They can sign in again.',
                })
              }
            >
              They can sign in and change their pages again.
            </Confirm>
            {viewing && <ViewAsSheet id={u.id} onClose={() => setViewing(false)} />}
          </div>
        )
      )}
    </Drawer>
  )
}

/** Read-only: what this person sees in the couple app. Opening it is written to the audit log. */
function ViewAsSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error, isPending } = useViewAs(id)
  return (
    <Sheet open title="What they see" onClose={onClose}>
      <div className="notice" role="note">
        <Icon name="eye" size={20} />
        <p>Read-only. You can’t change anything here. This look is saved in the audit log.</p>
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} />
      ) : data.events.length === 0 ? (
        <p className="muted">They haven’t made a page yet, so they see the steps to make one.</p>
      ) : (
        <div className="stack">
          {data.events.map((e) => (
            <article key={e.id} className="card view-card">
              <div className="spread">
                <div>
                  <h3>{e.title}</h3>
                  <p className="muted small">
                    {e.slug} · design: {e.template}
                  </p>
                </div>
                <EventPill status={e.status} />
              </div>
              <div className="mini-stats">
                <span>
                  <strong>{e.replies.coming}</strong> coming
                </span>
                <span>
                  <strong>{e.replies.replies}</strong> replies
                </span>
                <span>
                  <strong>{e.guests}</strong> guests
                </span>
                <span>
                  <strong>{e.photos}</strong> photos
                </span>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                <span className="label">Functions</span>
                {e.functions.length === 0 ? (
                  <p className="muted small">None yet.</p>
                ) : (
                  <ul className="fn-list">
                    {e.functions.map((f, i) => (
                      <li key={i}>
                        <strong>{f.name}</strong>
                        <span className="muted small">
                          {when(f.startsAt)}
                          {f.venueName ? ` · ${f.venueName}` : ''}
                          {f.hasMap ? '' : ' · no map'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="muted small">
                Sections on: {plural(e.sections.filter((s) => s.enabled).length, 'section')} of{' '}
                {e.sections.length}
              </p>
            </article>
          ))}
        </div>
      )}
    </Sheet>
  )
}
