import type { EventContent } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { EVENT_PAGE_CSP, renderEventPage, type RenderRuntime } from '../src'
import { bundle, runtime, sample } from './fixtures'

/** Wishes, the song button and the thank-you page (plan 2026-12-02-guest-extras, Task 4). */

const wedding = sample('wedding-5-functions.json')
const page = (over: Partial<EventContent> = {}, rt: Partial<RenderRuntime> = {}) =>
  renderEventPage({ bundle, content: { ...structuredClone(wedding), ...over }, runtime: runtime(rt) })
const wishes = [
  { name: 'Lakshmi Aunty', message: '<b>Bless you</b> 🎉' },
  { name: 'Ravi', message: 'Congratulations!' },
]
const song = { on: true, song: { kind: 'own' as const, id: 'sng_abcdefgh1234', title: 'Our song' } }
const nine = Array.from({ length: 9 }, (_, i) => ({
  id: `med_photo000${i}`,
  w: 1600,
  h: 1067,
  alt: `Photo ${i}`,
}))

describe('the wishes block', () => {
  it('says the family reads the wishes on a birthday page', () => {
    const html = page({ occasion: 'birthday', people: { primary: 'Aarav' } }, { wishes })
    expect(html).toContain('A few words for Aarav. The family reads every one before it shows here.')
    expect(html).toContain('Your name and wish go only to Aarav’s family.')
  })

  it('comes right after the album, with the form and the shown wishes escaped', () => {
    const html = page({}, { wishes })
    const album = html.indexOf('<section id="album">')
    const block = html.indexOf('<section id="lme-wishes"')
    expect(album).toBeGreaterThan(-1)
    const albumEnd = html.indexOf('</section>', album) + '</section>'.length
    expect(block).toBeGreaterThan(albumEnd)
    expect(html.slice(albumEnd, block).trim()).toBe('')
    expect(html).toContain('Leave a wish')
    expect(html).toContain('A few words for Priya and Rahul. They read every one before it shows here.')
    expect(html).toMatch(/<form[^>]*data-wish/)
    expect(html).toMatch(/<label[^>]*>Your name<\/label>/)
    expect(html).toMatch(/<label[^>]*>Your wish<\/label>/)
    expect(html).toContain('Send my wish')
    expect(html).toMatch(
      /<p class="lme-wish-note">Your name and wish go only to Priya and Rahul\. <a href="https:\/\/linksmyevent\.com\/privacy#guests">Privacy<\/a><\/p>\s*<button type="submit">Send my wish/,
    )
    expect(html).toContain('&lt;b&gt;Bless you&lt;/b&gt; 🎉')
    expect(html).not.toContain('<b>Bless you</b>')
    expect(html.indexOf('Lakshmi Aunty')).toBeLessThan(html.indexOf('Ravi'))
  })

  it('goes before the footer when the page has no album', () => {
    const html = page({ album: { ...wedding.album, photos: [] } })
    const block = html.indexOf('<section id="lme-wishes"')
    expect(block).toBeGreaterThan(-1)
    expect(block).toBeLessThan(html.indexOf('<section id="footer">'))
  })

  it('is not there when the couple turned wishes off', () => {
    const html = page({ settings: { ...wedding.settings, wishes: false } }, { wishes })
    expect(html).not.toContain('id="lme-wishes"')
    expect(html).not.toContain('Lakshmi Aunty')
  })
})

describe('the song button', () => {
  it('reads "Play our song", and the audio waits for the tap', () => {
    const html = page({ music: song }, { songUrl: '/_a/evt_test/song.mp3' })
    expect(html).toMatch(/<button[^>]*class="lme-song"[^>]*>[\s\S]*?Play our song[\s\S]*?<\/button>/)
    expect(html).toMatch(/<audio[^>]*preload="none"[^>]*src="\/_a\/evt_test\/song.mp3"/)
    expect(html).not.toContain('autoplay')
  })

  it('is not there without a song address, or with music off', () => {
    expect(page({ music: song })).not.toContain('class="lme-song"')
    expect(page({ music: { ...song, on: false } }, { songUrl: '/_a/evt_test/song.mp3' })).not.toContain(
      'class="lme-song"',
    )
  })
})

describe('the thank-you page', () => {
  const thanks = (over: Partial<EventContent> = {}, rt: Partial<RenderRuntime> = {}) =>
    page(
      {
        thankYou: { on: true },
        saveTheDate: { on: true, scratch: true, photoStrip: true, countdown: true },
        album: { ...wedding.album, photos: nine },
        ...over,
      },
      { wishes, ...rt },
    )

  it('wins over the save-the-date and has no reply form', () => {
    const html = thanks()
    expect(html).toMatch(/<main class="lme-thanks"/)
    expect(html).not.toContain('Save the date')
    expect(html).not.toContain('<form')
    expect(html).toContain('14 February 2027')
    expect(html).toContain('Thank you for celebrating with us')
    expect(html).toContain('Priya &amp; Rahul')
    expect(html).toContain('Your blessings made our day. Here are some of our favourite moments.')
  })

  it('shows the photos the design has room for', () => {
    // The test design is read as four gallery photos (Part 8d): nine stored, four shown, nothing more to open.
    const html = thanks()
    expect(html.match(/class="lme-thanks-photo"/g)).toHaveLength(4)
    expect(html).not.toContain('See all')
  })

  it('shows seven photos, then "See all 9 photos" with the rest, in a design with room for nine', () => {
    const roomy = {
      ...bundle,
      manifest: { ...bundle.manifest, photoSpots: { cover: true, story: true, gallery: 9 } },
    }
    const html = renderEventPage({
      bundle: roomy,
      content: {
        ...wedding,
        thankYou: { on: true },
        album: { ...wedding.album, photos: nine },
      },
      runtime: runtime({ wishes }),
    })
    const [first, more] = html.split('See all 9 photos')
    expect(first!.match(/class="lme-thanks-photo"/g)).toHaveLength(7)
    expect(more!.match(/class="lme-thanks-photo"/g)).toHaveLength(2)
  })

  it('lists the shown wishes, escaped', () => {
    const html = thanks()
    expect(html).toContain('2 wishes from family and friends')
    expect(html).toContain('Read them')
    expect(html).toContain('&lt;b&gt;Bless you&lt;/b&gt;')
    expect(thanks({}, { wishes: [wishes[0]!] })).toContain('1 wish from family and friends')
    expect(thanks({}, { wishes: [] })).not.toContain('from family and friends')
  })

  it('lists no wishes when the couple turned wishes off', () => {
    const html = thanks({ settings: { ...wedding.settings, wishes: false } })
    expect(html).not.toContain('from family and friends')
    expect(html).not.toContain('Lakshmi Aunty')
  })

  it('has the song button when music is on', () => {
    expect(thanks({ music: song }, { songUrl: '/_a/evt_test/song.mp3' })).toContain('Play our song')
    expect(thanks()).not.toContain('class="lme-song"')
  })

  it('says less when there are no photos', () => {
    const html = thanks({ album: { ...wedding.album, photos: [] } })
    expect(html).toContain('Your blessings made our day.')
    expect(html).not.toContain('favourite moments')
    expect(html).not.toContain('See all')
  })
})

describe('the page’s security policy', () => {
  it('lets the page play its own song', () => {
    expect(EVENT_PAGE_CSP).toContain("media-src 'self'")
  })
})
