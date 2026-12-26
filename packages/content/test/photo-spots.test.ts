import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PHOTO_SPOTS,
  EventContentSchema,
  PhotoSpotsSchema,
  fitToSpots,
  freeSpotFor,
  movePhoto,
  photoFiles,
  photoForShape,
  photoInSpot,
  photoUsed,
  planPhotos,
  setSpotPhoto,
  spotShape,
  photosByUse,
  spotCount,
  spotOfPhoto,
  storedPhotosOnly,
  spotList,
  type EventContent,
  type MediaRef,
  type PhotoSpots,
} from '../src'

const wedding = EventContentSchema.parse(
  JSON.parse(readFileSync(join(import.meta.dirname, '../samples/wedding-5-functions.json'), 'utf8')),
)
const photo = (n: number): MediaRef => ({ id: `med_photo${String(n).padStart(6, '0')}`, w: 1200, h: 800 })
const withPhotos = (gallery: number) => ({
  ...wedding,
  cover: { ...wedding.cover, photo: photo(100) },
  story: { heading: 'Our story', text: 'We met in Kochi.', photo: photo(101) },
  album: { ...wedding.album, photos: Array.from({ length: gallery }, (_, i) => photo(i)) },
})

describe('photo spots: photos follow the design', () => {
  it('counts the spots of a design', () => {
    expect(DEFAULT_PHOTO_SPOTS).toEqual({ cover: true, story: true, gallery: 4 })
    expect(spotCount(DEFAULT_PHOTO_SPOTS)).toBe(6)
    expect(spotCount({ cover: false, story: false, gallery: 0 })).toBe(0)
    expect(spotCount({ cover: true, story: false, gallery: 3 })).toBe(4)
  })

  it('names each spot in plain words', () => {
    expect(spotList({ cover: true, story: true, gallery: 2 })).toEqual([
      { key: 'cover', name: 'Cover photo' },
      { key: 'story', name: 'Our story' },
      { key: 'gallery-1', name: 'Gallery 1' },
      { key: 'gallery-2', name: 'Gallery 2' },
    ])
    expect(spotList({ cover: false, story: false, gallery: 0 })).toEqual([])
  })

  it('accepts 0 to 24 gallery photos and nothing else', () => {
    expect(PhotoSpotsSchema.safeParse({ cover: true, story: true, gallery: 24 }).success).toBe(true)
    expect(PhotoSpotsSchema.safeParse({ cover: true, story: true, gallery: 25 }).success).toBe(false)
    expect(PhotoSpotsSchema.safeParse({ cover: true, story: true, gallery: -1 }).success).toBe(false)
    expect(PhotoSpotsSchema.safeParse({ cover: true, gallery: 2 }).success).toBe(false)
  })

  it('shows what the design has room for and keeps the rest', () => {
    const { shown, kept } = photosByUse(withPhotos(8), DEFAULT_PHOTO_SPOTS)
    expect(shown.map((p) => p.id)).toEqual(
      [photo(100), photo(101), photo(0), photo(1), photo(2), photo(3)].map((p) => p.id),
    )
    expect(kept.map((p) => p.id)).toEqual([photo(4), photo(5), photo(6), photo(7)].map((p) => p.id))
  })

  it('keeps the cover and story photos when the design has no room for them', () => {
    const { shown, kept } = photosByUse(withPhotos(1), { cover: false, story: false, gallery: 1 })
    expect(shown.map((p) => p.id)).toEqual([photo(0).id])
    expect(kept.map((p) => p.id)).toEqual([photo(100).id, photo(101).id])
  })

  it('counts a photo used twice once', () => {
    const c = withPhotos(2)
    c.cover.photo = c.album.photos[0]!
    const { shown, kept } = photosByUse(c, DEFAULT_PHOTO_SPOTS)
    expect(shown).toHaveLength(3)
    expect(kept).toHaveLength(0)
  })

  it('fits the content to the design without changing what is stored', () => {
    const stored = withPhotos(8)
    const fitted = fitToSpots(stored, { cover: false, story: true, gallery: 3 })
    expect(fitted.cover.photo).toBeUndefined()
    expect(fitted.cover.tagline).toBe(stored.cover.tagline)
    expect(fitted.story?.photo?.id).toBe(photo(101).id)
    expect(fitted.album.photos).toHaveLength(3)
    expect(stored.album.photos).toHaveLength(8)
    expect(stored.cover.photo?.id).toBe(photo(100).id)
    const none = fitToSpots(stored, { cover: false, story: false, gallery: 0 })
    expect(photosByUse(none, DEFAULT_PHOTO_SPOTS).shown).toEqual([])
  })

  it('reads and changes the photo in one spot', () => {
    const c = structuredClone(withPhotos(2))
    expect(photoInSpot(c, 'cover')?.id).toBe(photo(100).id)
    expect(photoInSpot(c, 'story')?.id).toBe(photo(101).id)
    expect(photoInSpot(c, 'gallery-2')?.id).toBe(photo(1).id)
    expect(photoInSpot(c, 'gallery-3')).toBeUndefined()
    // An empty gallery spot takes the next place in the gallery.
    setSpotPhoto(c, 'gallery-4', photo(9))
    expect(c.album.photos.map((p) => p.id)).toEqual([photo(0), photo(1), photo(9)].map((p) => p.id))
    // Taking one out lets the next photo move up, so a kept photo comes back into view.
    setSpotPhoto(c, 'gallery-1', undefined)
    expect(photoInSpot(c, 'gallery-1')?.id).toBe(photo(1).id)
    setSpotPhoto(c, 'cover', undefined)
    expect(c.cover.photo).toBeUndefined()
    expect(c.cover.tagline).toBe(wedding.cover.tagline)
    setSpotPhoto(c, 'story', photo(7))
    expect(c.story?.photo?.id).toBe(photo(7).id)
    expect(c.story?.text).toBe('We met in Kochi.')
  })

  it('leaves the story spot alone until the story has words (the story needs them)', () => {
    const c = structuredClone(withPhotos(0))
    delete (c as EventContent).story
    setSpotPhoto(c, 'story', photo(7))
    expect(c.story).toBeUndefined()
    expect(EventContentSchema.safeParse(c).success).toBe(true)
  })

  it('knows whether a photo is still on the page somewhere', () => {
    const c = structuredClone(withPhotos(2))
    c.cover.photo = c.album.photos[0]!
    setSpotPhoto(c, 'cover', undefined)
    expect(photoUsed(c, photo(0).id)).toBe(true)
    setSpotPhoto(c, 'gallery-1', undefined)
    expect(photoUsed(c, photo(0).id)).toBe(false)
  })
})

