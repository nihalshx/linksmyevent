import { ErrorState, Icon, Loading } from '@linksmyevent/ui'
import { Link, useOutletContext } from 'react-router'
import { Ago, Avatar, PersonPill, Pill } from '../components/bits'
import { OpsStatus } from '../components/OpsStatus'
import { useOverview } from '../lib/queries'
import type { Me } from '../lib/types'
import { REPORT_REASONS } from '../lib/words'

function greeting(now = new Date()) {
  const h = Number(now.toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function Stat({
  label,
  value,
  sub,
  to,
  tone,
}: {
  label: string
  value: number
  sub?: string
  to?: string
  tone?: 'warn'
}) {
  const body = (
    <>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value.toLocaleString('en-IN')}</strong>
      {sub && <span className="stat-sub">{sub}</span>}
    </>
  )
  const cls = `stat${tone ? ` stat-${tone}` : ''}`
  return to ? (
    <Link to={to} className={`${cls} stat-link`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export default function Overview() {
  const me = useOutletContext<Me>()
  const { data, error, refetch, isPending } = useOverview()
  if (isPending) return <Loading />
  if (error) return <ErrorState error={error} retry={refetch} />
  const { stats, recentUsers, openReports } = data
  const first = (me.user.name || me.user.email.split('@')[0] || '').split(' ')[0]
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  })

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <p className="eyebrow">{today}</p>
          <h1>
            {greeting()}, <span className="accent">{first}</span>
          </h1>
        </div>
      </header>

      <section className="stats" aria-label="Numbers">
        <Stat
          label="People"
          value={stats.users}
          sub={`+${stats.usersThisWeek.toLocaleString('en-IN')} this week`}
          to={me.can['users.read'] ? '/people' : undefined}
        />
        <Stat
          label="Live pages"
          value={stats.liveEvents}
          to={me.can['events.read'] ? '/pages?status=live' : undefined}
        />
        <Stat
          label="Replies"
          value={stats.rsvps}
          sub={`+${stats.rsvpsThisWeek.toLocaleString('en-IN')} this week`}
        />
        <Stat
          label="Open reports"
          value={stats.openReports}
          sub={stats.openReports ? 'Waiting for the team' : 'All clear'}
          to={me.can['reports.read'] ? '/reports' : undefined}
          tone={stats.openReports ? 'warn' : undefined}
        />
      </section>

      <OpsStatus ops={data.ops} />

      <div className="split">
        <section className="panel" aria-labelledby="attention">
          <div className="panel-head">
            <h2 id="attention">Needs attention</h2>
            {me.can['reports.read'] && openReports.length > 0 && (
              <Link to="/reports" className="link-btn">
                All reports
              </Link>
            )}
          </div>
          <ul className="list">
            {stats.templatesInReview > 0 && me.can['templates.read'] && (
              <li>
                <Link to="/designs" className="list-row">
                  <span className="row-icon">
                    <Icon name="designs" size={20} />
                  </span>
                  <span className="grow">
                    <strong>
                      {stats.templatesInReview} design{stats.templatesInReview === 1 ? '' : 's'} waiting for
                      review
                    </strong>
                    <span className="muted small">Check and publish them for couples</span>
                  </span>
                  <Icon name="next" size={20} />
                </Link>
              </li>
            )}
            {stats.newFeedback > 0 && me.can['feedback.read'] && (
              <li>
                <Link to="/feedback" className="list-row">
                  <span className="row-icon">
                    <Icon name="star" size={20} />
                  </span>
                  <span className="grow">
                    <strong>
                      {stats.newFeedback} new note{stats.newFeedback === 1 ? '' : 's'} from couples
                    </strong>
                    <span className="muted small">Read them and fix the top issues</span>
                  </span>
                  <Icon name="next" size={20} />
                </Link>
              </li>
            )}
            {openReports.map((r) => (
              <li key={r.id}>
                <Link to={`/reports?open=${r.id}`} className="list-row">
                  <span className="row-icon row-icon-warn">
                    <Icon name="flag" size={20} />
                  </span>
                  <span className="grow">
                    <strong>{r.title}</strong>
                    <span className="muted small">
                      {r.source === 'auto' ? 'Automatic check' : REPORT_REASONS[r.reason]} ·{' '}
                      <Ago iso={r.createdAt} />
                    </span>
                  </span>
                  <Icon name="next" size={20} />
                </Link>
              </li>
            ))}
          </ul>
          {openReports.length === 0 &&
            !(stats.templatesInReview > 0 && me.can['templates.read']) &&
            !(stats.newFeedback > 0 && me.can['feedback.read']) && (
              <div className="all-clear">
                <span className="row-icon">
                  <Icon name="check" size={20} />
                </span>
                <p>
                  <strong>Nothing needs you right now.</strong>
                  <span className="muted small">New reports from guests show up here.</span>
                </p>
              </div>
            )}
        </section>

        {me.can['users.read'] && (
          <section className="panel" aria-labelledby="recent">
            <div className="panel-head">
              <h2 id="recent">New people</h2>
              <Link to="/people" className="link-btn">
                Everyone
              </Link>
            </div>
            <ul className="list">
              {recentUsers.map((u) => (
                <li key={u.id}>
                  <Link to={`/people?open=${u.id}`} className="list-row">
                    <Avatar name={u.name} email={u.email} />
                    <span className="grow">
                      <strong>{u.name || u.email}</strong>
                      <span className="muted small">
                        Joined <Ago iso={u.createdAt} /> · {u.events} page{u.events === 1 ? '' : 's'}
                      </span>
                    </span>
                    <PersonPill suspendedAt={u.suspendedAt} staffRole={u.staffRole} />
                  </Link>
                </li>
              ))}
            </ul>
            {recentUsers.length === 0 && <p className="muted">Nobody has signed up yet.</p>}
          </section>
        )}
      </div>
      {!me.can['users.read'] && !me.can['reports.read'] && (
        <Pill tone="off">Your role sees the numbers only.</Pill>
      )}
    </div>
  )
}
