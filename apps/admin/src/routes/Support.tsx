import { Empty, ErrorState, Loading, TextArea, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { Ago, Locked, Pill, Sum } from '../components/bits'
import { api, ApiError, SITE_HOST } from '../lib/api'
import type { Me } from '../lib/types'

/** The support inbox (board AdminSupport, build roadmap Part 7): the contact form and the account's Help form. */
type Status = 'open' | 'waiting' | 'done'
interface Row {
  id: string
  name: string
  topic: string
  status: Status
  firstLine: string
  createdAt: string
}
interface Thread {
  id: string
  name: string
  email: string
  topic: string
  message: string
  status: Status
  source: 'website' | 'account'
  eventId: string | null
  eventSlug: string | null
  createdAt: string
  replies: { id: string; body: string; createdAt: string }[]
}

const TABS: [Status, string][] = [
  ['open', 'Open'],
  ['waiting', 'Waiting'],
  ['done', 'Done'],
]
const STATUS: Record<Status, [string, string]> = {
  open: ['Open', 'warn'],
  waiting: ['Waiting for them', 'draft'],
  done: ['Done', 'off'],
}
const TOPICS: Record<string, string> = {
  help: 'Help with a page',
  feedback: 'Ideas and feedback',
  report: 'Report a page',
  other: 'Something else',
}

export default function Support() {
  const me = useOutletContext<Me>()
  const qc = useQueryClient()
  const toast = useToast()
  const [tab, setTab] = useState<Status>('open')
  const [open, setOpen] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['admin', 'support', tab],
    queryFn: () =>
      api<{ messages: Row[]; counts: Record<Status, number> }>(`/v1/admin/support?status=${tab}`),
    enabled: me.can['support.read'],
  })
  const thread = useQuery({
    queryKey: ['admin', 'support-thread', open],
    queryFn: async () => (await api<{ message: Thread }>(`/v1/admin/support/${open}`)).message,
    enabled: Boolean(open),
  })

  if (!me.can['support.read']) return <Locked>The support inbox is for support and the super admin.</Locked>
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin'] })
  // Show a change as soon as the server has it; the full refresh follows on its own.
  const moved = (id: string, from: Status | undefined, to: Status, reply?: string) => {
    qc.setQueryData<Thread>(['admin', 'support-thread', id], (t) =>
      t
        ? {
            ...t,
            status: to,
            replies: reply
              ? [...t.replies, { id: `new-${Date.now()}`, body: reply, createdAt: new Date().toISOString() }]
              : t.replies,
          }
        : t,
    )
    if (!from || from === to) return
    qc.setQueryData<{ messages: Row[]; counts: Record<Status, number> }>(['admin', 'support', tab], (l) =>
      l
        ? {
            messages: l.messages.filter((m) => m.id !== id || to === tab),
            counts: { ...l.counts, [from]: Math.max(0, l.counts[from] - 1), [to]: l.counts[to] + 1 },
          }
        : l,
    )
  }

  async function send() {
    if (!open) return
    setBusy(true)
    setError(null)
    try {
      await api(`/v1/admin/support/${open}/reply`, { method: 'POST', json: { body: reply } })
      moved(open, thread.data?.status, 'waiting', reply)
      setReply('')
      toast('Sent by email.')
      refresh()
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'That didn’t send.')
    } finally {
      setBusy(false)
    }
  }

  async function mark(status: Status) {
    if (!open) return
    await api(`/v1/admin/support/${open}/status`, { method: 'POST', json: { status } })
    moved(open, thread.data?.status, status)
    toast(status === 'done' ? 'Marked done.' : 'Opened again.')
    refresh()
  }

  const t = thread.data
  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Support</h1>
          <p className="muted">Messages from the Help form on the website and in accounts.</p>
        </div>
      </header>
      {list.data && (
        <section className="sum-row" aria-label="Messages at a glance">
          <Sum
            label="Waiting for us"
            value={String(list.data.counts.open)}
            sub={list.data.counts.open ? 'Answer the oldest first' : 'Nothing waits'}
            tone={list.data.counts.open ? 'warn' : undefined}
          />
          <Sum label="Waiting for the couple" value={String(list.data.counts.waiting)} sub="We answered" />
          <Sum label="Done" value={list.data.counts.done.toLocaleString('en-IN')} />
        </section>
      )}
      <div className="tabs" role="tablist" aria-label="Messages">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === id}
            onClick={() => {
              setTab(id)
              setOpen(null)
            }}
          >
            {label}
            {id !== 'done' && list.data ? ` ${list.data.counts[id]}` : ''}
          </button>
        ))}
      </div>

      <div className="support-inbox">
        <section className="panel" aria-label="Messages">
          {list.isPending ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} retry={() => void list.refetch()} />
          ) : list.data.messages.length === 0 ? (
            <Empty icon="chat" title={tab === 'open' ? 'Nothing waiting for an answer' : 'Nothing here'} />
          ) : (
            <ul className="list">
              {list.data.messages.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    className="list-row support-row"
                    aria-current={open === m.id || undefined}
                    onClick={() => {
                      setOpen(m.id)
                      setReply('')
                      setError(null)
                    }}
                  >
                    <span className="grow">
                      <strong>{m.name}</strong>
                      <span className="muted small">{m.firstLine}</span>
                    </span>
                    <span className="small muted">
                      <Ago iso={m.createdAt} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {open && (
          <section className="panel stack" aria-label="Message">
            {thread.isPending ? (
              <Loading />
            ) : !t ? (
              <ErrorState error={thread.error} retry={() => void thread.refetch()} />
            ) : (
              <>
                <div className="spread">
                  <h2>{t.message.trim().split(/\r?\n/)[0]}</h2>
                  <Pill tone={STATUS[t.status][1]}>{STATUS[t.status][0]}</Pill>
                </div>
                <p className="small muted">
                  {t.name} · {t.email}
                  {t.eventSlug && (
                    <>
                      {' '}
                      · page {SITE_HOST}/{t.eventSlug}
                    </>
                  )}{' '}
                  · {TOPICS[t.topic] ?? t.topic} ·{' '}
                  {t.source === 'account' ? 'from their account' : 'from the website'}
                </p>
                <div className="row-wrap">
                  {t.eventId && me.can['events.read'] && (
                    <Link className="btn btn-secondary btn-sm" to={`/pages?open=${t.eventId}`}>
                      Open their page
                    </Link>
                  )}
                  {me.can['support.reply'] &&
                    (t.status === 'done' ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => void mark('open')}
                      >
                        Open again
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => void mark('done')}
                      >
                        Mark done
                      </button>
                    ))}
                </div>
                <blockquote className="support-message">
                  {t.message}
                  <span className="small muted">
                    <Ago iso={t.createdAt} />
                  </span>
                </blockquote>
                {t.replies.map((r) => (
                  <blockquote key={r.id} className="support-message support-ours">
                    {r.body}
                    <span className="small muted">
                      Sent by email · <Ago iso={r.createdAt} />
                    </span>
                  </blockquote>
                ))}
                {me.can['support.reply'] && (
                  <div className="stack-sm">
                    <TextArea
                      label="Reply"
                      hint="Sent by email. They can reply to it."
                      rows={5}
                      maxLength={4000}
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                    />
                    {error && (
                      <p className="field-error" role="alert">
                        {error}
                      </p>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy || !reply.trim()}
                      onClick={() => void send()}
                    >
                      {busy ? 'Sending…' : 'Send reply'}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