// Photos arrange themselves, and each can be cut and moved (owner, 26 Dec 2026).
describe('photo shapes', () => {
  const spots: PhotoSpots = {
    cover: true,
    story: true,
    gallery: 3,
    shapes: { cover: 0.46, story: 0.8, gallery: [0.75, 1.5] },
  }
  const sized = (n: number, w: number, h: number): MediaRef => ({ ...photo(n), w, h })
  const cut = (n: number, w: number, h: number): MediaRef => ({
    ...sized(n, w, h),
    full: { id: photo(n + 500).id, w: 1600, h: 1200 },
    crop: { x: 0.2, y: 0, w: 0.5, h: 1 },
  })
  const empty = () => {
    const c = structuredClone(withPhotos(0)) as EventContent
    delete c.cover.photo
    delete c.story!.photo
    return c
  }

  it('says the shape of each spot; the last gallery shape repeats, and old designs get a sensible one', () => {
    expect(spotShape(spots, 'cover')).toBe(0.46)
    expect(spotShape(spots, 'story')).toBe(0.8)
    expect([1, 2, 3].map((n) => spotShape(spots, `gallery-${n}`))).toEqual([0.75, 1.5, 1.5])
    expect(spotShape(DEFAULT_PHOTO_SPOTS, 'cover')).toBe(0.75)
    expect(spotShape(DEFAULT_PHOTO_SPOTS, 'gallery-2')).toBe(0.75)
  })

  it('puts each new photo in the free spot it fits best', () => {
    const wide = { w: 1600, h: 1067 }
    const tall = { w: 900, h: 1950 }
    const portrait = { w: 1200, h: 1600 }
    const plan = planPhotos(empty(), spots, [wide, portrait, tall, portrait, wide])
    expect(plan[2]).toBe('cover')
    expect([plan[0], plan[4]].sort()).toEqual(['gallery-2', 'gallery-3'])
    expect([plan[1], plan[3]].sort()).toEqual(['gallery-1', 'story'])
    // With fewer photos than spots the first spots are filled, so the gallery has no gap.
    expect(planPhotos(empty(), spots, [wide, tall]).sort()).toEqual(['cover', 'story'])
  })

  it('fills the gallery without a gap, leaves taken spots alone, and says which photos have no room', () => {
    const c = empty()
    setSpotPhoto(c, 'cover', photo(1))
    c.album.photos = [photo(2)]
    delete c.story
    const p = { w: 1200, h: 1600 }
    // The story waits for its words, so only gallery 2 and 3 are free.
    expect(planPhotos(c, spots, [p, p, p]).filter(Boolean).sort()).toEqual(['gallery-2', 'gallery-3'])
    expect(planPhotos(c, spots, [p])).toEqual(['gallery-2'])
  })

  it('swaps two photos, and moves one to a free spot', () => {
    const c = withPhotos(2) as EventContent
    movePhoto(c, 'cover', 'gallery-2')
    expect(c.cover.photo?.id).toBe(photo(1).id)
    expect(c.album.photos.map((p) => p.id)).toEqual([photo(0).id, photo(100).id])
    movePhoto(c, 'story', 'gallery-3')
    expect(c.story?.photo).toBeUndefined()
    expect(c.album.photos.map((p) => p.id)).toEqual([photo(0).id, photo(100).id, photo(101).id])
    movePhoto(c, 'gallery-1', 'gallery-4')
    expect(c.album.photos.map((p) => p.id)).toEqual([photo(100).id, photo(101).id, photo(0).id])
    movePhoto(c, 'gallery-1', 'story')
    expect(c.story?.photo?.id).toBe(photo(100).id)
    expect(c.album.photos).toHaveLength(2)
  })

  it('does not lose a photo moved to a story that has no words yet', () => {
    const c = empty()
    delete c.story
    setSpotPhoto(c, 'cover', photo(1))
    movePhoto(c, 'cover', 'story')
    expect(c.cover.photo?.id).toBe(photo(1).id)
  })

  it('shows the cut in a spot of its shape and the whole photo anywhere else', () => {
    const c = cut(1, 600, 800)
    expect(photoForShape(c, 0.75).id).toBe(c.id)
    expect(photoForShape(c, 1.5)).toEqual({ id: c.full!.id, w: 1600, h: 1200 })
    expect(photoForShape(photo(3), 1.5)).toEqual(photo(3))
    const content = { ...withPhotos(0), album: { ...wedding.album, photos: [c, c] } } as EventContent
    expect(fitToSpots(content, spots).album.photos.map((p) => p.id)).toEqual([c.id, c.full!.id])
  })

  it('counts the whole photo behind a cut as used, so its file is kept', () => {
    const c = { ...withPhotos(1), album: { ...wedding.album, photos: [cut(1, 600, 800)] } } as EventContent
    expect(photoFiles(c)).toEqual([photo(100).id, photo(101).id, photo(1).id, photo(501).id])
    expect(photoUsed(c, photo(501).id)).toBe(true)
    expect(EventContentSchema.safeParse(c).success).toBe(true)
  })
})

