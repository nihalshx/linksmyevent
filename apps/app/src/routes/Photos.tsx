import {
  photoInSpot,
  photosByUse,
  photoUsed,
  setSpotPhoto,
  spotCount,
  spotList,
  type EventContent,
  type MediaRef,
} from '@linksmyevent/content'
import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { errorMessage, ErrorState, Icon, Loading, useToast } from '@linksmyevent/ui'
import { api, mediaUrl } from '../lib/api'
import { prepare, upload } from '../lib/photos'
import { PhotosDownload } from '../components/PhotosDownload'
import { useCurrentEventId, useEvent, useSaveContent } from '../lib/queries'
import { isBuilder } from '../lib/role'
import type { EventView } from '../lib/types'

/** What one spot is doing while its photo is on the way. */
interface Job {
  progress: number
  state: 'preparing' | 'uploading' | 'error'
  error?: string
}

const countLine = (n: number) => (n === 1 ? '1 photo' : `${n} photos`)

/**
 * Photos follow the design (build roadmap Part 8d, board AppPhotos): one tile per photo the design shows. Photos a
 * design has no room for are kept, and come back with a design that has.
 */
export default function Photos() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const save = useSaveContent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const [jobs, setJobs] = useState<Record<string, Job>>({})
  const chain = useRef(Promise.resolve())

  if (event.isLoading) return <Loading />
  if (event.error || !event.data || !id)
    return <ErrorState error={event.error} retry={() => event.refetch()} />
  const { content, designName, photoSpots } = event.data
  const spots = spotList(photoSpots)
  const room = spotCount(photoSpots)
  const { kept } = photosByUse(content, photoSpots)
  const added = spots.filter((s) => photoInSpot(content, s.key)).length
  const storyWaits = !content.story

  /** Saves run one after another on the latest content, so two uploads never overwrite each other. */
  function change(fn: (c: EventContent) => void, message?: string) {
    chain.current = chain.current.then(async () => {
      const latest = qc.getQueryData<EventView>(['event', id])?.content ?? content
      const next = structuredClone(latest)
      fn(next)
      try {
        await save.mutateAsync(next)
        if (message) toast(message)
      } catch (e) {
        toast(errorMessage(e), 'error')
      }
    })
    return chain.current
  }

  const job = (key: string, patch: Job | null) =>
    setJobs((all) => {
      const next = { ...all }
      if (patch) next[key] = patch
      else delete next[key]
      return next
    })

  async function add(key: string, file: File | undefined) {
    if (!file) return
    job(key, { progress: 0, state: 'preparing' })
    try {
      const prepared = await prepare(file)
      job(key, { progress: 0, state: 'uploading' })
      const media = await upload(id!, prepared, (p) => job(key, { progress: p, state: 'uploading' }))
      await change((c) => setSpotPhoto(c, key, media))
      job(key, null)
    } catch (e) {
      job(key, { progress: 0, state: 'error', error: e instanceof Error ? e.message : errorMessage(e) })
    }
  }

  function remove(key: string, photo: MediaRef) {
    if (!confirm('Remove this photo from your page?')) return
    void change((c) => setSpotPhoto(c, key, undefined), 'Photo removed').then(async () => {
      const latest = qc.getQueryData<EventView>(['event', id])?.content
      // The file goes only when no other part of the page uses the same photo.
      if (latest && !photoUsed(latest, photo.id))
        await api(`/v1/events/${id}/media/${photo.id}`, { method: 'DELETE' }).catch(() => undefined)
    })
  }

  return (
    <div className="screen stack">
      <header className="head photos-head">
        <div>
          <h1>Photos</h1>
          <p className="muted">
            {room === 0
              ? `Your design, ${designName}, shows no photos.`
              : `Your design, ${designName}, has room for ${countLine(room)}.`}{' '}
            Only you and your helpers can add them.
          </p>
        </div>
      </header>

      {room > 0 ? (
        <>
          <div className="spots-count" aria-live="polite">
            <p>
              <b>{added}</b> of {countLine(room)} added
            </p>
            <div className="fn-track" aria-hidden="true">
              <i style={{ width: `${(added / room) * 100}%`, animation: 'none' }} />
            </div>
          </div>
          <section className="card stack" aria-labelledby="spots-title">
            <div>
              <h2 id="spots-title" className="spots-title">
                {designName} design
              </h2>
              <p className="small muted">
                Each design has its own photo spots. Tap a spot to add or remove its photo.
              </p>
            </div>
            <ul className="spots">
              {spots.map((s) => {
                const photo = photoInSpot(content, s.key)
                const j = jobs[s.key]
                const waits = s.key === 'story' && storyWaits
                return (
                  <li key={s.key} className="spot" data-spot={s.key}>
                    <div className="spot-frame">
                      {photo ? (
                        <img
                          src={mediaUrl(id, photo.id, 400)}
                          alt={photo.alt ?? s.name}
                          loading="lazy"
                          width={photo.w}
                          height={photo.h}
                        />
                      ) : j && j.state !== 'error' ? (
                        <p className="spot-busy" role="status">
                          {j.state === 'preparing' ? 'Preparing…' : `${Math.round(j.progress * 100)}%`}
                        </p>
                      ) : waits ? (
                        <Link className="spot-add" to="/page/story">
                          Write your story first
                        </Link>
                      ) : (
                        <label className="spot-add">
                          <Icon name="plus" size={18} /> Add photo
                          <input
                            type="file"
                            accept="image/*,.heic,.heif"
                            className="sr-only"
                            aria-label={`Add photo: ${s.name}`}
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              e.target.value = ''
                              void add(s.key, file)
                            }}
                          />
                        </label>
                      )}
                    </div>
                    <div className="spot-foot">
                      <span className="spot-name">{s.name}</span>
                      {photo && (
                        <button
                          type="button"
                          className="spot-remove"
                          aria-label={`Remove photo: ${s.name}`}
                          onClick={() => remove(s.key, photo)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {j?.state === 'error' && <p className="error small">{j.error}</p>}
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      ) : (
        <section className="card">
          <p>
            Want photos on your page? <Link to="/page?design=1">Pick a design</Link> that shows them.
          </p>
        </section>
      )}

      {kept.length > 0 && (
        <section className="card kept-note" data-kept>
          <h2 className="spots-title">
            {kept.length === 1 ? '1 photo is kept, not shown' : `${kept.length} photos are kept, not shown`}
          </h2>
          <p className="small muted">
            This design has room for {countLine(room)}.{' '}
            {kept.length === 1 ? 'It comes back' : 'They come back'} if you pick a design with more room.
          </p>
        </section>
      )}
      {!isBuilder(event.data.role) && (
        <ul className="card list more-group">
          <li>
            <Link className="list-row" to="/photos/album">
              <span className="more-icon" style={{ background: '#D7ECF0' }} aria-hidden="true">
                <Icon name="photos" size={20} />
              </span>
              <span className="grow">
                <strong>
                  Photo album <span className="pill pill-draft album-pro">Pro</span>
                </strong>
                <span className="xs muted">
                  All your photos by function. After the day, your link opens it.
                </span>
              </span>
              <Icon name="right" size={18} />
            </Link>
          </li>
        </ul>
      )}
      {id && !isBuilder(event.data.role) && <PhotosDownload eventId={id} count={added + kept.length} />}
    </div>
  )
}
