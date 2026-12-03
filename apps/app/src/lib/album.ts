import { prepare } from './photos'
import { useQuery } from '@tanstack/react-query'
import { api, API_URL, ApiError } from './api'

/** The Pro photo album in the account (build roadmap Part 8d, board AlbumBuilder). */

export interface AlbumSectionInfo {
  /** A function's id; null for "More photos". */
  id: string | null
  name: string
  photos: number
  /** The section's first photo, for its picture in the list. */
  cover: string | null
}
export interface AlbumInfo {
  /** The page's plan includes the album (the server decides). */
  allowed: boolean
  bytes: number
  photos: number
  limit: number
  maxPhotos: number
  /** The day has passed where the page is. */
  canPublish: boolean
  sections: AlbumSectionInfo[]
}
export interface AlbumPhotoInfo {
  id: string
  w: number
  h: number
}

/** A section's name in a link: the function's id, or "none" for "More photos". */
export const sectionKey = (id: string | null) => id ?? 'none'

export const albumPhotoUrl = (
  eventId: string,
  photoId: string,
  file: '600.webp' | '1600.webp' = '600.webp',
) => `${API_URL}/v1/events/${eventId}/album/photos/${photoId}/${file}`

export function useAlbum(id: string | null) {
  return useQuery({
    queryKey: ['album', id],
    queryFn: () => api<AlbumInfo>(`/v1/events/${id}/album`),
    enabled: !!id,
  })
}

export const photosWord = (n: number) => (n === 1 ? '1 photo' : `${n.toLocaleString('en-IN')} photos`)

/** "6.8 GB", "120 MB". */
export const sizeWord = (bytes: number) =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(1)} GB`
    : `${bytes === 0 ? 0 : Math.max(1, Math.round(bytes / 1024 ** 2))} MB`

const MAX_FILE = 30 * 1024 * 1024
/** The full photo is kept as it is when guests' phones can open it; anything else goes up as its large copy. */
const KEPT = ['image/jpeg', 'image/webp']

/** Make the two small copies and send one photo into a section. */
export async function addAlbumPhoto(eventId: string, section: string | null, file: File) {
  if (file.size > MAX_FILE) throw new Error('This photo is too large. A photo can be up to 30 MB.')
  const prepared = await prepare(file, [600, 1600])
  const form = new FormData()
  form.set('width', String(prepared.w))
  form.set('height', String(prepared.h))
  if (section) form.set('fn', section)
  form.set('w600', prepared.blobs[600]!, '600.webp')
  form.set('w1600', prepared.blobs[1600]!, '1600.webp')
  form.set('full', KEPT.includes(file.type) ? file : prepared.blobs[1600]!, 'full')
  let res: Response
  try {
    res = await fetch(`${API_URL}/v1/events/${eventId}/album/photos`, {
      method: 'POST',
      body: form,
      credentials: 'include',
    })
  } catch {
    throw new ApiError(0, 'offline', 'The upload stopped. Check your internet and try again.')
  }
  const data = (await res.json().catch(() => ({}))) as {
    photo?: AlbumPhotoInfo
    error?: { code: string; message: string }
  }
  if (!res.ok || !data.photo)
    throw new ApiError(
      res.status,
      data.error?.code ?? 'error',
      data.error?.message ?? 'The upload didn’t work. Please try again.',
    )
  // The large copy too: face search looks at it without fetching the photo again.
  return { photo: data.photo, large: prepared.blobs[1600]! }
}
