import type { EventContent } from '@linksmyevent/content'
import { errorMessage, ErrorState, Loading, Sheet, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Preview } from '../components/Preview'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent } from '../lib/queries'

interface Version {
  id: string
  summary: string
  createdAt: string
  current: boolean
}

/** "Today, 10:42 am", "Yesterday, 8:15 pm" or "28 Nov". */
export function whenLabel(iso: string, now = new Date()) {
  const d = new Date(iso)
  const day = (x: Date) => x.toDateString()
  const time = d
    .toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    .toLowerCase()
  if (day(d) === day(now)) return `Today, ${time}`
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (day(d) === day(y)) return `Yesterday, ${time}`
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

/**
 * Page history (build roadmap Part 8, board PageHistory): every publish, newest first. "Go back to this"
 * publishes an old version; the guest list, replies and today's settings stay.
 */
export default function History() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const versions = useQuery({
    queryKey: ['versions', id],
    queryFn: async () => (await api<{ versions: Version[] }>(`/v1/events/${id}/versions`)).versions,
    enabled: Boolean(id),
  })
  const [seeing, setSeeing] = useState<Version | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const seen = useQuery({
    queryKey: ['version', id, seeing?.id],
    queryFn: async () =>
      (await api<{ version: { content: EventContent } }>(`/v1/events/${id}/versions/${seeing!.id}`)).version,
    enabled: Boolean(seeing),
  })
  if (versions.isLoading) return <Loading />
  if (!versions.data) return <ErrorState error={versions.error} retry={() => void versions.refetch()} />

  async function goBack(v: Version) {
    if (!confirm('Go back to this version? Guests see it at once. Your guest list and replies stay.')) return
    setBusy(v.id)
    try {
      await api(`/v1/events/${id}/versions/${v.id}/restore`, { method: 'POST', json: {} })
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['versions', id] }),
        qc.invalidateQueries({ queryKey: ['event', id] }),
      ])
      toast(`Your page is back to ${whenLabel(v.createdAt)}.`)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Page history</h1>
        <p className="muted">
          Every time you published. Going back changes only the page; your guest list and replies stay.
        </p>
      </div>
      {versions.data.length ? (
        <ol className="history">
          {versions.data.map((v) => (
            <li key={v.id} className={v.current ? 'history-item history-now' : 'history-item'}>
              <p className="xs muted">{whenLabel(v.createdAt)}</p>
              <p className="history-what">{v.summary}</p>
              {v.current ? (
                <span className="pill pill-live">What guests see now</span>
              ) : (
                <div className="history-actions">
                  <button type="button" className="btn btn-white btn-sm" onClick={() => setSeeing(v)}>
                    See it
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busy !== null || event.data?.status === 'taken_down'}
                    onClick={() => void goBack(v)}
                  >
                    Go back to this
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">Nothing here yet. Each time you publish your page, it shows here.</p>
      )}
      {seeing && (
        <Sheet open wide onClose={() => setSeeing(null)} title={`Your page, ${whenLabel(seeing.createdAt)}`}>
          {seen.data && id ? <Preview eventId={id} content={seen.data.content} /> : <Loading />}
        </Sheet>
      )}
    </div>
  )
}
