import { ALBUM_ZIP_BYTES, ALBUM_ZIP_PHOTOS } from './limits'
import type { EventContent, PhotoAlbum } from './schema'

/**
 * The Pro photo album (build roadmap Part 8d, plan 2026-12-03-pro-album-faces): what the content says about it,
 * its sections, how a download is cut into ZIP files, and taking the location out of a full-size photo.
 */

/** The album's switches (all off for pages without one). */
export function photoAlbumOf(content: EventContent): PhotoAlbum {
  const a = content.photoAlbum
  return { on: a?.on ?? false, faces: a?.faces ?? false, ...(a?.cover ? { cover: a.cover } : {}) }
}

/** The album can open at the page link once the day has passed where the page is. */
export function albumCanPublish(content: EventContent, now: Date = new Date()): boolean {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: content.timeZone ?? 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
  return today > content.mainDate
}

export interface AlbumSection {
  /** A function's id; null for photos that belong to none ("More photos"). */
  id: string | null
  name: string
}

export const MORE_PHOTOS = 'More photos'

/** One section per function, in page order, then "More photos". */
export function albumSections(content: EventContent): AlbumSection[] {
  return [...content.functions.map((f) => ({ id: f.id, name: f.name })), { id: null, name: MORE_PHOTOS }]
}

/** Photos in ZIP-sized groups, order kept: at most 300 photos and 1 GB each. */
export function zipParts<T extends { bytes: number }>(photos: T[]): T[][] {
  const parts: T[][] = []
  let size = 0
  for (const p of photos) {
    const last = parts.at(-1)
    if (!last || last.length >= ALBUM_ZIP_PHOTOS || size + p.bytes > ALBUM_ZIP_BYTES) {
      parts.push([p])
      size = p.bytes
    } else {
      last.push(p)
      size += p.bytes
    }
  }
  return parts
}

const EXIF = [0x45, 0x78, 0x69, 0x66, 0, 0] // "Exif\0\0"
const XMP = 'http://ns.adobe.com/xap/1.0/'
const GPS_TAG = 0x8825
/** Bytes per value, by EXIF type (1 byte … 12 double). */
const TYPE_SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8]

/** Blank the GPS list inside one EXIF part. `start` is where its TIFF data begins. */
function blankGps(out: Uint8Array, start: number, end: number) {
  const little = out[start] === 0x49 && out[start + 1] === 0x49
  const big = out[start] === 0x4d && out[start + 1] === 0x4d
  if (!little && !big) return
  const u16 = (at: number) => (little ? out[at]! | (out[at + 1]! << 8) : (out[at]! << 8) | out[at + 1]!)
  const u32 = (at: number) =>
    (little
      ? out[at]! | (out[at + 1]! << 8) | (out[at + 2]! << 16) | (out[at + 3]! << 24)
      : (out[at]! << 24) | (out[at + 1]! << 16) | (out[at + 2]! << 8) | out[at + 3]!) >>> 0
  const inside = (at: number, length: number) => at >= start && at + length <= end
  const ifd0 = start + u32(start + 4)
  if (!inside(ifd0, 2)) return
  const count = u16(ifd0)
  for (let i = 0; i < count; i++) {
    const entry = ifd0 + 2 + i * 12
    if (!inside(entry, 12)) return
    if (u16(entry) !== GPS_TAG) continue
    const gps = start + u32(entry + 8)
    if (!inside(gps, 2)) return
    const n = u16(gps)
    if (!inside(gps + 2, n * 12)) return
    for (let j = 0; j < n; j++) {
      const e = gps + 2 + j * 12
      const bytes = (TYPE_SIZE[u16(e + 2)] ?? 0) * u32(e + 4)
      const at = start + u32(e + 8)
      // Values longer than four bytes sit elsewhere in the part: blank them there.
      if (bytes > 4 && inside(at, bytes)) out.fill(0, at, at + bytes)
    }
    out.fill(0, gps, gps + 2 + n * 12)
    return
  }
}

const tag = (b: Uint8Array, at: number) => String.fromCharCode(b[at]!, b[at + 1]!, b[at + 2]!, b[at + 3]!)
const isWebp = (b: Uint8Array) => b.length >= 12 && tag(b, 0) === 'RIFF' && tag(b, 8) === 'WEBP'

/** A WebP without its EXIF and XMP parts (where a location would be). The picture's own parts are not touched. */
function stripWebp(photo: Uint8Array): Uint8Array {
  const view = new DataView(photo.buffer, photo.byteOffset, photo.byteLength)
  const keep: [number, number][] = []
  let dropped = false
  let at = 12
  while (at + 8 <= photo.length) {
    const size = view.getUint32(at + 4, true)
    const end = at + 8 + size + (size % 2)
    if (end > photo.length + (size % 2)) return photo
    const name = tag(photo, at)
    if (name === 'EXIF' || name === 'XMP ') dropped = true
    else keep.push([at, Math.min(end, photo.length)])
    at = end
  }
  if (!dropped) return photo
  const out = new Uint8Array(12 + keep.reduce((n, [a, b]) => n + (b - a), 0))
  out.set(photo.subarray(0, 12))
  let to = 12
  for (const [a, b] of keep) {
    out.set(photo.subarray(a, b), to)
    // The header's switches for "has EXIF" and "has XMP" go off.
    if (tag(photo, a) === 'VP8X' && b - a > 8) out[to + 8] = out[to + 8]! & ~(0x08 | 0x04)
    to += b - a
  }
  new DataView(out.buffer).setUint32(4, out.length - 8, true)
  return out
}

/**
 * A full-size photo without where it was taken: the GPS values in its EXIF are blanked (nothing else moves, so
 * the picture and which way up it is stay exactly the same), and an XMP part that carries a location is left
 * out. A WebP loses its EXIF and XMP parts whole. Anything else, or a file cut short, comes back as it is.
 */
export function stripLocation(photo: Uint8Array): Uint8Array {
  if (isWebp(photo)) return stripWebp(photo)
  if (photo.length < 4 || photo[0] !== 0xff || photo[1] !== 0xd8) return photo
  const out = new Uint8Array(photo)
  const drop: [number, number][] = []
  let at = 2
  while (at + 4 <= out.length && out[at] === 0xff) {
    const marker = out[at + 1]!
    // The picture's own data starts here: nothing after it is a header part.
    if (marker === 0xda || marker === 0xd9) break
    const length = (out[at + 2]! << 8) | out[at + 3]!
    const end = at + 2 + length
    if (length < 2 || end > out.length) return photo
    if (marker === 0xe1) {
      const body = at + 4
      if (EXIF.every((b, i) => out[body + i] === b)) blankGps(out, body + 6, end)
      else {
        let head = ''
        for (let i = body; i < Math.min(end, body + XMP.length); i++) head += String.fromCharCode(out[i]!)
        if (head === XMP) {
          let text = ''
          for (let i = body; i < end; i++) text += String.fromCharCode(out[i]!)
          if (text.includes('GPS')) drop.push([at, end])
        }
      }
    }
    at = end
  }
  if (!drop.length) return out
  const kept = new Uint8Array(out.length - drop.reduce((n, [a, b]) => n + (b - a), 0))
  let from = 0
  let to = 0
  for (const [a, b] of drop) {
    kept.set(out.subarray(from, a), to)
    to += a - from
    from = b
  }
  kept.set(out.subarray(from), to)
  return kept
}
