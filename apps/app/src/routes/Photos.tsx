import {
  freeSpotFor,
  movePhoto,
  photoFiles,
  photoForShape,
  photoInSpot,
  photosByUse,
  planPhotos,
  setSpotPhoto,
  spotCount,
  spotList,
  spotOfPhoto,
  spotShape,
  type EventContent,
  type MediaRef,
} from '@linksmyevent/content'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { errorMessage, ErrorState, Icon, Loading, PlainError, useToast } from '@linksmyevent/ui'
import { api, ApiError, mediaUrl } from '../lib/api'
import { inTurn, setProgress, setSaid, unsurePhotos, usePhotoWork } from '../lib/photo-work'
import { cut, prepare, upload, type Crop } from '../lib/photos'
import { PhotosDownload } from '../components/PhotosDownload'
import { PhotoSheet } from '../components/PhotoSheet'
import { useCurrentEventId, useEvent, useSaveContent } from '../lib/queries'
import { isBuilder } from '../lib/role'
import { isOn, turn } from '../lib/sections'
import type { EventView } from '../lib/types'

const countLine = (n: number) => (n === 1 ? '1 photo' : `${n} photos`)

/** A button that opens the phone's photos. */
function Pick({
  className,
  label,
  many = false,
  disabled = false,
  onFiles,
  children,
}: {
  className: string
  label?: string
  many?: boolean
  disabled?: boolean
  onFiles: (files: File[]) => void
  children: React.ReactNode
}) {
  return (
    <label className={className} data-disabled={disabled || undefined}>
      {children}
      <input
        type="file"
        accept="image/*,.heic,.heif"
        className="sr-only"
        multiple={many}
        disabled={disabled}
        {...(label ? { 'aria-label': label } : {})}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          if (files.length) onFiles(files)
        }}
      />
    </label>
  )
}

/**
 * Photos follow the design (build roadmap Part 8d, board AppPhotos), and arrange themselves (owner, 26 Dec 2026):
 * pick many at once and each goes to the spot it fits best. Tap one to move it, zoom it or put it elsewhere. Photos
 * a design has no room for are kept, and come back with a design that has.
 */
