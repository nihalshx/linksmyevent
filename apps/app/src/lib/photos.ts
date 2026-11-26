import type { MediaRef } from '@linksmyevent/content'
import { API_URL, ApiError } from './api'

const WIDTHS = [400, 800, 1600] as const

async function decode(file: File): Promise<{ source: CanvasImageSource; w: number; h: number }> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { source: bmp, w: bmp.width, h: bmp.height }
  } catch {
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return { source: img, w: img.naturalWidth, h: img.naturalHeight }
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
}

/**
 * Resize on the phone before upload (docs/phase-1 task 1.16): three widths, WebP where the browser
 * can make it, JPEG otherwise (older Safari). Re-encoding also drops EXIF, including location.
 */
export async function prepare(file: File) {
  let img
  try {
    img = await decode(file)
  } catch {
    throw new Error('This photo type can’t be opened here. Try a JPEG, or take a screenshot of it.')
  }
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const out: Record<number, Blob> = {}
  for (const w of WIDTHS) {
    const width = Math.min(w, img.w)
    const height = Math.round((img.h / img.w) * width)
    canvas.width = width
    canvas.height = height
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img.source, 0, 0, width, height)
    let blob = await toBlob(canvas, 'image/webp', 0.82)
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', 0.85)
    if (!blob) throw new Error('This photo couldn’t be prepared. Please try another.')
    out[w] = blob
  }
  const full = Math.min(1600, img.w)
  return { blobs: out, w: full, h: Math.round((img.h / img.w) * full) }
}

/** Upload with progress (fetch can't report upload progress yet). */
export function upload(
  eventId: string,
  prepared: Awaited<ReturnType<typeof prepare>>,
  onProgress: (p: number) => void,
) {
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
