import type { EventContent, MediaRef } from '@linksmyevent/content'
import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Empty, errorMessage, ErrorState, Icon, Loading, useToast } from '@linksmyevent/ui'
import { api, mediaUrl } from '../lib/api'
import { prepare, upload } from '../lib/photos'
import { PhotosDownload } from '../components/PhotosDownload'
import { useCurrentEventId, useEvent, useSaveContent } from '../lib/queries'
import type { EventView } from '../lib/types'

interface Job {
  key: string
  name: string
  progress: number
  state: 'preparing' | 'uploading' | 'error'
  error?: string
}

export default function Photos() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const save = useSaveContent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const [jobs, setJobs] = useState<Job[]>([])
  const chain = useRef(Promise.resolve())

  if (event.isLoading) return <Loading />
  if (event.error || !event.data || !id)
    return <ErrorState error={event.error} retry={() => event.refetch()} />
  const content = event.data.content
  const photos = content.album.photos

  /** Saves run one after another on the latest content, so parallel uploads never overwrite each other. */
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
  }

  const update = (key: string, patch: Partial<Job>) =>
    setJobs((all) => all.map((j) => (j.key === key ? { ...j, ...patch } : j)))

  async function add(files: FileList | null) {
    if (!files?.length) return
    const list = [...files].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    const fresh = list.map((f) => ({
      key: `${f.name}-${f.size}-${Math.random()}`,
      name: f.name,
      progress: 0,
      state: 'preparing' as const,
    }))
    setJobs((all) => [...all, ...fresh])
    // Two at a time: fast on 4G without choking older phones.
    let next = 0
    const work = async () => {
      while (next < list.length) {
        const i = next++
        const file = list[i]!
        const job = fresh[i]!
        try {
          const prepared = await prepare(file)
          update(job.key, { state: 'uploading' })
          const media = await upload(id!, prepared, (p) => update(job.key, { progress: p }))
          setJobs((all) => all.filter((j) => j.key !== job.key))
          change((c) => {
            c.album.photos.push(media)
            if (!c.cover.photo) c.cover.photo = media
          })
        } catch (e) {
          update(job.key, { state: 'error', error: e instanceof Error ? e.message : errorMessage(e) })
        }
      }
    }
    await Promise.all([work(), work()])
  }

  function move(index: number, by: -1 | 1) {
    change((c) => {
      const [p] = c.album.photos.splice(index, 1)
      c.album.photos.splice(index + by, 0, p!)
    })
  }

  async function remove(photo: MediaRef) {
    if (!confirm('Delete this photo from your page?')) return
    change((c) => {
      c.album.photos = c.album.photos.filter((p) => p.id !== photo.id)
      if (c.cover.photo?.id === photo.id) c.cover.photo = c.album.photos[0]
      if (c.story?.photo?.id === photo.id) delete c.story.photo
    }, 'Photo deleted')
    chain.current = chain.current.then(() =>
      api(`/v1/events/${id}/media/${photo.id}`, { method: 'DELETE' }).then(
        () => undefined,
        () => undefined,
      ),
    )
  }

  return (
    <div className="screen stack">
      <header className="head photos-head">
        <div>
          <h1>Photos</h1>
          <p className="muted">Only you can add photos. Guests can look, not upload.</p>
        </div>
      </header>
      <label className="btn btn-primary btn-lg btn-block upload-btn">
        <Icon name="plus" /> Add photos
        <input
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          className="sr-only"
          onChange={(e) => void add(e.target.files).then(() => (e.target.value = ''))}
        />
      </label>
      {photos.length > 0 && (
        <p className="small muted">
          {photos.length === 1 ? '1 photo in your album' : `${photos.length} photos in your album`}
        </p>
      )}

      {jobs.length > 0 && (
        <ul className="card" aria-live="polite" style={{ gap: 10 }}>
          {jobs.map((j) => (
            <li key={j.key} className="stack" style={{ gap: 6 }}>
              <div className="spread small">
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {j.name}
                </span>
                <span className="muted">
                  {j.state === 'preparing'
                    ? 'Preparing…'
                    : j.state === 'uploading'
                      ? `${Math.round(j.progress * 100)}%`
                      : ''}
                </span>
              </div>
              {j.state === 'error' ? (
                <p className="error small">{j.error}</p>
              ) : (
                <div className="fn-track" aria-hidden="true">
                  <i style={{ width: `${Math.max(4, j.progress * 100)}%`, animation: 'none' }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {photos.length === 0 && jobs.length === 0 ? (
        <section className="card">
          <Empty icon="photos" title="Add your favourite photos">
            <p className="small">
              Your engagement, pre-wedding shoot, or family pictures. They’re made smaller on your phone
              first, so they upload fast.
            </p>
          </Empty>
        </section>
      ) : (
        <ul className="photo-grid">
          {photos.map((p, i) => (
            <li key={p.id} className="photo">
              <img
                src={mediaUrl(id, p.id, 400)}
                alt={p.alt ?? `Photo ${i + 1}`}
                loading="lazy"
                width={p.w}
                height={p.h}
              />
              {content.cover.photo?.id === p.id && <span className="photo-badge">Cover</span>}
              <div className="photo-tools">
                <button
                  type="button"
                  aria-label="Use as cover photo"
                  onClick={() => change((c) => (c.cover.photo = p), 'Cover photo changed')}
                  disabled={content.cover.photo?.id === p.id}
                >
                  <Icon name="star" size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Move earlier"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                >
                  <Icon name="left" size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Move later"
                  onClick={() => move(i, 1)}
                  disabled={i === photos.length - 1}
                >
                  <Icon name="right" size={18} />
                </button>
                <button type="button" aria-label="Delete photo" onClick={() => void remove(p)}>
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {id && <PhotosDownload eventId={id} count={photos.length} />}
    </div>
  )
}
