import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ALBUM_ZIP_BYTES,
  ALBUM_ZIP_PHOTOS,
  EventContentSchema,
  PageSettingsSchema,
  albumCanPublish,
  albumSections,
  applyPageSettings,
  copyContent,
  newId,
  pageSettingsOf,
  photoAlbumOf,
  stripLocation,
  zipParts,
  type EventContent,
} from '../src'

const sample = (): EventContent =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../samples/wedding-5-functions.json'), 'utf8'))

describe('photoAlbumOf', () => {
  it('is off for pages made before the album', () => {
    expect(sample().photoAlbum).toBeUndefined()
    expect(photoAlbumOf(sample())).toEqual({ on: false, faces: false })
  })

  it('is saved as a page setting and read back', () => {
    const cover = newId('aph')
    const after = applyPageSettings(sample(), { photoAlbum: { on: true, faces: true, cover } })
    expect(photoAlbumOf(after)).toEqual({ on: true, faces: true, cover })
    expect(EventContentSchema.safeParse(after).success).toBe(true)
    expect(pageSettingsOf(after).photoAlbum).toEqual({ on: true, faces: true, cover })
  })

  it('changes only the switches that are sent', () => {
    const cover = newId('aph')
    const before = applyPageSettings(sample(), { photoAlbum: { on: true, faces: true } })
    const after = applyPageSettings(before, { photoAlbum: { cover } })
    expect(photoAlbumOf(after)).toEqual({ on: true, faces: true, cover })
    expect(photoAlbumOf(applyPageSettings(after, { photoAlbum: { faces: false } }))).toEqual({
      on: true,
      faces: false,
      cover,
    })
    expect(PageSettingsSchema.safeParse({ photoAlbum: { cover } }).success).toBe(true)
  })

  it('refuses a cover that is not an album photo id', () => {
    expect(
      PageSettingsSchema.safeParse({ photoAlbum: { on: false, faces: false, cover: 'med_abc' } }).success,
    ).toBe(false)
  })

  it('does not go to a copy of the page', () => {
    const page = applyPageSettings(sample(), { photoAlbum: { on: true, faces: true } })
    const copy = copyContent(page, { occasion: 'anniversary', keepDesign: true, photos: true })
    expect(copy.photoAlbum).toBeUndefined()
  })
})

describe('albumCanPublish', () => {
  const page = { ...sample(), mainDate: '2027-02-14', timeZone: 'Asia/Kolkata' }
  it('is not yet on the day itself', () => {
    expect(albumCanPublish(page, new Date('2027-02-14T17:00:00Z'))).toBe(false)
  })
  it('is once the day has passed where the page is', () => {
    // 18:31 UTC on the 14th is 00:01 on the 15th in India.
    expect(albumCanPublish(page, new Date('2027-02-14T18:31:00Z'))).toBe(true)
    expect(albumCanPublish(page, new Date('2027-02-14T18:29:00Z'))).toBe(false)
  })
})

describe('albumSections', () => {
  it('lists the functions in page order, then More photos', () => {
    const page = sample()
    const sections = albumSections(page)
    expect(sections.slice(0, -1)).toEqual(page.functions.map((f) => ({ id: f.id, name: f.name })))
    expect(sections.at(-1)).toEqual({ id: null, name: 'More photos' })
  })
})

describe('zipParts', () => {
  it('splits by number of photos, keeping the order', () => {
    const photos = Array.from({ length: 650 }, (_, i) => ({ id: i, bytes: 1000 }))
    const parts = zipParts(photos)
    expect(parts.map((p) => p.length)).toEqual([ALBUM_ZIP_PHOTOS, ALBUM_ZIP_PHOTOS, 50])
    expect(parts.flat()).toEqual(photos)
  })

  it('splits by size', () => {
    const big = ALBUM_ZIP_BYTES * 0.4
    const parts = zipParts([{ bytes: big }, { bytes: big }, { bytes: big }])
    expect(parts.map((p) => p.length)).toEqual([2, 1])
  })

  it('gives a photo larger than a part its own part, and nothing for no photos', () => {
    expect(zipParts([{ bytes: ALBUM_ZIP_BYTES * 2 }, { bytes: 1 }]).map((p) => p.length)).toEqual([1, 1])
    expect(zipParts([])).toEqual([])
  })
})

