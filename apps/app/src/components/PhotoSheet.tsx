import {
  photoForShape,
  photoInSpot,
  spotList,
  spotShape,
  type EventContent,
  type MediaRef,
  type PhotoSpots,
} from '@linksmyevent/content'
import { errorMessage, Icon, Sheet, useToast } from '@linksmyevent/ui'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { mediaUrl } from '../lib/api'
import { cropAt, maxZoom, type Crop } from '../lib/photos'

const wholeOf = (photo: MediaRef) => photo.full ?? photo

/** How the photo sits in its spot now: the couple's own cut, or the middle of the photo. */
function start(photo: MediaRef, shape: number) {
  const whole = wholeOf(photo)
  const own = photo.crop && photoForShape(photo, shape).id === photo.id ? photo.crop : undefined
  if (!own) return { zoom: 1, x: 0.5, y: 0.5 }
  const most = cropAt(whole, shape, 1, { x: 0.5, y: 0.5 })
  return { zoom: Math.max(1, most.w / own.w), x: own.x + own.w / 2, y: own.y + own.h / 2 }
}

/**
 * One photo of the page (owner, 26 Dec 2026): move and zoom it inside a frame of exactly its spot's shape, put it
 * in another spot, change it for another, or take it off.
 */
export function PhotoSheet({
  eventId,
  content,
  photoSpots,
  spot,
  working,
  onClose,
  onCut,
  onMove,
  onChange,
  onRemove,
}: {
  eventId: string
  content: EventContent
  photoSpots: PhotoSpots
  spot: string
  /** Other photos are on their way: no new one can be picked just now. */
  working: boolean
  onClose: () => void
  onCut: (crop: Crop) => Promise<void>
  onMove: (to: string) => void
  onChange: (file: File) => void
  onRemove: () => void
}) {
  const spots = spotList(photoSpots)
  const photo = photoInSpot(content, spot)!
  const whole = wholeOf(photo)
  const shape = spotShape(photoSpots, spot)
  const most = maxZoom(whole, shape)
  const [at, setAt] = useState(() => start(photo, shape))
  const [touched, setTouched] = useState(false)
  /** Never framed by the couple: the design picks the piece itself, until they save the one in this frame. */
  const framed = Boolean(photo.crop) && photoForShape(photo, shape).id === photo.id
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()
  /** Still open? Closed while saving, it must not close the next photo or keep an error to itself. */
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const frame = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const crop = cropAt(whole, shape, at.zoom, at)

  /** Each step starts from where the photo is by then: two fingers move it twice between two drawings. */
  function put(
    step: (
      now: { zoom: number; x: number; y: number },
      crop: Crop,
    ) => { zoom?: number; x?: number; y?: number },
  ) {
    setTouched(true)
    setAt((now) => {
      const next = step(now, cropAt(whole, shape, now.zoom, now))
      const zoom = Math.min(most, Math.max(1, next.zoom ?? now.zoom))
      const c = cropAt(whole, shape, zoom, { x: next.x ?? now.x, y: next.y ?? now.y })
      return { zoom, x: c.x + c.w / 2, y: c.y + c.h / 2 }
    })
  }

  function down(e: PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  function move(e: PointerEvent) {
    const last = fingers.current.get(e.pointerId)
    if (!last || !frame.current) return
    const others = [...fingers.current.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p)
    const box = frame.current.getBoundingClientRect()
    const spread = (p: { x: number; y: number }) =>
      others[0] ? Math.hypot(p.x - others[0].x, p.y - others[0].y) : 0
    const now = { x: e.clientX, y: e.clientY }
    // One finger moves the photo; with two, each brings half of the move and the space between them zooms.
    const part = others.length ? 0.5 : 1
    const zoomBy = others.length && spread(last) > 0 ? spread(now) / spread(last) : 1
    put((at, crop) => ({
      x: at.x - ((now.x - last.x) / box.width) * crop.w * part,
      y: at.y - ((now.y - last.y) / box.height) * crop.h * part,
      zoom: at.zoom * zoomBy,
    }))
    fingers.current.set(e.pointerId, now)
  }
  const up = (e: PointerEvent) => fingers.current.delete(e.pointerId)

  function keys(e: KeyboardEvent) {
    const by: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const step = by[e.key]
    if (!step) return
    e.preventDefault()
    // The arrow moves the photo, so the piece shown goes the other way.
    put((at, crop) => ({ x: at.x - step[0] * crop.w * 0.05, y: at.y - step[1] * crop.h * 0.05 }))
  }

  /** Save the way it sits now (when it was moved or zoomed), then go on. */
  async function keep(then: () => void, needed = touched) {
    if (!needed) return then()
    setSaving(true)
    setError(null)
    try {
      await onCut(crop)
      if (alive.current) then()
    } catch (e) {
      if (!alive.current) return toast(errorMessage(e), 'error')
      setError(errorMessage(e))
      setSaving(false)
    }
  }

  const name = spots.find((s) => s.key === spot)?.name ?? 'Photo'
  // The other places, and the photos this design has no room for (a swap brings one of those onto the page).
  const others = [
    ...spots.filter((s) => s.key !== spot && (s.key !== 'story' || content.story)),
    ...content.album.photos
      .slice(photoSpots.gallery)
      .map((_, i) => ({ key: `gallery-${photoSpots.gallery + i + 1}`, name: 'Not shown' })),
  ]
  return (
    <Sheet open onClose={onClose} title={name}>
      <div className="stack photo-sheet">
        <p className="small muted">
          Drag the photo to move it{most > 1.05 ? ', and zoom in as you like' : ''}. Save it, and guests see
          exactly what is inside this frame.
        </p>
        <div
          ref={frame}
          className="crop-frame"
          data-crop
          style={{ aspectRatio: String(shape), maxWidth: `min(100%, calc(46dvh * ${shape}))` }}
          role="group"
          tabIndex={0}
          aria-label="Your photo. Use the arrow keys to move it."
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={keys}
        >
          <img
            src={mediaUrl(eventId, whole.id, 800)}
            alt=""
            draggable={false}
            style={{
              width: `${100 / crop.w}%`,
              height: `${100 / crop.h}%`,
              left: `${(-crop.x / crop.w) * 100}%`,
              top: `${(-crop.y / crop.h) * 100}%`,
            }}
          />
        </div>
        {most > 1.05 && (
          <label className="crop-zoom">
            <span className="small">Zoom</span>
            <input
              type="range"
              min={1}
              max={most}
              step={0.01}
              value={at.zoom}
              onChange={(e) => {
                const zoom = Number(e.target.value)
                put(() => ({ zoom }))
              }}
            />
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          onClick={() => void keep(onClose, touched || !framed)}
          disabled={saving}
        >
          {saving ? 'Saving…' : touched || !framed ? 'Save photo' : 'Done'}
        </button>

        {others.length > 0 && (
          <section aria-labelledby="move-h" className="move-to">
            <h3 id="move-h">Put it in another place</h3>
            <ul>
              {others.map((s) => {
                const there = photoInSpot(content, s.key)
                const seen = there && photoForShape(there, spotShape(photoSpots, s.key))
                return (
                  <li key={s.key}>
                    <button type="button" onClick={() => void keep(() => onMove(s.key))} disabled={saving}>
                      <span className="move-pic">
                        {seen ? (
                          <img src={mediaUrl(eventId, seen.id, 400)} alt="" loading="lazy" />
                        ) : (
                          <Icon name="plus" size={18} />
                        )}
                      </span>
                      <span className="sr-only">{seen ? 'Swap with ' : 'Move to '}</span>
                      {s.name}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        <div className="photo-sheet-foot">
          <label className="btn btn-secondary" data-disabled={saving || working || undefined}>
            <Icon name="photos" size={18} /> Change photo
            <input
              type="file"
              accept="image/*,.heic,.heif"
              className="sr-only"
              disabled={saving || working}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) onChange(file)
              }}
            />
          </label>
          <button
            type="button"
            className="btn btn-secondary photo-remove"
            onClick={onRemove}
            disabled={saving}
          >
            <Icon name="trash" size={18} /> Remove
          </button>
        </div>
      </div>
    </Sheet>
  )
}
