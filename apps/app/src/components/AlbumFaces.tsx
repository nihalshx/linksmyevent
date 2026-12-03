import { photoAlbumOf } from '@linksmyevent/content'
import { errorMessage, Sheet, Toggle, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { api } from '../lib/api'
import { faceUrl, sendFacesOfStored, tidyFaces, type FacesInfo } from '../lib/faces'
import { useSaveSettings } from '../lib/settings'
import type { EventView } from '../lib/types'

const SHOWN = 6
const people = (n: number) => (n === 1 ? '1 person found' : `${n} people found`)

/**
 * "Find yourself by face" (build roadmap Part 8d, board AlbumBuilder): the switch with what it means for
 * guests, the people found, hiding a person, and looking at photos added before the switch was on.
 */
export function AlbumFaces({ event: e }: { event: EventView }) {
  const now = photoAlbumOf(e.content)
  const save = useSaveSettings(e.id)
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [looking, setLooking] = useState<{ done: number; total: number } | null>(null)
  const stop = useRef(false)
  const faces = useQuery({
    queryKey: ['album-faces', e.id],
    queryFn: () => api<FacesInfo>(`/v1/events/${e.id}/album/faces`),
    enabled: now.faces,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['album-faces', e.id] })

  async function turn(on: boolean) {
    if (!on && !confirm('Turn this off? Every face found in this album is deleted.')) return
    setBusy(true)
    try {
      await save({ photoAlbum: { ...now, faces: on } })
      toast(on ? 'Faces are found as you add photos.' : 'Face search is off. The faces were deleted.')
      await refresh()
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function hide(id: string, hidden: boolean) {
    try {
      await api(`/v1/events/${e.id}/album/faces/${id}`, { method: 'PUT', json: { hidden } })
      await refresh()
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
  }

  /** Photos added before the switch was on: look at them here, one after another. */
  async function lookAtTheRest() {
    stop.current = false
    let total = faces.data?.waiting ?? 0
    let done = 0
    let failed = 0
    setLooking({ done, total })
    try {
      for (;;) {
        const info = await api<FacesInfo>(`/v1/events/${e.id}/album/faces`)
        // Photos that failed stay "waiting": stop once only those are left.
        const next = info.next.slice(failed)
        if (!next.length || stop.current) break
        total = Math.max(total, done + info.waiting)
        for (const photoId of next) {
          if (stop.current) break
          try {
            await sendFacesOfStored(e.id, photoId)
            done++
          } catch {
            failed++
          }
          setLooking({ done: done + failed, total })
        }
      }
      await tidyFaces(e.id)
      toast(failed ? `Done. ${failed} could not be looked at; you can try again.` : 'Done.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setLooking(null)
      await refresh()
    }
  }

  const list = faces.data?.faces ?? []
  const shown = list.filter((f) => !f.hidden)

  return (
    <section className="card settings-group album-faces" aria-label="Find yourself by face">
      <Toggle
        label="Find yourself by face"
        hint="Guests tap a face and see only the photos of that person."
        checked={now.faces}
        onChange={(v) => !busy && void turn(v)}
      />
      {now.faces && faces.data && (
        <>
          <p className="album-people">
            <b>{people(list.length)}</b>
          </p>
          {shown.length > 0 && (
            <ul className="album-face-row" aria-label="People found">
              {shown.slice(0, SHOWN).map((f) => (
                <li key={f.id}>
                  <img src={faceUrl(e.id, f.id)} alt="" width={48} height={48} loading="lazy" />
                </li>
              ))}
              {shown.length > SHOWN && <li className="album-face-more">+{shown.length - SHOWN}</li>}
            </ul>
          )}
          <div className="afterday-actions">
            {list.length > 0 && (
              <button type="button" className="btn btn-secondary" onClick={() => setSheet(true)}>
                Hide a face
              </button>
            )}
            {faces.data.waiting > 0 && !looking && (
              <button type="button" className="btn btn-secondary" onClick={() => void lookAtTheRest()}>
                Find faces in the photos already here
              </button>
            )}
          </div>
          {looking && (
            <div className="album-progress" role="status">
              <p className="small">
                Looking at photo {Math.min(looking.total, looking.done + 1)} of {looking.total}. Keep this
                screen open.
              </p>
              <div className="fn-track" aria-hidden="true">
                <i
                  style={{
                    width: `${looking.total ? (looking.done / looking.total) * 100 : 0}%`,
                    animation: 'none',
                  }}
                />
              </div>
              <button type="button" className="btn btn-secondary" onClick={() => (stop.current = true)}>
                Stop
              </button>
            </div>
          )}
        </>
      )}
      <p className="xs muted album-consent">
        Faces are found on your own phone or computer while photos upload. They stay with this album and are
        deleted with it. Turn this on only if your guests are happy to be found.
      </p>
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Hide a face">
        <p className="small muted">Tap a person to hide them. Guests cannot pick a hidden person.</p>
        <ul className="album-face-pick">
          {list.map((f, i) => (
            <li key={f.id}>
              <button
                type="button"
                aria-pressed={f.hidden}
                aria-label={`Person ${i + 1}, in ${f.photos === 1 ? '1 photo' : `${f.photos} photos`}${f.hidden ? ', hidden' : ''}`}
                onClick={() => void hide(f.id, !f.hidden)}
              >
                <img src={faceUrl(e.id, f.id)} alt="" width={64} height={64} loading="lazy" />
                <span className="xs">{f.hidden ? 'Hidden' : `${f.photos}`}</span>
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </section>
  )
}