export default function Photos() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const save = useSaveContent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const { busy, said: errors } = usePhotoWork(id)
  const [open, setOpen] = useState<string | null>(null)

  if (event.isLoading) return <Loading />
  if (event.error || !event.data || !id)
    return <ErrorState error={event.error} retry={() => event.refetch()} />
  const { content, designName, photoSpots } = event.data
  const spots = spotList(photoSpots)
  const room = spotCount(photoSpots)
  const { kept } = photosByUse(content, photoSpots)
  const added = spots.filter((s) => photoInSpot(content, s.key)).length
  const storyWaits = !content.story
  const free = spots.filter((s) => !photoInSpot(content, s.key) && (s.key !== 'story' || !storyWaits)).length
  const working = Object.keys(busy).length > 0

  const now = () => qc.getQueryData<EventView>(['event', id])?.content ?? content

  /**
   * Saves run one after another on the latest content, so two uploads never overwrite each other. Files that no
   * part of the page needs any more go too. A failed save is thrown, for the caller to say.
   */
  function change(fn: (c: EventContent) => void) {
    return inTurn(id!, async () => {
      const before = now()
      const next = structuredClone(before)
      fn(next)
      await save.mutateAsync(next)
      const used = new Set(photoFiles(next))
      await Promise.all(
        photoFiles(before)
          .filter((file) => !used.has(file))
          .map(drop),
      )
    })
  }
  const drop = (file: string) =>
    api(`/v1/events/${id}/media/${file}`, { method: 'DELETE' }).catch(() => undefined)

  /** A photo just stored goes on the page. When it can't, its file goes again. */
  async function place(media: MediaRef, fn: (c: EventContent) => void) {
    try {
      await change(fn)
    } catch (e) {
      if (!(e instanceof ApiError) || e.status > 0) await drop(media.id)
      else {
        // The connection dropped: the page may have been saved all the same. Ask, now or before the next photo.
        unsurePhotos(id!).add(media.id)
        const saved = await settle().catch(() => null)
        if (saved?.includes(media.id)) return
      }
      throw e
    }
  }
  /** Look at the page as it is stored, and clear away photos it never got. Answers with the pictures it has. */
  const settle = () =>
    inTurn(id!, async () => {
      const waiting = unsurePhotos(id!)
      if (!waiting.size) return null
      const { event } = await api<{ event: EventView }>(`/v1/events/${id}`)
      qc.setQueryData(['event', id], event)
      const has = photoFiles(event.content)
      for (const file of [...waiting]) {
        if (!has.includes(file)) await api(`/v1/events/${id}/media/${file}`, { method: 'DELETE' })
        waiting.delete(file)
      }
      return has
    })
  /** Do something to a photo wherever it is by now: it may have been moved while the phone was busy. */
  const where = (c: EventContent, photo: MediaRef, key: string) => {
    const at = spotOfPhoto(c, photo, key)
    if (!at) throw new PlainError('That photo is not on your page any more.')
    return at
  }

  const change1 = (fn: (c: EventContent) => void, message: string) =>
    change(fn).then(
      () => toast(message),
      (e) => toast(errorMessage(e), 'error'),
    )

  const progress = (key: string, p: number | null) => setProgress(id, key, p)
  const noPlace = () => new PlainError(`${designName} has no free place for this photo.`)

  /** Many photos at once: each goes where it fits best, up to the room the design has. */
  async function addMany(files: File[]) {
    setSaid(id!, [])
    const said: string[] = []
    const ready: { prepared: Awaited<ReturnType<typeof prepare>> }[] = []
    const free = planPhotos(
      now(),
      photoSpots,
      files.map(() => ({ w: 3, h: 4 })),
    ).filter(Boolean) as string[]
    for (const key of free) progress(key, 0)
    for (const file of files.slice(0, free.length)) {
      try {
        ready.push({ prepared: await prepare(file) })
      } catch (e) {
        said.push(errorMessage(e))
      }
    }
    const plan = planPhotos(
      now(),
      photoSpots,
      ready.map((r) => r.prepared),
    )
    const order = spots.map((s) => s.key)
    const jobs = ready
      .map((r, i) => ({ ...r, key: plan[i] }))
      .filter((j): j is typeof j & { key: string } => Boolean(j.key))
      .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    for (const key of free) if (!jobs.some((j) => j.key === key)) progress(key, null)
    let put = 0
    // One after another, in the order of the page: the gallery fills without a gap.
    for (const { key, prepared } of jobs) {
      try {
        await settle()
        const media = await upload(id!, prepared, (p) => progress(key, p))
        await place(media, (c) => {
          const at = freeSpotFor(c, photoSpots, key, media)
          if (!at) throw noPlace()
          setSpotPhoto(c, at, media)
        })
        put++
      } catch (e) {
        said.push(errorMessage(e))
      }
      progress(key, null)
    }
    const over = files.length - free.length
    if (over > 0)
      said.push(
        `${countLine(over)} had no place: ${designName} shows ${countLine(room)}. Tap a photo to change it for another.`,
      )
    setSaid(id!, [...new Set(said)])
    if (put) toast(put === 1 ? 'Photo added' : `${put} photos added and arranged`)
  }

  /** One photo for one spot: the first, or in place of the one that is there. */
  async function addTo(key: string, file: File, old?: MediaRef) {
    setSaid(id!, [])
    progress(key, 0)
    try {
      const prepared = await prepare(file)
      await settle()
      const media = await upload(id!, prepared, (p) => progress(key, p), old ? { insteadOf: old.id } : {})
      await place(media, (c) => {
        const at = old ? where(c, old, key) : freeSpotFor(c, photoSpots, key, media)
        if (!at) throw noPlace()
        setSpotPhoto(c, at, media)
      })
      toast(old ? 'Photo changed' : 'Photo added')
    } catch (e) {
      // A message under the screen's edge is easy to miss: this one spot may be far down the page.
      toast(errorMessage(e), 'error')
    }
    progress(key, null)
  }

  async function keepCut(key: string, photo: MediaRef, crop: Crop) {
    const media = await cut(id!, photo.full ?? photo, crop)
    await place(media, (c) =>
      setSpotPhoto(c, where(c, photo, key), { ...media, ...(photo.alt ? { alt: photo.alt } : {}) }),
    )
    toast('Photo saved')
  }

  function remove(key: string, photo: MediaRef) {
    if (!confirm('Remove this photo from your page?')) return
    setOpen(null)
    void change1((c) => setSpotPhoto(c, where(c, photo, key), undefined), 'Photo removed')
  }

  const opened = open ? photoInSpot(content, open) : undefined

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
        <section className="card stack photos-card" aria-label="Photos on your page">
          <div className="spots-count" aria-live="polite">
            <p>
              <b>{added}</b> of {countLine(room)} added
            </p>
            <div className="fn-track" aria-hidden="true">
              <i style={{ width: `${(added / room) * 100}%`, animation: 'none' }} />
            </div>
          </div>
          {free > 0 && (
            <div className="photos-add">
              <Pick className="btn btn-primary btn-lg btn-block" many disabled={working} onFiles={addMany}>
                <Icon name="plus" /> {working ? 'Adding…' : 'Add photos'}
              </Pick>
              <p className="small muted">
                Pick {free === 1 ? 'one' : `up to ${free}`}. We put each one where it fits best.
              </p>
            </div>
          )}
          {errors.map((e) => (
            <p key={e} className="error small" role="alert">
              {e}
            </p>
          ))}
          {photoSpots.gallery > 0 && content.album.photos.length > 0 && !isOn(content, 'album') && (
            <div className="gallery-off" role="status">
              <p className="small">Guests don’t see the gallery: it is hidden.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void change1((c) => turn(c, 'album', true), 'The gallery is on your page')}
              >
                Show the gallery
              </button>
            </div>
          )}
          {added > 0 && (
            <p className="small photos-hint">
              <Icon name="edit" size={18} /> Tap a photo to move it, zoom it or change its place.
            </p>
          )}
          <ul className="spots">
            {spots.map((s) => {
              const photo = photoInSpot(content, s.key)
              const shape = spotShape(photoSpots, s.key)
              const seen = photo && photoForShape(photo, shape)
              const p = busy[s.key]
              return (
                <li key={s.key} className="spot" data-spot={s.key}>
                  <div className="spot-frame" style={{ aspectRatio: String(Math.max(shape, 0.56)) }}>
                    {p !== undefined ? (
                      <p className="spot-busy" role="status">
                        {p === 0 ? 'Preparing…' : `${Math.round(p * 100)}%`}
                      </p>
                    ) : seen ? (
                      <button
                        type="button"
                        className="spot-open"
                        aria-label={`Change photo: ${s.name}`}
                        onClick={() => setOpen(s.key)}
                      >
                        <img
                          src={mediaUrl(id, seen.id, 400)}
                          alt={seen.alt ?? s.name}
                          loading="lazy"
                          width={seen.w}
                          height={seen.h}
                        />
                        <span className="spot-edit" aria-hidden="true">
                          <Icon name="edit" size={16} />
                        </span>
                      </button>
                    ) : s.key === 'story' && storyWaits ? (
                      <Link className="spot-add" to="/page/story">
                        Write your story first
                      </Link>
                    ) : (
                      <Pick
                        className="spot-add"
                        label={`Add photo: ${s.name}`}
                        disabled={working}
                        onFiles={(files) => void addTo(s.key, files[0]!)}
                      >
                        <Icon name="plus" size={18} /> Add photo
                      </Pick>
                    )}
                  </div>
                  <span className="spot-name">{s.name}</span>
                </li>
              )
            })}
          </ul>
        </section>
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
      {!isBuilder(event.data.role) && <PhotosDownload eventId={id} count={added + kept.length} />}

      {open && opened && (
        <PhotoSheet
          key={open}
          eventId={id}
          content={content}
          photoSpots={photoSpots}
          spot={open}
          onClose={() => setOpen(null)}
          working={working}
          onCut={(crop) => keepCut(open, opened, crop)}
          onMove={(to) => {
            setOpen(null)
            const there = photoInSpot(content, to)
            void change1(
              (c) => movePhoto(c, where(c, opened, open), there ? where(c, there, to) : to),
              there ? 'Photos swapped' : 'Photo moved',
            )
          }}
          onChange={(file) => {
            setOpen(null)
            void addTo(open, file, opened)
          }}
          onRemove={() => remove(open, opened)}
        />
      )}
    </div>
  )
}
