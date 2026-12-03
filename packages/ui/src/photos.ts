/**
 * Photos and stickers made small in the browser before upload: couples' photos (phase 1 task 1.16) and the
 * website's own pictures in admin (build roadmap Part 2).
 */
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
export async function preparePhoto(file: File, widths: readonly number[] = WIDTHS) {
  let img
  try {
    img = await decode(file)
  } catch {
    throw new Error('This photo type can’t be opened here. Try a JPEG, or take a screenshot of it.')
  }
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const out: Record<number, Blob> = {}
  for (const w of widths) {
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
    throw new Error('This picture can’t be opened here. Use a PNG with a clear background.')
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
    throw new Error('This browser can’t make WebP pictures. Try Chrome.')
  if (blob.size > 300 * 1024) throw new Error('This sticker is still over 300 KB. Use a simpler picture.')
  return { blob, w, h }
}
