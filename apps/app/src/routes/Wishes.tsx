import { wishesOn } from '@linksmyevent/content'
import { errorMessage, ErrorState, Loading, Toggle, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent, useWishes } from '../lib/queries'
import { canEdit } from '../lib/role'
import { useSaveSettings } from '../lib/settings'
import type { Wish, WishesResponse } from '../lib/types'

type Tab = Wish['status']
const TABS: [Tab, string][] = [
  ['new', 'New'],
  ['shown', 'Shown'],
  ['hidden', 'Hidden'],
]
const EMPTY: Record<Tab, string> = {
  new: 'No new wishes. When guests leave one on your page, it waits here.',
  shown: 'Nothing on your page yet. Choose wishes from New.',
  hidden: 'Nothing hidden.',
}

const when = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(iso))

/**
 * Wishes (build roadmap Part 8, board WishesInbox): guests' wishes wait here until the couple chooses to show
 * them. Helpers who can only see replies see the list without buttons.
 */
export default function Wishes() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const wishes = useWishes(id)
  const save = useSaveSettings(id)
  const qc = useQueryClient()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('new')
  const [busy, setBusy] = useState<string | null>(null)
  if (event.isLoading || wishes.isLoading) return <Loading />
  if (!event.data) return <ErrorState error={event.error} retry={() => void event.refetch()} />
  if (!wishes.data) return <ErrorState error={wishes.error} retry={() => void wishes.refetch()} />
  const e = event.data
  const editor = canEdit(e.role)
  const { counts } = wishes.data
  const list = wishes.data.wishes.filter((w) => w.status === tab)

  async function choose(w: Wish, status: 'shown' | 'hidden') {
    setBusy(w.id)
    try {
      const res = await api<{ counts: WishesResponse['counts'] }>(`/v1/events/${e.id}/wishes/${w.id}`, {
        method: 'POST',
        json: { status },
      })
      qc.setQueryData<WishesResponse>(['wishes', e.id], (old) =>
        old
          ? { counts: res.counts, wishes: old.wishes.map((x) => (x.id === w.id ? { ...x, status } : x)) }
          : old,
      )
      toast(status === 'shown' ? 'It’s on your page now.' : 'Hidden. Guests won’t see it.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  // A guest can ask for their wish to go (privacy page, "For guests"): deleted for good, page included.
  async function remove(w: Wish) {
    if (!confirm(`Delete ${w.name}’s wish for good? This can’t be undone.`)) return
    setBusy(w.id)
    try {
      const res = await api<{ counts: WishesResponse['counts'] }>(`/v1/events/${e.id}/wishes/${w.id}`, {
        method: 'DELETE',
      })
      qc.setQueryData<WishesResponse>(['wishes', e.id], (old) =>
        old ? { counts: res.counts, wishes: old.wishes.filter((x) => x.id !== w.id) } : old,
      )
      toast('Deleted for good.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function setOn(on: boolean) {
    try {
      await save({ wishes: on })
      toast(on ? 'Guests can leave a wish on your page.' : 'Your page no longer takes wishes.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
  }

  return (
    <div className="screen settings-screen wishes-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Wishes</h1>
        <p className="muted">Guests’ wishes wait here until you choose to show them.</p>
      </div>
      {editor && (
        <div className="card settings-group">
          <Toggle
            label="Show wishes on my page"
            hint="Guests can leave a wish; you choose which ones they see"
            checked={wishesOn(e.content)}
            onChange={(v) => void setOn(v)}
          />
        </div>
      )}
      <div className="chips" role="group" aria-label="Show">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" className="chip" aria-pressed={tab === k} onClick={() => setTab(k)}>
            {label} <span className="chip-count">{counts[k]}</span>
          </button>
        ))}
      </div>
      {list.length ? (
        <ul className="wish-cards">
          {list.map((w) => (
            <li key={w.id} className="card wish-card">
              <p className="wish-words">{w.message}</p>
              <p className="small">
                <strong>{w.name}</strong> <span className="muted">· {when(w.createdAt)}</span>
              </p>
              {w.status !== 'new' && (
                <p className="xs muted">{w.status === 'shown' ? 'Shown on your page' : 'Hidden'}</p>
              )}
              {editor && (
                <div className="wish-actions">
                  {w.status !== 'shown' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy === w.id}
                      onClick={() => void choose(w, 'shown')}
                    >
                      Show it
                    </button>
                  )}
                  {w.status !== 'hidden' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy === w.id}
                      onClick={() => void choose(w, 'hidden')}
                    >
                      Hide
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy === w.id}
                    onClick={() => void remove(w)}
                  >
                    Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted wish-empty">{EMPTY[tab]}</p>
      )}
    </div>
  )
}
