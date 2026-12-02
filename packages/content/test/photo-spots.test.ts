import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PHOTO_SPOTS,
  EventContentSchema,
  PhotoSpotsSchema,
  fitToSpots,
  photoInSpot,
  photoUsed,
  setSpotPhoto,
  photosByUse,
  spotCount,
  spotList,
  type EventContent,
  type MediaRef,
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
