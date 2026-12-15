import { OCCASION_LABELS, type BuildChange, type BuildRequest, type BuildStatus } from '@linksmyevent/content'
import { Empty, ErrorState, Loading, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useOutletContext } from 'react-router'
import { Locked, Pill, Sum } from '../components/bits'
import { buildSummary } from '../lib/summaries'
import { api, ApiError } from '../lib/api'
import type { Me } from '../lib/types'
import { nameOrEmail } from '../lib/words'

/**
 * Built for you (board AdminBuilds; build roadmap Part 8d): the pages our team is making for couples. "Start
 * building it" gives the page to the person who tapped it; only they can open it, in the couple's account.
 */
interface Build {
  id: string
  eventId: string
  status: BuildStatus
  details: BuildRequest
  changes: BuildChange[]
  askedBy: string
  paid: boolean
  assigned: { email: string | null; name: string | null } | null
  mine: boolean
  createdAt: string
  due: string
  pageUrl: string
}

const STATUS: Record<BuildStatus, [string, string]> = {
  new: ['New', 'warn'],
  building: ['Building', 'staff'],
  with_couple: ['With the couple', 'draft'],
  done: ['Done', 'off'],
}
const day = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(
    new Date(iso),
  )
const names = (d: BuildRequest) => (d.secondary ? `${d.primary} & ${d.secondary}` : d.primary)

export default function Builds() {
  const me = useOutletContext<Me>()
  const qc = useQueryClient()
  const toast = useToast()
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const list = useQuery({
    queryKey: ['admin', 'builds'],
    queryFn: async () => (await api<{ builds: Build[] }>('/v1/admin/builds')).builds,
    enabled: me.can['builds.manage'],
  })
  if (!me.can['builds.manage'])
    return <Locked>Built for you is for the super admin, support and the design team.</Locked>

  async function move(build: Build, step: 'start' | 'ready' | 'done', said: string) {
    setBusy(true)
    try {
      await api(`/v1/admin/builds/${build.id}/${step}`, { method: 'POST', json: {} })
      toast(said)
    } catch (e) {
      toast(e instanceof ApiError || e instanceof Error ? e.message : 'That didn’t work.', 'error')
    } finally {
      setBusy(false)
      await qc.invalidateQueries({ queryKey: ['admin', 'builds'] })
    }
  }

  const cur = list.data?.find((b) => b.id === open)
  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Built for you</h1>
          <p className="muted">
            Pages our team is making for couples. Only the person building a page can open it, and every
            change is in the audit log.
          </p>
        </div>
      </header>
      {list.data && (
        <section className="sum-row" aria-label="Requests at a glance">
          <Sum
            label="New"
            value={String(buildSummary(list.data).fresh)}
            sub={buildSummary(list.data).fresh ? 'Nobody has started these' : 'Nothing waits'}
            tone={buildSummary(list.data).fresh ? 'warn' : undefined}
          />
          <Sum label="Being built" value={String(buildSummary(list.data).building)} />
          <Sum
            label="With the couple"
            value={String(buildSummary(list.data).withCouple)}
            sub="Waiting for their yes"
          />
          <Sum label="Done" value={String(buildSummary(list.data).done)} />
        </section>
      )}
      {list.isPending ? (
        <Loading />
      ) : list.error ? (
        <ErrorState error={list.error} retry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <Empty icon="star" title="No requests yet" />
      ) : (
        <div className="panel">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Couple</th>
                  <th scope="col">Paid</th>
                  <th scope="col">Status</th>
                  <th scope="col">Building it</th>
                  <th scope="col">Due</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((b) => (
                  <tr key={b.id} aria-current={open === b.id || undefined}>
                    <td>
                      <button type="button" className="link-btn" onClick={() => setOpen(b.id)}>
                        {names(b.details)}
                      </button>
                      <span className="small muted block">
                        {OCCASION_LABELS[b.details.occasion]} · {day(b.details.date)}
                      </span>
                    </td>
                    <td>{b.paid ? 'Paid' : 'Not yet'}</td>
                    <td>
                      <Pill tone={STATUS[b.status][1]}>{STATUS[b.status][0]}</Pill>
                    </td>
                    <td>{b.assigned ? (b.mine ? 'You' : nameOrEmail(b.assigned)) : 'Nobody yet'}</td>
                    <td>{b.status === 'done' ? '' : day(b.due)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {cur && (
        <section className="panel stack" aria-label="Request" data-build={cur.id}>
          <div className="spread">
            <h2>{names(cur.details)}</h2>
            <Pill tone={STATUS[cur.status][1]}>{STATUS[cur.status][0]}</Pill>
          </div>
          <p className="small muted">
            {OCCASION_LABELS[cur.details.occasion]} · {day(cur.details.date)} · {cur.askedBy}
          </p>
          <div className="stack-sm">
            <h3>What they sent</h3>
            <p className="build-text">{cur.details.functions}</p>
            {cur.details.about && <p className="build-text">{cur.details.about}</p>}
            <p className="small muted">
              Design: {cur.details.design === 'choose' ? 'Choose for them' : cur.details.design}. Their photos
              are on the page itself.
            </p>
          </div>
          {cur.changes.length > 0 && (
            <div className="stack-sm">
              <h3>Changes they asked for</h3>
              {cur.changes.map((c) => (
                <p key={c.at} className="build-text">
                  <span className="small muted block">{day(c.at)}</span>
                  {c.text}
                </p>
              ))}
            </div>
          )}
          <div className="row-wrap">
            {cur.status === 'new' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => void move(cur, 'start', 'It is yours. Open their page to build it.')}
              >
                Start building it
              </button>
            )}
            {cur.mine && (cur.status === 'building' || cur.status === 'with_couple') && (
              <a className="btn btn-secondary btn-sm" href={cur.pageUrl} target="_blank" rel="noreferrer">
                Open their page
              </a>
            )}
            {cur.mine && cur.status === 'building' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => void move(cur, 'ready', 'We emailed the couple to check it.')}
              >
                Ready: email the couple to check it
              </button>
            )}
            {cur.status !== 'done' &&
              cur.status !== 'new' &&
              (cur.mine || me.staff.role === 'super_admin') && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Finish this request? You will no longer be able to open their page.'))
                      void move(cur, 'done', 'Finished.')
                  }}
                >
                  Done
                </button>
              )}
          </div>
          {cur.status === 'with_couple' && (
            <p className="small muted">
              The couple is checking it. Their change requests arrive here and by email.
            </p>
          )}
          <p className="small muted">Opening a couple’s page is recorded in the audit log.</p>
        </section>
      )}
    </div>
  )
}
