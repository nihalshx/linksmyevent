import { photoAlbumOf } from '@linksmyevent/content'
import { errorMessage, ErrorState, Icon, Loading, useToast } from '@linksmyevent/ui'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../lib/api'
import {
  addAlbumPhoto,
  albumPhotoUrl,
  photosWord,
  sectionKey,
  useAlbum,
  type AlbumPhotoInfo,
} from '../lib/album'
import { sendFaces, tidyFaces } from '../lib/faces'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { useSaveSettings } from '../lib/settings'

interface Page {
  photos: AlbumPhotoInfo[]
  next: string | null
}
/** How an upload of many photos is going. */
interface Progress {
  done: number
  total: number
  failed: string[]
}

/**
 * One section of the photo album (board AlbumBuilder): its photos, adding many at once (one after another,
 * so a phone on a slow connection keeps up), choosing some to delete, and picking the album's cover.
 */
export default function AlbumSection() {
  const { id } = useCurrentEventId()
  const { section = 'none' } = useParams()
  const event = useEvent(id)
  const album = useAlbum(id)
  const qc = useQueryClient()
  const save = useSaveSettings(id)
  const toast = useToast()
  const [progress, setProgress] = useState<Progress | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [chosen, setChosen] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const stop = useRef(false)

  const info = album.data?.sections.find((s) => sectionKey(s.id) === section)
  const photos = useInfiniteQuery({
    queryKey: ['album-photos', id, section],
    queryFn: ({ pageParam }) =>
      api<Page>(
        `/v1/events/${id}/album/photos?section=${encodeURIComponent(section)}${pageParam ? `&after=${pageParam}` : ''}`,
      ),
    initialPageParam: '',
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: !!id && !!info && !!album.data?.allowed,
  })

  if (event.isLoading || album.isLoading) return <Loading />
  if (event.error || album.error || !event.data || !album.data || !id)
    return <ErrorState error={event.error ?? album.error} retry={() => void album.refetch()} />
  if (!info || !album.data.allowed)
    return (
      <div className="screen stack">
        <p>We could not find that part of the album.</p>
        <Link className="btn btn-secondary" to="/photos/album">
          Back to the album
        </Link>
      </div>
    )
  const eventId = id
  const sectionId = info.id
  const now = photoAlbumOf(event.data.content)
  const list = photos.data?.pages.flatMap((p) => p.photos) ?? []
  const uploading = progress !== null && progress.done + progress.failed.length < progress.total

  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['album', eventId] }),
      qc.invalidateQueries({ queryKey: ['album-photos', eventId, section] }),
      qc.invalidateQueries({ queryKey: ['event', eventId] }),
      qc.invalidateQueries({ queryKey: ['album-faces', eventId] }),
    ])

  async function add(files: File[]) {
    if (!files.length) return
    stop.current = false
    const state: Progress = { done: 0, total: files.length, failed: [] }
    setProgress({ ...state })
    for (const file of files) {
      if (stop.current) break
      try {
        const added = await addAlbumPhoto(eventId, sectionId, file)
        state.done++
        // Face search: look at the photo here. If that fails the photo is still added, and the album
        // screen offers to look at it later.
        if (now.faces) await sendFaces(eventId, added.photo.id, added.large).catch(() => undefined)
      } catch (err) {
        state.failed.push(errorMessage(err))
        // A full album or a plan that ended: the rest would fail the same way.
        const code = (err as { code?: string }).code
        if (code === 'limit_reached' || code === 'plan') {
          state.total = state.done + state.failed.length
          stop.current = true
        }
      }
      setProgress({ ...state, failed: [...state.failed] })
      if (state.done % 5 === 0) void refresh()
    }
    state.total = state.done + state.failed.length
    setProgress({ ...state, failed: [...state.failed] })
    if (now.faces && state.done) await tidyFaces(eventId)
    await refresh()
  }

  async function removeChosen() {
    if (!chosen.length) return
    if (!confirm(`Delete ${photosWord(chosen.length)} from your album? This can’t be undone.`)) return
    setBusy(true)
    try {
      for (let i = 0; i < chosen.length; i += 50)
        await api(`/v1/events/${eventId}/album/photos/delete`, {
          method: 'POST',
          json: { ids: chosen.slice(i, i + 50) },
        })
      toast(chosen.length === 1 ? 'Photo deleted.' : `${photosWord(chosen.length)} deleted.`)
      setChosen([])
      setSelecting(false)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
      await refresh()
    }
  }

  async function makeCover() {
    const cover = chosen[0]
    if (!cover) return
    setBusy(true)
    try {
      await save({ photoAlbum: { ...now, cover } })
      toast('This photo is now the album’s cover.')
      setChosen([])
      setSelecting(false)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const flip = (photoId: string) =>
    setChosen((all) => (all.includes(photoId) ? all.filter((x) => x !== photoId) : [...all, photoId]))

  return (
    <div className="screen stack album">
      <Link className="link-btn back-link" to="/photos/album">
        <Icon name="back" size={18} /> Photo album
      </Link>
      <header className="album-sec-head">
        <div>
          <h1>{info.name}</h1>
          <p className="muted">{info.photos ? photosWord(info.photos) : 'No photos yet'}</p>
        </div>
        {list.length > 0 && !uploading && (
          <button
            type="button"
            className="btn btn-secondary"
            aria-pressed={selecting}
            onClick={() => {
              setSelecting(!selecting)
              setChosen([])
            }}
          >
            {selecting ? 'Done' : 'Select'}
          </button>
        )}
      </header>

      {!selecting && (
        <label className={`btn btn-primary album-add-btn${uploading ? ' is-busy' : ''}`}>
          <Icon name="plus" size={18} /> Add photos
          <input
            type="file"
            accept="image/*,.heic,.heif"
            multiple
            className="sr-only"
            disabled={uploading}
            aria-label={`Add photos to ${info.name}`}
            onChange={(ev) => {
              const files = Array.from(ev.target.files ?? [])
              ev.target.value = ''
              void add(files)
            }}
          />
        </label>
      )}

      {progress && (
        <section className="card album-progress" role="status">
          {uploading ? (
            <>
              <p>
                Adding photo {Math.min(progress.total, progress.done + progress.failed.length + 1)} of{' '}
                {progress.total}. Keep this screen open.
              </p>
              <div className="fn-track" aria-hidden="true">
                <i
                  style={{
                    width: `${((progress.done + progress.failed.length) / progress.total) * 100}%`,
                    animation: 'none',
                  }}
                />
              </div>
              <button type="button" className="btn btn-secondary" onClick={() => (stop.current = true)}>
                Stop
              </button>
            </>
          ) : (
            <>
              <p>{progress.done ? `${photosWord(progress.done)} added.` : 'No photos were added.'}</p>
              {progress.failed.length > 0 && (
                <p className="error small">
                  {progress.failed.length === 1 ? '1 photo was' : `${progress.failed.length} photos were`} not
                  added. {progress.failed[0]}
                </p>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => setProgress(null)}>
                OK
              </button>
            </>
          )}
        </section>
      )}

      {photos.isLoading ? (
        <Loading />
      ) : photos.error ? (
        <ErrorState error={photos.error} retry={() => void photos.refetch()} />
      ) : (
        <>
          <ul className="album-grid">
            {list.map((p, i) => {
              const picked = chosen.includes(p.id)
              const img = (
                <img
                  src={albumPhotoUrl(eventId, p.id)}
                  alt={`${info.name}, photo ${i + 1}`}
                  loading="lazy"
                  width={p.w}
                  height={p.h}
                />
              )
              return (
                <li key={p.id} data-photo={p.id}>
                  {selecting ? (
                    <button
                      type="button"
                      className="album-pick"
                      aria-pressed={picked}
                      aria-label={`Choose photo ${i + 1}`}
                      onClick={() => flip(p.id)}
                    >
                      {img}
                      <span className="album-tick" aria-hidden="true">
                        {picked && <Icon name="check" size={14} />}
                      </span>
                    </button>
                  ) : (
                    img
                  )}
                  {now.cover === p.id && <span className="pill pill-coming album-cover-tag">Cover</span>}
                </li>
              )
            })}
          </ul>
          {photos.hasNextPage && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={photos.isFetchingNextPage}
              onClick={() => void photos.fetchNextPage()}
            >
              Show more photos
            </button>
          )}
        </>
      )}

      {selecting && (
        <div className="album-selbar" aria-live="polite">
          <p>{chosen.length} selected</p>
          <div>
            {chosen.length === 1 && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => void makeCover()}
              >
                Use as the album cover
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || chosen.length === 0}
              onClick={() => void removeChosen()}
            >
              <Icon name="trash" size={18} /> Delete
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