// ---- a JPEG built by hand: SOI, an EXIF part with orientation and a GPS list, a quantisation stub, EOI ----
function exifJpeg({ gps = true, bigEndian = false, xmp = false } = {}) {
  const u16 = (n: number) => (bigEndian ? [n >> 8, n & 255] : [n & 255, n >> 8])
  const u32 = (n: number) =>
    bigEndian
      ? [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
      : [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]
  const entry = (tag: number, type: number, count: number, value: number[]) => [
    ...u16(tag),
    ...u16(type),
    ...u32(count),
    ...value,
  ]
  // TIFF: header (8) + IFD0 at 8: count(2) + 2 entries (24) + next(4) = 38; GPS IFD at 38.
  const ifd0 = [
    ...u16(gps ? 2 : 1),
    ...entry(0x0112, 3, 1, [...u16(6), 0, 0]), // orientation 6
    ...(gps ? entry(0x8825, 4, 1, u32(38)) : []),
    ...u32(0),
  ]
  // GPS IFD: 2 entries: latitude ref "N" (inline) and latitude (3 rationals, 24 bytes at offset 68).
  const gpsIfd = gps
    ? [
        ...u16(2),
        ...entry(1, 2, 2, [0x4e, 0, 0, 0]),
        ...entry(2, 5, 3, u32(68)),
        ...u32(0),
        ...Array.from({ length: 24 }, (_, i) => 10 + i),
      ]
    : []
  const tiff = [...(bigEndian ? [0x4d, 0x4d, 0, 0x2a] : [0x49, 0x49, 0x2a, 0]), ...u32(8), ...ifd0, ...gpsIfd]
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]
  const seg = (marker: number, body: number[]) => [
    0xff,
    marker,
    (body.length + 2) >> 8,
    (body.length + 2) & 255,
    ...body,
  ]
  const xmpBody = [
    ...new TextEncoder().encode('http://ns.adobe.com/xap/1.0/\0<x exif:GPSLatitude="9,58.1N"/>'),
  ]
  return new Uint8Array([
    0xff,
    0xd8,
    ...seg(0xe1, exif),
    ...(xmp ? seg(0xe1, xmpBody) : []),
    ...seg(0xdb, [1, 2, 3, 4]),
    0xff,
    0xd9,
  ])
}
const ascii = (b: Uint8Array) => String.fromCharCode(...b)

describe('stripLocation', () => {
  it('takes the EXIF and XMP parts out of a WebP', () => {
    const chunk = (name: string, body: number[]) => {
      const pad = body.length % 2 ? [0] : []
      return [...new TextEncoder().encode(name), body.length, 0, 0, 0, ...body, ...pad]
    }
    const file = (chunks: number[][]) => {
      const body = [...new TextEncoder().encode('WEBP'), ...chunks.flat()]
      return new Uint8Array([...new TextEncoder().encode('RIFF'), body.length, 0, 0, 0, ...body])
    }
    const vp8x = (flags: number) => chunk('VP8X', [flags, 0, 0, 0, 9, 0, 0, 9, 0, 0])
    const picture = chunk('VP8 ', [1, 2, 3])
    const before = file([
      vp8x(0x08 | 0x04 | 0x10),
      picture,
      chunk('EXIF', [...new TextEncoder().encode('GPSLatitude')]),
      chunk('XMP ', [...new TextEncoder().encode('<x>GPS</x>')]),
    ])
    const after = stripLocation(before)
    // Only the alpha flag is left, the picture is untouched, and the size in the header is right.
    expect(after).toEqual(file([vp8x(0x10), picture]))
    expect(ascii(after)).not.toContain('GPS')
  })

  it('empties the GPS list and its values, and keeps everything else in place', () => {
    for (const bigEndian of [false, true]) {
      const before = exifJpeg({ bigEndian })
      const after = stripLocation(before)
      expect(after.length).toBe(before.length)
      expect(after).not.toBe(before)
      const tiff = 12 // SOI(2) + marker(2) + length(2) + "Exif\0\0"(6)
      const gpsAt = tiff + 38
      expect([after[gpsAt], after[gpsAt + 1]]).toEqual([0, 0]) // no GPS entries left
      expect(after.slice(gpsAt + 2, gpsAt + 2 + 24).every((b) => b === 0)).toBe(true)
      expect(after.slice(tiff + 68, tiff + 92).every((b) => b === 0)).toBe(true)
      // Orientation is untouched, and so is the rest of the file.
      expect(after.slice(0, gpsAt)).toEqual(before.slice(0, gpsAt))
      expect(after.slice(tiff + 92)).toEqual(before.slice(tiff + 92))
    }
  })

  it('drops an XMP part that carries a location', () => {
    const after = stripLocation(exifJpeg({ xmp: true }))
    expect(ascii(after)).not.toContain('GPSLatitude')
    expect(after.slice(-8)).toEqual(exifJpeg().slice(-8))
  })

  it('leaves a photo without a location, a WebP and broken data as they are', () => {
    const plain = exifJpeg({ gps: false })
    expect(stripLocation(plain)).toEqual(plain)
    const webp = new Uint8Array([...new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '), 1, 2, 3])
    expect(stripLocation(webp)).toEqual(webp)
    const cut = exifJpeg().slice(0, 40)
    expect(stripLocation(cut)).toEqual(cut)
  })
})
