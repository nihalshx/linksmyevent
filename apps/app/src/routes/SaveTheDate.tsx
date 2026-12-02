import { saveTheDateOf, type SaveTheDate as SaveTheDateParts } from '@linksmyevent/content'
import { errorMessage, ErrorState, Icon, Loading, Toggle, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent } from '../lib/queries'
import type { EventView } from '../lib/types'
import { inviteMessage, names, whatsappUrl } from '../lib/words'

/**
 * Save-the-date (board AccountSaveDate; plan 2026-12-02-page-features): a short page months early on the
 * same link; one tap turns it into the full invitation. Changes reach a live page at once.
 */
export default function SaveTheDate() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [justTurned, setJustTurned] = useState(false)
  if (event.isLoading) return <Loading />
  if (!event.data) return <ErrorState error={event.error} retry={() => void event.refetch()} />
  const e = event.data
  const std = saveTheDateOf(e.content)

  async function store(next: SaveTheDateParts) {
    setBusy(true)
    try {
      const res = await api<{ event: EventView }>(`/v1/events/${e.id}/settings`, {
        method: 'PUT',
        json: { saveTheDate: next },
      })
      qc.setQueryData(['event', e.id], res.event)
      return true
    } catch (err) {
      toast(errorMessage(err), 'error')
      return false
    } finally {
      setBusy(false)
    }
  }

  const parts = (
    <div className="card settings-group">
      <Toggle
        label="Scratch to see the date"
        hint="Guests scratch the card to find the date"
        checked={std.scratch}
        onChange={(v) => void store({ ...std, scratch: v })}
      />
      <Toggle
        label="Photo booth strip"
        hint="Four photos of you two, from your album"
        checked={std.photoStrip}
        onChange={(v) => void store({ ...std, photoStrip: v })}
      />
      <Toggle
        label="Countdown"
        hint={`Days to the ${e.occasion === 'wedding' ? 'wedding' : 'day'}`}
        checked={std.countdown}
        onChange={(v) => void store({ ...std, countdown: v })}
      />
    </div>
  )

  const preview = (
    <div className="std-preview" aria-hidden="true">
      <span className="std-kicker">Save the date</span>
      <span className="std-names">{names(e.content)}</span>
      <span className="std-date">{e.content.mainDate.split('-').reverse().join(' · ')}</span>
      {e.content.city && <span className="std-city">{e.content.city}</span>}
    </div>
  )

  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Save-the-date</h1>
        <p className="muted">
          Send a short page months early. When you are ready, the same link becomes the full invitation.
        </p>
      </div>
      {preview}
      {std.on ? (
        <>
          <p className="small muted">Guests see names, date and countdown.</p>
          {parts}
          <div className="settings-save stack" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              disabled={busy}
              onClick={async () => {
                if (await store({ ...std, on: false })) setJustTurned(true)
              }}
            >
              Turn it into the full invitation
            </button>
            <p className="hint" style={{ textAlign: 'center' }}>
              Replies open when the full invitation goes live.
            </p>
          </div>
        </>
      ) : justTurned ? (
        <section className="card settings-group" aria-live="polite">
          <h2>Your full invitation is live</h2>
          <p className="muted">Same link. Guests who open it now see every function and the reply button.</p>
          <a
            className="btn btn-whatsapp btn-lg btn-block"
            href={whatsappUrl(inviteMessage(e.content, e.url))}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="chat" /> Tell guests on WhatsApp
          </a>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            disabled={busy}
            onClick={async () => {
              if (await store({ ...std, on: true })) setJustTurned(false)
            }}
          >
            Go back to the save-the-date
          </button>
        </section>
      ) : (
        <>
          {parts}
          <div className="settings-save stack" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              disabled={busy}
              onClick={() => void store({ ...std, on: true })}
            >
              Start as a save-the-date
            </button>
            <p className="hint" style={{ textAlign: 'center' }}>
              Your page shows only names, date and these parts until you turn it into the full invitation.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
