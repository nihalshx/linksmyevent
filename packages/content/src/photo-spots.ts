import { z } from 'zod'
import type { EventContent, MediaRef } from './schema'

/**
 * Photos follow the design (build roadmap Part 8d, owner 3 Dec 2026). Each design says how many photos it
 * shows: a cover, one beside the story, and a number in the gallery. The content keeps every photo a couple
 * added (`cover.photo`, `story.photo`, `album.photos`); a design with less room simply shows fewer, so
 * switching designs never loses one (golden rule 2).
 */
export const PhotoSpotsSchema = z.object({
  cover: z.boolean(),
  story: z.boolean(),
  gallery: z.number().int().min(0).max(24),
})
export type PhotoSpots = z.infer<typeof PhotoSpotsSchema>

/** What a design stored before designs declared their spots is read as. */
export const DEFAULT_PHOTO_SPOTS: PhotoSpots = { cover: true, story: true, gallery: 4 }

export const spotCount = (s: PhotoSpots) => (s.cover ? 1 : 0) + (s.story ? 1 : 0) + s.gallery

/** The spots in the order the Photos tab shows them. */
export function spotList(s: PhotoSpots): { key: string; name: string }[] {
  return [
    ...(s.cover ? [{ key: 'cover', name: 'Cover photo' }] : []),
    ...(s.story ? [{ key: 'story', name: 'Our story' }] : []),
    ...Array.from({ length: s.gallery }, (_, i) => ({ key: `gallery-${i + 1}`, name: `Gallery ${i + 1}` })),
  ]
}

/** The photos guests see with this design, and the ones kept but not shown. A photo used twice counts once. */
export function photosByUse(content: EventContent, s: PhotoSpots): { shown: MediaRef[]; kept: MediaRef[] } {
  const shown: MediaRef[] = []
  const kept: MediaRef[] = []
  const seen = new Set<string>()
  const put = (photo: MediaRef | undefined, visible: boolean) => {
    if (!photo || seen.has(photo.id)) return
    seen.add(photo.id)
    ;(visible ? shown : kept).push(photo)
  }
  // Shown ones first, so a photo that is both the cover and in the gallery counts as shown.
  if (s.cover) put(content.cover.photo, true)
  if (s.story) put(content.story?.photo, true)
  content.album.photos.slice(0, s.gallery).forEach((p) => put(p, true))
  put(content.cover.photo, false)
  put(content.story?.photo, false)
  content.album.photos.slice(s.gallery).forEach((p) => put(p, false))
  return { shown, kept }
}

/** The content as a design with these spots may draw it. The stored content is not changed. */
export function fitToSpots<C extends EventContent>(content: C, s: PhotoSpots): C {
  const { photo: _cover, ...cover } = content.cover
  const story = content.story
  const { photo: _story, ...storyWithout } = story ?? { text: '' }
  return {
    ...content,
    cover: s.cover ? content.cover : cover,
    ...(story ? { story: s.story ? story : storyWithout } : {}),
    album: { ...content.album, photos: content.album.photos.slice(0, s.gallery) },
  }
}

const galleryIndex = (key: string) => {
  const m = /^gallery-(\d+)$/.exec(key)
  return m ? Number(m[1]) - 1 : -1
}

/** The photo in one spot (`cover`, `story`, `gallery-1` …), if it has one. */
export function photoInSpot(content: EventContent, key: string): MediaRef | undefined {
  if (key === 'cover') return content.cover.photo
  if (key === 'story') return content.story?.photo
  return content.album.photos[galleryIndex(key)]
}

/**
 * Put a photo in a spot, or take it out (`undefined`). Changes the content it is given, as the editor's drafts
 * do. A new gallery photo takes the next place; taking one out moves the rest up. The story's photo waits until
 * the story has words, because a story is not saved without them.
 */
export function setSpotPhoto(content: EventContent, key: string, photo: MediaRef | undefined): void {
  if (key === 'cover') {
    if (photo) content.cover.photo = photo
    else delete content.cover.photo
  } else if (key === 'story') {
    if (!content.story) return
    if (photo) content.story.photo = photo
    else delete content.story.photo
  } else {
    const i = galleryIndex(key)
    if (i < 0) return
    if (!photo) content.album.photos.splice(i, 1)
    else if (i < content.album.photos.length) content.album.photos[i] = photo
    else content.album.photos.push(photo)
  }
}

/** Whether any part of the page still uses this photo (its file can go when none does). */
export const photoUsed = (content: EventContent, id: string) =>
  content.cover.photo?.id === id ||
  content.story?.photo?.id === id ||
  content.album.photos.some((p) => p.id === id)
