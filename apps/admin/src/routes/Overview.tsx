import { FREE_OPEN_DAYS, rupees } from '@linksmyevent/content'
import { ErrorState, Icon, type IconName, Loading } from '@linksmyevent/ui'
import { useQuery } from '@tanstack/react-query'
import { Link, useOutletContext } from 'react-router'
import { Ago, Avatar, PersonPill, Pill } from '../components/bits'
import { MoneyChart } from '../components/MoneyChart'
import { OpsStatus } from '../components/OpsStatus'
import { api } from '../lib/api'
import { monthChange, wholeRupees } from '../lib/money'
import { useOverview } from '../lib/queries'
import { funnelSteps, planShares, storageWords, waitedWords } from '../lib/overview'
import type { Me } from '../lib/types'
import { firstName } from '../lib/words'

function greeting(now = new Date()) {
  const h = Number(now.toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const n = (value: number) => value.toLocaleString('en-IN')
const many = (count: number, one: string, more = `${one}s`) => `${n(count)} ${count === 1 ? one : more}`

/** One thing waiting for the team: how many, since when, and the way in. */
function Need({
  icon,
  tone,
  count,
  one,
  more,
  words,
  to,
  cta,
}: {
  icon: IconName
  tone: 'warn' | 'sky' | 'lilac' | 'mint'
  count: number
  one: string
  more: string
  words: string
  to: string
  cta: string
}) {
  return (
    <li className="need">
      <p className="need-top">
        <span className={`need-icon need-${tone}`} aria-hidden="true">
          <Icon name={icon} size={20} />
        </span>
        <span>
          <strong className="need-n">{n(count)}</strong> {count === 1 ? one : more}
        </span>
      </p>
      <p className="muted small">{words}</p>
      <Link to={to} className="btn btn-secondary btn-sm">
        {cta}
      </Link>
    </li>
  )
}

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
  const { stats, money, recentUsers, needs, plans, funnel, album } = data
  const first = firstName(me.user.name)
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  })
  const change = money && monthChange(money.monthPaise, money.lastMonthPaise)
  const payments = (latest.data?.payments ?? []).filter((p) => p.amountPaise > 0).slice(0, 5)
  const shares = planShares(plans)
  const steps = funnelSteps(funnel)
  // What is waiting, for the screens this role can open.
  const waiting = [
    me.can['reports.read'] && needs.reports.count > 0 && (
      <Need
        key="reports"
        icon="flag"
        tone="warn"
        count={needs.reports.count}
        one="report"
        more="reports"
        words={`Guests or our own check flagged a page. ${waitedWords(needs.reports.oldest)}`}
        to="/reports"
        cta="Look at reports"
      />
    ),
    me.can['support.read'] && needs.support.count > 0 && (
      <Need
        key="support"
        icon="chat"
        tone="sky"
        count={needs.support.count}
        one="message"
        more="messages"
        words={`Couples asking for help. ${waitedWords(needs.support.oldest)}`}
        to="/support"
        cta="Answer messages"
      />
    ),
    me.can['builds.manage'] && needs.builds.count > 0 && (
      <Need
        key="builds"
        icon="edit"
        tone="lilac"
        count={needs.builds.count}
        one="page to build"
        more="pages to build"
        words={`Couples paid for Built for you. ${waitedWords(needs.builds.oldest)}`}
        to="/builds"
        cta="Open the requests"
      />
    ),
    me.can['templates.read'] && stats.templatesInReview > 0 && (
      <Need
        key="designs"
        icon="designs"
        tone="lilac"
        count={stats.templatesInReview}
        one="design to review"
        more="designs to review"
        words="Check them and publish them for couples."
        to="/designs"
        cta="Review designs"
      />
    ),
    me.can['feedback.read'] && needs.feedback.count > 0 && (
      <Need
        key="feedback"
        icon="star"
        tone="mint"
        count={needs.feedback.count}
        one="note"
        more="notes"
        words={`New notes from couples about the app. ${waitedWords(needs.feedback.oldest)}`}
        to="/feedback"
        cta="Read the notes"
      />
    ),
  ].filter(Boolean)
  const sum = [
    money && (money.salesToday > 0 ? `${many(money.salesToday, 'sale')} today` : 'No sales yet today'),
    stats.usersToday > 0 ? `${many(stats.usersToday, 'person', 'people')} joined` : 'nobody new joined',
    `${many(stats.liveEvents, 'page')} live`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="screen stack-lg">
      <header className="ov-head">
        <div>
          <p className="muted">{today}</p>
          <h1>
            {greeting()}
            {first ? `, ${first}` : ''}
          </h1>
        </div>
        <p className="muted">{sum}</p>
      </header>

      <section aria-labelledby="needs">
        <div className="panel-head">
          <h2 id="needs">Needs you today</h2>
        </div>
        {waiting.length > 0 ? (
          <ul className="needs">{waiting}</ul>
        ) : (
          <div className="panel all-clear">
            <span className="row-icon">
              <Icon name="check" size={20} />
            </span>
            <p>
              <strong>Nothing needs you right now.</strong>
              <span className="muted small">Reports, messages and requests show up here.</span>
            </p>
          </div>
        )}
      </section>

      <div className="split split-wide">
        {money && (
          <section className="panel" aria-labelledby="money-in">
            <MoneyChart days={money.days} />
            <dl className="ov-nums">
              <div>
                <dt>This month</dt>
                <dd>{wholeRupees(money.monthPaise)}</dd>
                {change && <span className={`trend trend-${change.tone} small`}>{change.words}</span>}
              </div>
              <div>
                <dt>So far, all time</dt>
                <dd>{wholeRupees(money.keptPaise)}</dd>
              </div>
              <div>
                <dt>Paid back</dt>
                <dd>{wholeRupees(money.refundedPaise)}</dd>
              </div>
              <div>
                <dt>Sales</dt>
                <dd>{n(money.sales)}</dd>
              </div>
            </dl>
          </section>
        )}
        <section className="panel pad-b" aria-labelledby="plans-now">
          <div className="panel-head">
            <h2 id="plans-now">Plans right now</h2>
            {me.can['users.read'] && (
              <Link to="/people" className="link-btn">
                Everyone
              </Link>
            )}
          </div>
          <p className="chart-read">
            <strong>{n(shares.total)}</strong>
            <span className="muted">{shares.total === 1 ? 'account' : 'accounts'}</span>
          </p>
          <div
            className="plan-bar"
            role="img"
            aria-label={`${plans.free} on Free, ${plans.plus} on Plus, ${plans.pro} on Pro`}
          >
            {plans.free > 0 && <span className="plan-free" style={{ flexGrow: plans.free }} />}
            {plans.plus > 0 && <span className="plan-plus" style={{ flexGrow: plans.plus }} />}
            {plans.pro > 0 && <span className="plan-pro" style={{ flexGrow: plans.pro }} />}
          </div>
          <ul className="plan-rows">
            {(
              [
                ['free', 'Free', plans.free, shares.free],
                ['plus', 'Plus', plans.plus, shares.plus],
                ['pro', 'Pro', plans.pro, shares.pro],
              ] as const
            ).map(([id, name, count, pct]) => (
              <li key={id}>
                <span className={`plan-dot plan-${id}`} aria-hidden="true" />
                <strong>{name}</strong>
                <span className="muted">
                  <b>{n(count)}</b> · {pct}%
                </span>
              </li>
            ))}
          </ul>
          {plans.freePausing > 0 && (
            <p className="ov-warn">
              <strong>{many(plans.freePausing, 'Free page pauses', 'Free pages pause')} this week</strong>
              <span className="small">
                Their {FREE_OPEN_DAYS} days end. Each couple gets the reminder email.
              </span>
            </p>
          )}
          {plans.endingSoon > 0 && (
            <p className="muted small">
              {many(plans.endingSoon, 'paid plan ends', 'paid plans end')} in the next 30 days.
            </p>
          )}
        </section>
      </div>

      <div className="split split-wide">
        <section className="panel pad-b" aria-labelledby="funnel">
          <div className="panel-head">
            <h2 id="funnel">From joining to paying</h2>
          </div>
          <p className="muted small">People who joined in the last 30 days</p>
          <ol className="funnel">
            {steps.map((st) => (
              <li key={st.label}>
                <span className="funnel-name">{st.label}</span>
                <span className="funnel-track">
                  <span className="funnel-fill" style={{ width: `${st.pct}%` }}>
                    {n(st.n)}
                  </span>
                </span>
                <span className="muted small">{st.note}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="panel pad-b" aria-labelledby="pro-cost">
          <div className="panel-head">
            <h2 id="pro-cost">What Pro stores</h2>
            <Pill tone={data.proClosed ? 'warn' : 'live'}>
              {data.proClosed ? 'Pro is closed' : 'Pro is on sale'}
            </Pill>
          </div>
          <p className="muted small">The photo album is our biggest bill. Watch it here.</p>
          <dl className="ov-nums ov-nums-2">
            <div>
              <dt>Album photos stored</dt>
              <dd>{storageWords(album.bytes)}</dd>
            </div>
            <div>
              <dt>Photos</dt>
              <dd>{n(album.photos)}</dd>
            </div>
          </dl>
          <p className="small">
            {data.proClosed
              ? 'Couples cannot buy Pro now. Those already on Pro keep it until their plan ends.'
              : 'Couples can buy Pro. If the bill grows too fast, close Pro for new buyers.'}{' '}
            {me.can['staff.manage'] && (
              <Link to="/team" className="link-btn">
                Open the switch “Pro plan closed”
              </Link>
            )}
          </p>
        </section>
      </div>

      <div className="split split-wide">
        {money && (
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
        )}
        {me.can['users.read'] && (
          <section className="panel" aria-labelledby="recent">
            <div className="panel-head">
              <h2 id="recent">New people</h2>
              <Link to="/people" className="link-btn">
                Everyone
              </Link>
            </div>
            <ul className="list">
              {recentUsers.slice(0, 5).map((u) => (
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

      <section aria-labelledby="health">
        <div className="panel-head">
          <h2 id="health">Is everything working?</h2>
        </div>
        <OpsStatus ops={data.ops} />
      </section>
      {!me.can['users.read'] && !me.can['reports.read'] && (
        <Pill tone="off">Your role sees the numbers only.</Pill>
      )}
    </div>
  )
}
