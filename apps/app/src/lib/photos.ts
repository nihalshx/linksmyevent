import type { MediaRef } from '@linksmyevent/content'
import { preparePhoto, type PreparedPhoto } from '@linksmyevent/ui'
import { API_URL, ApiError } from './api'

const WIDTHS = [400, 800, 1600] as const

/** Resized in the browser before upload; shared with admin's website photos (packages/ui). */
export { preparePhoto as prepare }

/** Upload with progress (fetch can't report upload progress yet). */
export function upload(
  eventId: string,
  prepared: PreparedPhoto,
  onProgress: (p: number) => void = () => undefined,
  /** `cropOf`: the photo this picture was cut from. `insteadOf`: the photo it replaces. */
  place: { cropOf?: string; insteadOf?: string } = {},
) {
  const form = new FormData()
  form.set('width', String(prepared.w))
  form.set('height', String(prepared.h))
  for (const w of WIDTHS) form.set(`w${w}`, prepared.blobs[w]!, `${w}.webp`)
  return new Promise<MediaRef>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_URL}/v1/events/${eventId}/media?${new URLSearchParams(place)}`)
    xhr.withCredentials = true
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
    xhr.onload = () => {
      const data = JSON.parse(xhr.responseText || '{}')
      if (xhr.status >= 200 && xhr.status < 300) resolve(data.media)
      else
        reject(
          new ApiError(
            xhr.status,
            data.error?.code ?? 'error',
            data.error?.message ?? 'The upload didn’t work. Please try again.',
          ),
        )
    }
    xhr.onerror = () =>
      reject(new ApiError(0, 'offline', 'The upload stopped. Check your internet and try again.'))
    xhr.send(form)
  })
}

export type Crop = NonNullable<MediaRef['crop']>

/** The biggest piece of a photo with this shape (width ÷ height), as fractions of the photo. */
export function biggest(photo: { w: number; h: number }, shape: number): { w: number; h: number } {
  const own = photo.w / photo.h
  return own > shape ? { w: shape / own, h: 1 } : { w: 1, h: own / shape }
}

/** How far in a photo may be zoomed: at most 4 times, and never so far that it looks blurred on a phone. */
export const maxZoom = (photo: { w: number; h: number }, shape: number) =>
  Math.max(1, Math.min(4, (biggest(photo, shape).w * photo.w) / 480))

/** The piece at this zoom around this middle point, kept inside the photo. */
export function cropAt(
  photo: { w: number; h: number },
  shape: number,
  zoom: number,
  middle: { x: number; y: number },
): Crop {
  const most = biggest(photo, shape)
  const w = most.w / zoom
  const h = most.h / zoom
  const inside = (v: number, size: number) => Math.min(1 - size, Math.max(0, v - size / 2))
  return { x: inside(middle.x, w), y: inside(middle.y, h), w, h }
}

/** Cut that piece out of the whole photo and store it in the photo's place. The whole photo is kept. */
export async function cut(eventId: string, whole: { id: string; w: number; h: number }, crop: Crop) {
  const res = await fetch(`${API_URL}/v1/events/${eventId}/media/${whole.id}/1600.webp`, {
    credentials: 'include',
  })
  if (!res.ok)
    throw new ApiError(res.status, 'photo_missing', 'We couldn’t open this photo. Please try again.')
  const prepared = await preparePhoto(await res.blob(), WIDTHS, crop)
  const media = await upload(eventId, prepared, undefined, { cropOf: whole.id })
  return { ...media, full: { id: whole.id, w: whole.w, h: whole.h }, crop }
}
