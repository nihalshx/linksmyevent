import type { MediaRef } from '@linksmyevent/content'
import type { PreparedPhoto } from '@linksmyevent/ui'
import { API_URL, ApiError } from './api'

const WIDTHS = [400, 800, 1600] as const

/** Resized in the browser before upload; shared with admin's website photos (packages/ui). */
export { preparePhoto as prepare } from '@linksmyevent/ui'

/** Upload with progress (fetch can't report upload progress yet). */
export function upload(eventId: string, prepared: PreparedPhoto, onProgress: (p: number) => void) {
  const form = new FormData()
  form.set('width', String(prepared.w))
  form.set('height', String(prepared.h))
  for (const w of WIDTHS) form.set(`w${w}`, prepared.blobs[w]!, `${w}.webp`)
  return new Promise<MediaRef>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_URL}/v1/events/${eventId}/media`)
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
