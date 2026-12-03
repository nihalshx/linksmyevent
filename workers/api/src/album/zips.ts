import { albumSections, zipParts, type EventContent } from '@linksmyevent/content'

/**
 * How an album is cut into ZIP files (build roadmap Part 8d, board DownloadAll): at most 300 photos and 1 GB
 * each. The couple gets the whole album, a folder per function; guests get one function at a time.
 */

export interface ZipPhoto {
  r2Key: string
  bytes: number
  mime: string
  fn: string | null
}
export interface ZipEntry {
  /** The file's name inside the ZIP. */
  path: string
  r2Key: string
  bytes: number
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/webp': 'webp' }
/** "Haldi" → "haldi"; a name with no Latin letters or digits → "photos". */
export const fileSlug = (name: string) =>
  name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'photos'
/** A folder name any computer accepts. */
const folderName = (name: string) =>
  [...name]
    .map((ch) => (ch.charCodeAt(0) < 32 || '\\/:*?"<>|'.includes(ch) ? ' ' : ch))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '') || 'Photos'

export interface ZipSection {
  /** A function's id, or "none" for "More photos". */
  key: string
  name: string
  /** Each photo, named `haldi-0001.jpg` in upload order. */
  entries: ZipEntry[]
}

/** The album's photos by section in page order, each with its file name. Sections without photos are left out. */
export function zipSections(content: EventContent, photos: ZipPhoto[]): ZipSection[] {
  const sections = albumSections(content).map((s) => ({ ...s, photos: [] as ZipPhoto[] }))
  const byId = new Map(sections.map((s) => [s.id, s]))
  const rest = sections.at(-1)!
  for (const p of photos) (byId.get(p.fn) ?? rest).photos.push(p)
  return sections
    .filter((s) => s.photos.length)
    .map((s) => {
      const slug = fileSlug(s.name)
      return {
        key: s.id ?? 'none',
        name: s.name,
        entries: s.photos.map((p, i) => ({
          path: `${slug}-${String(i + 1).padStart(4, '0')}.${EXT[p.mime] ?? 'jpg'}`,
          r2Key: p.r2Key,
          bytes: p.bytes,
        })),
      }
    })
}

/** The whole album for the couple: a folder per section, cut into parts. */
export function albumZipParts(sections: ZipSection[]): ZipEntry[][] {
  const used = new Map<string, number>()
  const all = sections.flatMap((s) => {
    // Two functions with one name get "Dinner" and "Dinner 2".
    const base = folderName(s.name)
    const n = (used.get(base.toLowerCase()) ?? 0) + 1
    used.set(base.toLowerCase(), n)
    const folder = n === 1 ? base : `${base} ${n}`
    return s.entries.map((e) => ({ ...e, path: `${folder}/${e.path}` }))
  })
  return zipParts(all)
}

/** What guests are offered: each section's parts. */
export function guestZips(sections: ZipSection[]) {
  return sections.flatMap((s) => {
    const parts = zipParts(s.entries)
    return parts.map((entries, i) => ({
      section: s.key,
      name: s.name,
      part: i + 1,
      of: parts.length,
      photos: entries.length,
      bytes: entries.reduce((n, e) => n + e.bytes, 0),
      entries,
    }))
  })
}
