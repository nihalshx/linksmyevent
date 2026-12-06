import { rupees } from '@linksmyevent/content'
import { ErrorState, Icon, type IconName, Loading } from '@linksmyevent/ui'
import { useQuery } from '@tanstack/react-query'
import { type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router'
import { Ago, Avatar, PersonPill, Pill } from '../components/bits'
import { MoneyChart } from '../components/MoneyChart'
import { OpsStatus } from '../components/OpsStatus'
import { api } from '../lib/api'
import { monthChange, wholeRupees } from '../lib/money'
import { useOverview } from '../lib/queries'
import type { Me, Permission } from '../lib/types'
import { firstName, REPORT_REASONS } from '../lib/words'

function greeting(now = new Date()) {
  const h = Number(now.toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const n = (value: number) => value.toLocaleString('en-IN')
const many = (count: number, one: string, more = `${one}s`) => `${n(count)} ${count === 1 ? one : more}`

function Stat({
  label,
  value,
  sub,
  to,
  tone,
}: {
  label: string
  value: string
  sub?: ReactNode
  to?: string
  tone?: 'warn' | 'money'
}) {
  const body = (
    <>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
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

/** The round shortcuts in the welcome banner: only the ones this role can open. */
const SHORTCUTS: { to: string; label: string; can: Permission; icon?: IconName; glyph?: string }[] = [
  { to: '/payments', label: 'Payments', can: 'payments.read', glyph: '₹' },
  { to: '/people', label: 'People', can: 'users.read', icon: 'guests' },
  { to: '/pages', label: 'Pages', can: 'events.read', icon: 'page' },
  { to: '/designs', label: 'Designs', can: 'templates.read', icon: 'designs' },
  { to: '/website', label: 'Website', can: 'site.edit', icon: 'desktop' },
  { to: '/offers', label: 'Offers', can: 'site.edit', icon: 'star' },
  { to: '/support', label: 'Support', can: 'support.read', icon: 'chat' },
]

interface LatestPayment {
  id: string
  date: string
  email: string | null
  what: string
  amountPaise: number
}

export default function Overview() {
  const me = useOutletContext<Me>()
  const { data, error, refetch, isPending } = useOverview()
  const seesMoney = me.can['payments.read']
  const latest = useQuery({
    queryKey: ['admin', 'payments', 'latest'],
    queryFn: () => api<{ payments: LatestPayment[] }>('/v1/admin/payments?status=paid&page=0'),
    enabled: seesMoney,
  })
  if (isPending) return <Loading />
  if (error) return <ErrorState error={error} retry={refetch} />
  const { stats, money, recentUsers, openReports } = data
  const first = firstName(me.user.name)
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  })
  const change = money && monthChange(money.monthPaise, money.lastMonthPaise)
  const shortcuts = SHORTCUTS.filter((s) => me.can[s.can])
  const joined =
    stats.usersToday > 0
      ? `${many(stats.usersToday, 'new person', 'new people')} joined today.`
      : 'Nobody new has joined today.'
  const payments = (latest.data?.payments ?? []).filter((p) => p.amountPaise > 0).slice(0, 5)

  return (
    <div className="screen stack-lg">
      <header className="hello">
        <div className="hello-words">
          <p className="hello-date">{today}</p>
          <h1>
            {greeting()}
            {first ? `, ${first}` : ''}
          </h1>
          <p className="hello-sum">
            {money &&
              (money.salesToday > 0
                ? `${rupees(money.todayPaise)} came in today from ${many(money.salesToday, 'sale')}. `
                : 'No sales yet today. ')}
            {joined}
          </p>
        </div>
        {shortcuts.length > 0 && (
          <nav className="hello-acts" aria-label="Shortcuts">
            {shortcuts.map((s) => (
              <Link key={s.to} to={s.to} className="hello-act">
                <span className="hello-dot" aria-hidden="true">
                  {s.icon ? <Icon name={s.icon} size={22} /> : s.glyph}
                </span>
                {s.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {money && (
        <section className="stats" aria-label="Money">
          <Stat
            label="Money this month"
            value={wholeRupees(money.monthPaise)}
            sub={
              change ? (
                <span className={`trend trend-${change.tone}`}>{change.words}</span>
              ) : (
                `Today: ${rupees(money.todayPaise)}`
              )
            }
            to="/payments"
            tone="money"
          />
          <Stat
            label="Money so far"
            value={wholeRupees(money.keptPaise)}
            sub={
              money.refundedPaise > 0
                ? `After ${wholeRupees(money.refundedPaise)} paid back`
                : 'Nothing paid back'
            }
            to="/payments"
          />
          <Stat
            label="Sales"
            value={n(money.sales)}
            sub={money.salesToday > 0 ? `+${n(money.salesToday)} today` : 'None yet today'}
            to="/payments"
          />
          <Stat
            label="Paid plans now"
            value={n(money.plus + money.pro)}
            sub={`Plus ${n(money.plus)} · Pro ${n(money.pro)}`}
          />
        </section>
      )}

      <section className="stats" aria-label="People and pages">
        <Stat
          label="People"
          value={n(stats.users)}
          sub={`+${n(stats.usersToday)} today · +${n(stats.usersThisWeek)} this week`}
          to={me.can['users.read'] ? '/people' : undefined}
        />
        <Stat
          label="Live pages"
          value={n(stats.liveEvents)}
          to={me.can['events.read'] ? '/pages?status=live' : undefined}
        />
        <Stat label="Replies" value={n(stats.rsvps)} sub={`+${n(stats.rsvpsThisWeek)} this week`} />
        <Stat
          label="Open reports"
          value={n(stats.openReports)}
          sub={stats.openReports ? 'Waiting for the team' : 'All clear'}
          to={me.can['reports.read'] ? '/reports' : undefined}
          tone={stats.openReports ? 'warn' : undefined}
        />
      </section>

      {money && (
        <div className="split split-wide">
          <section className="panel" aria-labelledby="money-in">
            <MoneyChart days={money.days} />
          </section>
          <section className="panel" aria-labelledby="latest-pay">
            <div className="panel-head">
              <h2 id="latest-pay">Latest payments</h2>
              <Link to="/payments" className="link-btn">
                All payments
              </Link>
            </div>
            <ul className="list">
              {payments.map((p) => (
                <li key={p.id}>
                  <Link to="/payments" className="list-row">
                    <span className="row-icon row-icon-money" aria-hidden="true">
                      ₹
                    </span>
                    <span className="grow">
                      <strong>{p.email ?? 'Account deleted'}</strong>
                      <span className="muted small">
                        {p.what} · <Ago iso={p.date} />
                      </span>
                    </span>
                    <strong className="amount">{rupees(p.amountPaise)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
            {!latest.isPending && payments.length === 0 && (
              <p className="muted pad-b">No payments yet. The first one shows up here.</p>
            )}
          </section>
        </div>
      )}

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
