import { z } from 'zod'
import type { EventContent, MediaRef } from './schema'

/**
 * Photos follow the design (build roadmap Part 8d, owner 3 Dec 2026). Each design says how many photos it
 * shows: a cover, one beside the story, and a number in the gallery. The content keeps every photo a couple
 * added (`cover.photo`, `story.photo`, `album.photos`); a design with less room simply shows fewer, so
 * switching designs never loses one (golden rule 2).
 */
const shape = z.number().min(0.3).max(3)

export const PhotoSpotsSchema = z.object({
  cover: z.boolean(),
  story: z.boolean(),
  gallery: z.number().int().min(0).max(24),
  /**
   * The shape of each spot, width ÷ height (0.75 is a tall photo). Photos are placed and cut by it. When the
   * gallery list is shorter than the gallery, its last shape repeats.
   */
  shapes: z
    .object({ cover: shape.optional(), story: shape.optional(), gallery: z.array(shape).max(24).optional() })
    .optional(),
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

/** A design that does not say gets a tall photo, the shape nearly every design uses. */
const USUAL_SHAPE = 0.75

/** The shape of one spot, width ÷ height. */
export function spotShape(s: PhotoSpots, key: string): number {
  if (key === 'cover') return s.shapes?.cover ?? USUAL_SHAPE
  if (key === 'story') return s.shapes?.story ?? USUAL_SHAPE
  const list = s.shapes?.gallery ?? []
  return list[galleryIndex(key)] ?? list.at(-1) ?? USUAL_SHAPE
}

/** How far a photo is from a shape: 0 is the same, and twice as wide is as far as twice as tall. */
const misfit = (p: { w: number; h: number }, shape: number) => Math.abs(Math.log(p.w / p.h / shape))

/** What a spot of this shape shows: the couple's cut when it was made for that shape, else the whole photo. */
export function photoForShape(photo: MediaRef, shape: number): MediaRef {
  if (!photo.full || misfit(photo, shape) < 0.1) return photo
  return { ...photo.full, ...(photo.alt === undefined ? {} : { alt: photo.alt }) }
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
  const fit = (photo: MediaRef | undefined, key: string) =>
    photo ? { photo: photoForShape(photo, spotShape(s, key)) } : {}
  return {
    ...content,
    cover: { ...cover, ...(s.cover ? fit(content.cover.photo, 'cover') : {}) },
    ...(story ? { story: { ...storyWithout, ...(s.story ? fit(story.photo, 'story') : {}) } } : {}),
    album: {
      ...content.album,
      photos: content.album.photos
        .slice(0, s.gallery)
        .map((p, i) => photoForShape(p, spotShape(s, `gallery-${i + 1}`))),
    },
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

/**
 * Where new photos go: each one's spot, or null when the design has no room left for it. Taken spots stay as
 * they are. Each free spot, the cover first, takes the photo nearest its shape (owner, 26 Dec 2026: photos
 * arrange themselves). The story's spot waits until the story has words.
 */
export function planPhotos(
  content: EventContent,
  s: PhotoSpots,
  photos: { w: number; h: number }[],
): (string | null)[] {
  const plan: (string | null)[] = photos.map(() => null)
  const free = spotList(s)
    .map((spot) => spot.key)
    .filter((key) => !photoInSpot(content, key) && (key !== 'story' || content.story))
    // The gallery has no gaps: with two photos to add, its next two places are the free ones.
    .slice(0, photos.length)
  for (;;) {
    let best: { key: string; i: number; far: number } | undefined
    for (const key of free) {
      if (plan.includes(key)) continue
      photos.forEach((p, i) => {
        const far = misfit(p, spotShape(s, key))
        if (plan[i] === null && (!best || far < best.far - 1e-6)) best = { key, i, far }
      })
    }
    if (!best) return plan
    plan[best.i] = best.key
  }
}

/** Put the photo of one spot in another: two photos change places; a free spot takes it (the gallery at its end). */
export function movePhoto(content: EventContent, from: string, to: string): void {
  const a = photoInSpot(content, from)
  if (!a || from === to || (to === 'story' && !content.story)) return
  const b = photoInSpot(content, to)
  if (b) {
    setSpotPhoto(content, from, b)
    setSpotPhoto(content, to, a)
    return
  }
  setSpotPhoto(content, from, undefined)
  setSpotPhoto(content, to, a)
}

const refs = (content: EventContent) =>
  [content.cover.photo, content.story?.photo, ...content.album.photos].filter((p) => p !== undefined)

/** Every stored picture this content needs: its photos, and the whole photo behind each cut. */
export const photoFiles = (content: EventContent): string[] => [
  ...new Set(refs(content).flatMap((p) => (p.full ? [p.id, p.full.id] : [p.id]))),
]

/**
 * The content with only pictures that still exist (`stored`: the ids of the page's files). A cut whose file is gone
 * goes back to the whole photo; a photo with neither is left out. An old copy of the page, saved from another
 * phone or brought back from the history, can never put a missing picture on the page.
 */
export function storedPhotosOnly<C extends EventContent>(content: C, stored: ReadonlySet<string>): C {
  const keep = (m: MediaRef | undefined): MediaRef | undefined => {
    if (!m) return undefined
    if (stored.has(m.id)) {
      if (!m.full || stored.has(m.full.id)) return m
      const { full: _full, crop: _crop, ...rest } = m
      return rest
    }
    return m.full && stored.has(m.full.id) ? { ...m.full, ...(m.alt ? { alt: m.alt } : {}) } : undefined
  }
  const next = structuredClone(content)
  setSpotPhoto(next, 'cover', keep(next.cover.photo))
  setSpotPhoto(next, 'story', keep(next.story?.photo))
  next.album.photos = next.album.photos.map(keep).filter((m) => m !== undefined)
  return next
}

/**
 * Where a photo is now: `first` when it is still there, else the spot it was moved to, else null when it is not on
 * the page any more. A cut is the same photo as the whole one it was made from.
 */
export function spotOfPhoto(content: EventContent, photo: MediaRef, first: string): string | null {
  const id = (p: MediaRef | undefined) => p?.full?.id ?? p?.id
  const keys = [first, 'cover', 'story', ...content.album.photos.map((_, i) => `gallery-${i + 1}`)]
  return keys.find((key) => id(photoInSpot(content, key)) === id(photo)) ?? null
}

/** The spot for one new photo: `wanted` when it is still free, else the free one it fits best, else null. */
export function freeSpotFor(
  content: EventContent,
  s: PhotoSpots,
  wanted: string,
  photo: { w: number; h: number },
): string | null {
  if (!photoInSpot(content, wanted) && (wanted !== 'story' || content.story)) return wanted
  return planPhotos(content, s, [photo])[0] ?? null
}

/** Whether any part of the page still uses this picture (its file can go when none does). */
export const photoUsed = (content: EventContent, id: string) => photoFiles(content).includes(id)
