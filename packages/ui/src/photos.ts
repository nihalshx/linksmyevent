/**
 * Photos and stickers made small in the browser before upload: couples' photos (phase 1 task 1.16) and the
 * website's own pictures in admin (build roadmap Part 2).
 */
import { PlainError } from './api'

const WIDTHS = [400, 800, 1600] as const

async function decode(file: Blob): Promise<{ source: CanvasImageSource; w: number; h: number }> {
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
export async function preparePhoto(
  file: Blob,
  widths: readonly number[] = WIDTHS,
  /** Only this part of the picture, as fractions of it (a couple moving and zooming their photo). */
  crop: { x: number; y: number; w: number; h: number } = { x: 0, y: 0, w: 1, h: 1 },
) {
  let img
  try {
    img = await decode(file)
  } catch {
    throw new PlainError('This photo type can’t be opened here. Try a JPEG, or take a screenshot of it.')
  }
  const from = { x: crop.x * img.w, y: crop.y * img.h, w: crop.w * img.w, h: crop.h * img.h }
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const out: Record<number, Blob> = {}
  try {
    for (const w of widths) {
      const width = Math.min(w, Math.round(from.w))
      const height = Math.round((from.h / from.w) * width)
      canvas.width = width
      canvas.height = height
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img.source, from.x, from.y, from.w, from.h, 0, 0, width, height)
      let blob = await toBlob(canvas, 'image/webp', 0.82)
      if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', 0.85)
      if (!blob) throw new PlainError('This photo couldn’t be prepared. Please try another.')
      out[w] = blob
    }
  } finally {
    // Many big photos one after another: a phone runs out of memory if each stays open until it is cleaned up.
    if ('close' in img.source) (img.source as ImageBitmap).close()
    canvas.width = canvas.height = 0
  }
  const full = Math.min(1600, Math.round(from.w))
  return { blobs: out, w: full, h: Math.round((from.h / from.w) * full) }
}

export type PreparedPhoto = Awaited<ReturnType<typeof preparePhoto>>

/**
 * A sticker for the website: one WebP at most 600 px on its longest side, keeping its clear background.
 * Refused (with plain words) when it is still over 300 KB.
 */
export async function prepareSticker(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  let img
  try {
    img = await decode(file)
  } catch {
    throw new PlainError('This picture can’t be opened here. Use a PNG with a clear background.')
  }
  const scale = Math.min(1, 600 / Math.max(img.w, img.h))
  const w = Math.round(img.w * scale)
  const h = Math.round(img.h * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img.source, 0, 0, w, h)
  const blob = await toBlob(canvas, 'image/webp', 0.86)
  if (!blob || blob.type !== 'image/webp')
    throw new PlainError('This browser can’t make WebP pictures. Try Chrome.')
  if (blob.size > 300 * 1024)
    throw new PlainError('This sticker is still over 300 KB. Use a simpler picture.')
  return { blob, w, h }
}

/**
 * The website's own logo (admin → Website → Logo and colour): one WebP that fits in 800 × 240 px, keeping a
 * clear background. Whatever is chosen (PNG, WebP, JPEG or SVG) is drawn into a plain picture here, so an SVG's
 * script or links never leave this browser. A drawing (SVG) is made 160 px tall so it stays sharp.
 */
export async function prepareLogo(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  let img
  try {
    img = await decode(file)
  } catch {
    throw new PlainError('This picture can’t be opened here. Use a PNG, WebP or SVG logo.')
  }
  if (!img.w || !img.h)
    throw new PlainError('This picture has no size. Save the logo as a PNG and try again.')
  const fit = Math.min(800 / img.w, 240 / img.h)
  const scale = file.type === 'image/svg+xml' ? Math.min(fit, 160 / img.h) : Math.min(1, fit)
  const w = Math.max(1, Math.round(img.w * scale))
  const h = Math.max(1, Math.round(img.h * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img.source, 0, 0, w, h)
  for (const quality of [0.92, 0.8]) {
    const blob = await toBlob(canvas, 'image/webp', quality)
    if (!blob || blob.type !== 'image/webp')
      throw new PlainError('This browser can’t make WebP pictures. Try Chrome.')
    if (blob.size <= 100 * 1024) return { blob, w, h }
  }
  throw new PlainError('This logo is still over 100 KB. Use a simpler picture.')
}

/**
 * The small icon in the browser tab: a square 192 px PNG. A picture that is not square is centred on a clear
 * square, never stretched. Like the logo, an SVG is drawn into a plain picture first.
 */
export async function prepareIcon(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  let img
  try {
    img = await decode(file)
  } catch {
    throw new PlainError('This picture can’t be opened here. Use a square PNG or SVG.')
  }
  if (!img.w || !img.h)
    throw new PlainError('This picture has no size. Save the icon as a PNG and try again.')
  const side = 192
  const scale = Math.min(side / img.w, side / img.h)
  const w = Math.round(img.w * scale)
  const h = Math.round(img.h * scale)
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img.source, (side - w) / 2, (side - h) / 2, w, h)
  const blob = await toBlob(canvas, 'image/png', 1)
  if (!blob) throw new PlainError('This picture couldn’t be prepared. Please try another.')
  if (blob.size > 60 * 1024) throw new PlainError('This icon is still over 60 KB. Use a simpler picture.')
  return { blob, w: side, h: side }
}
