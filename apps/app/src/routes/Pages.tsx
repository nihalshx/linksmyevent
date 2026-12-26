import { OCCASION_LABELS, OPEN_OCCASIONS, type Occasion } from '@linksmyevent/content'
import { errorMessage, ErrorState, Loading, Sheet, Toggle, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { pageInitials, STATUS } from '../components/PageSwitcher'
import { api } from '../lib/api'
import { rememberEvent, useEvents, useTemplates } from '../lib/queries'
import { shortDate } from '../lib/time'
import type { EventSummaryRow, EventView, GuestsResponse } from '../lib/types'
import { occasionWord } from '../lib/words'

/**
 * Your pages (build roadmap Part 8, board CopyPage): every page of the account, and "Copy" to start the next
 * celebration from one of the person's own pages. Replies never copy.
 */
export default function Pages() {
  const events = useEvents()
  const [copying, setCopying] = useState<EventSummaryRow | null>(null)
  if (events.isLoading) return <Loading />
  if (!events.data) return <ErrorState error={events.error} retry={() => void events.refetch()} />
  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Your pages</h1>
        <p className="muted">
          Start your next celebration from a page you made: copy it, then change the dates.
        </p>
      </div>
      <ul className="card list page-list">
        {events.data.map((e) => {
          const [word] = STATUS[e.status]
          return (
            <li key={e.id} className="list-row page-row">
              <span className="avatar" aria-hidden="true">
                {pageInitials(e.title)}
              </span>
              <span className="grow">
                <strong>{e.title}</strong>
                <span className="xs muted">
                  {e.status === 'live'
                    ? `${word} · ${shortDate(e.mainDate)}`
                    : word === 'Draft'
                      ? 'Not live yet'
                      : word}
                </span>
              </span>
              {e.role === 'owner' && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCopying(e)}>
                  Copy
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {copying && <CopySheet from={copying} onClose={() => setCopying(null)} />}
    </div>
  )
}

function CopySheet({ from, onClose }: { from: EventSummaryRow; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const templates = useTemplates()
  const page = useQuery({
    queryKey: ['event', from.id],
    queryFn: async () => (await api<{ event: EventView }>(`/v1/events/${from.id}`)).event,
  })
  const guests = useQuery({
    queryKey: ['guests', from.id],
    queryFn: () => api<GuestsResponse>(`/v1/events/${from.id}/guests`),
  })
  const [occasion, setOccasion] = useState<Occasion>(
    from.occasion === 'engagement' ? 'wedding' : 'anniversary',
  )
  const [design, setDesign] = useState(true)
  const [withGuests, setWithGuests] = useState(true)
  const [photos, setPhotos] = useState(false)
  const [busy, setBusy] = useState(false)
  const look = page.data?.content.look
  const template = templates.data?.find((t) => t.id === look?.templateId)
  const palette = template?.palettes.find((p) => p.id === look?.palette)
  const count = guests.data?.guests.length ?? 0

  async function copy() {
    setBusy(true)
    try {
      const res = await api<{ event: EventView }>(`/v1/events/${from.id}/copy`, {
        method: 'POST',
        json: { occasion, design, guests: withGuests, photos },
      })
      await qc.invalidateQueries({ queryKey: ['events'] })
      rememberEvent(res.event.id)
      toast(`Your copy is ready: ${res.event.title}`)
      onClose()
      navigate('/page')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const word = occasionWord(from.occasion as Occasion).toLowerCase()
  return (
    <Sheet open onClose={onClose} title={`Make a copy of your ${word} page`}>
      <div className="stack copy-sheet">
        <p className="muted">For the next celebration, with the same family and friends.</p>
        <div className="stack" style={{ gap: 8 }}>
          <p className="small" style={{ fontWeight: 600 }}>
            The new page is for
          </p>
          <div className="chips" role="group" aria-label="The new page is for">
            {OPEN_OCCASIONS.map((o) => (
              <button
                key={o}
                type="button"
                className="chip"
                aria-pressed={occasion === o}
                onClick={() => setOccasion(o)}
              >
                {OCCASION_LABELS[o]}
              </button>
            ))}
          </div>
        </div>
        <div className="card settings-group">
          <div className="check-row">
            <span style={{ display: 'grid', gap: 2 }}>
              <span>Words and functions</span>
              <span className="hint">You can change dates and places after</span>
            </span>
          </div>
          <Toggle
            label="Design and colours"
            hint={
              template ? `${template.name}${palette ? `, ${palette.name.toLowerCase()}` : ''}` : undefined
            }
            checked={design}
            onChange={setDesign}
          />
          <Toggle
            label="Guest list"
            hint={
              count ? `${count} ${count === 1 ? 'person' : 'people'}, with their groups` : 'No guests yet'
            }
            checked={withGuests}
            onChange={setWithGuests}
          />
          <Toggle
            label="Photos"
            hint="Leave out to start a fresh album"
            checked={photos}
            onChange={setPhotos}
          />
          <div className="check-row">
            <span style={{ display: 'grid', gap: 2 }}>
              <span>Replies</span>
              <span className="hint">Replies always start fresh on a new page</span>
            </span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy}
          onClick={() => void copy()}
        >
          {busy ? 'Making the copy…' : 'Make the copy'}
        </button>
      </div>
    </Sheet>
  )
}
