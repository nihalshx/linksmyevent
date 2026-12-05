import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { EventContent } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { ALBUM_FIRST, renderAlbumPage, type AlbumData, type AlbumPhoto } from '../src'

/** The guests' photo album (plan 2026-12-03-pro-album-faces, Task 3; boards GuestAlbumPage, GuestAlbumDesk). */

const sample = (): EventContent =>
  JSON.parse(
    readFileSync(join(import.meta.dirname, '../../content/samples/wedding-5-functions.json'), 'utf8'),
  )
const photos = (n: number, tag: string): AlbumPhoto[] =>
  Array.from({ length: n }, (_, i) => ({ id: `aph_${tag}${String(i).padStart(10, '0')}`, w: 1600, h: 1067 }))
const runtime = {
  eventId: 'evt_anurahul0001',
  pageUrl: 'https://anu-rahul.linksmyevent.com/',
  runtimeBase: '/_lme',
  base: '/_al/evt_anurahul0001',
}
function album(over: Partial<AlbumData> = {}): AlbumData {
  const haldi = photos(30, 'h')
  return {
    cover: haldi[0]!,
    total: 33,
    sections: [
      { id: 'fn_haldi', name: 'Haldi', photos: haldi },
      { id: 'fn_sangeet', name: 'Sangeet', photos: [] },
      { id: null, name: 'More photos', photos: photos(3, 'm') },
    ],
    faces: [],
    ...over,
  }
}
const page = (content = sample(), data = album()) => renderAlbumPage({ content, album: data, runtime })

describe('the guests’ album page', () => {
  it('opens with the names, the day and a way down to the photos', () => {
    const html = page()
    expect(html).toContain('<h1 class="al-in">Priya &amp; Rahul</h1>')
    expect(html).toContain('Our wedding album')
    expect(html).toMatch(/14 February 2027/)
    expect(html).toContain('View the photos')
    expect(html).toContain('/_al/evt_anurahul0001/p/aph_h0000000000/1600.webp')
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">')
  })

  it('has one section per function with photos, the first photos only, and a way to see the rest', () => {
    const html = page()
    expect(html.match(/<section class="al-sec" id=/g)).toHaveLength(2)
    expect(html).toContain('>Haldi</h2>')
    expect(html).not.toContain('>Sangeet</h2>')
    expect(html).toContain('>More photos</h2>')
    expect(html.match(/<figure class="al-tile"/g)).toHaveLength(ALBUM_FIRST + 3)
    expect(html).toContain('See all 30 photos')
    expect(html).not.toContain('See all 3 photos')
    expect(html).toContain('<p class="al-count al-muted">30 photos</p>')
  })

  it('offers downloads only when the couple allows them', () => {
    const off = page()
    expect(off).not.toContain('data-al="select"')
    expect(off).not.toContain('Download')
    const content = sample()
    content.album.allowDownload = true
    const on = page(content)
    expect(on).toContain('data-al="select"')
    expect(on).toContain('Download all photos')
    expect(on).toContain('data-al-full download')
  })

  it('offers face search only when there are faces, and never sends more than ids and counts', () => {
    expect(page()).not.toContain('Find yourself')
    const html = page(
      sample(),
      album({ faces: [{ id: 'fce_a000000000000001', n: 4, photos: ['aph_h0000000000'] }] }),
    )
    expect(html).toContain('Find yourself and others')
    expect(html).toContain('/_al/evt_anurahul0001/f/fce_a000000000000001.webp')
    expect(html).toContain('Faces are matched only inside this album.')
    // Guests are told face search is on, and how to be taken out of it (privacy page, "For guests").
    expect(html).toContain('The family turned on face search for this album.')
    expect(html).toContain('Rather not be in it? Ask the family to hide you')
    expect(html).toContain('href="https://linksmyevent.com/privacy#guests"')
    const data = JSON.parse(html.match(/id="lme-album">(.*?)<\/script>/s)![1]!)
    expect(data.faces).toEqual([{ id: 'fce_a000000000000001', n: 4 }])
  })

  it('escapes what the couple wrote', () => {
    const content = sample()
    content.people.primary = '<img src=x onerror=alert(1)>'
    content.functions[0]!.name = '</script><script>alert(1)</script>'
    const data = album()
    data.sections[0]!.name = content.functions[0]!.name
    const html = page(content, data)
    expect(html).not.toContain('<img src=x')
    expect(html).not.toContain('<script>alert(1)')
    expect(html).not.toMatch(/id="lme-album">[^<]*<\/script><script>alert/)
  })

  it('stays light with a very large album', () => {
    const big = album({
      total: 5000,
      sections: [
        { id: 'fn_a', name: 'Wedding', photos: photos(3000, 'w') },
        { id: 'fn_b', name: 'Reception', photos: photos(2000, 'r') },
      ],
    })
    expect(page(sample(), big).length).toBeLessThan(60_000)
  })

  it('turns its motion off for guests who ask for less', () => {
    expect(page()).toContain('@media (prefers-reduced-motion:reduce)')
  })
})