describe('photos while the phone is busy', () => {
  const cutOf = (p: MediaRef, id: string): MediaRef => ({
    id,
    w: 600,
    h: 800,
    full: p,
    crop: { x: 0, y: 0, w: 0.5, h: 1 },
  })

  it('finds a photo where it is by now, cut or not', () => {
    const c = structuredClone(withPhotos(3))
    movePhoto(c, 'gallery-1', 'gallery-3')
    expect(spotOfPhoto(c, photo(0), 'gallery-1')).toBe('gallery-3')
    setSpotPhoto(c, 'gallery-3', cutOf(photo(0), 'med_cut0000000'))
    expect(spotOfPhoto(c, photo(0), 'gallery-1')).toBe('gallery-3')
    setSpotPhoto(c, 'gallery-3', undefined)
    expect(spotOfPhoto(c, photo(0), 'gallery-1')).toBeNull()
  })

  it('never puts a new photo on one that arrived first', () => {
    const c = structuredClone(withPhotos(1))
    expect(freeSpotFor(c, DEFAULT_PHOTO_SPOTS, 'gallery-2', photo(9))).toBe('gallery-2')
    setSpotPhoto(c, 'gallery-2', photo(8))
    expect(freeSpotFor(c, DEFAULT_PHOTO_SPOTS, 'gallery-2', photo(9))).toBe('gallery-3')
    const full = structuredClone(withPhotos(4))
    expect(freeSpotFor(full, DEFAULT_PHOTO_SPOTS, 'gallery-2', photo(9))).toBeNull()
  })

  it('an old copy of the page never names a picture that is gone', () => {
    const c = structuredClone(withPhotos(3))
    c.album.photos[1] = cutOf(photo(1), 'med_cutgone000')
    c.cover.photo = cutOf(photo(100), 'med_cutkept000')
    const stored = new Set(
      [photo(0), photo(1), photo(100), photo(101)].map((p) => p.id).concat('med_cutkept000'),
    )
    const read = storedPhotosOnly(c, stored)
    expect(read.album.photos).toEqual([photo(0), photo(1)])
    expect(read.cover.photo).toEqual(c.cover.photo)
    expect(read.story?.photo).toEqual(photo(101))
  })
})
