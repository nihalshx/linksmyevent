import type { EventContent, SaveTheDate } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { renderEventPage } from '../src'
import { bundle, runtime, sample } from './fixtures'

/** The save-the-date (plan 2026-12-02-page-features, Task 6). */

const wedding = sample('wedding-5-functions.json')
const on = (std: Partial<SaveTheDate> = {}, over: Partial<EventContent> = {}): EventContent => ({
  ...structuredClone(wedding),
  saveTheDate: { on: true, scratch: true, photoStrip: true, countdown: true, ...std },
  ...over,
})
const render = (content: EventContent) => renderEventPage({ bundle, content, runtime: runtime() })

describe('the save-the-date', () => {
  it('shows the names and the date, not the functions or the reply form', () => {
    const html = render(on())
    expect(html).toContain('Save the date')
    expect(html).toContain('Priya &amp; Rahul')
    expect(html).toContain('are getting married')
    expect(html).toContain('14 · 02 · 2027')
    expect(html).toContain('Sunday · Kochi')
    expect(html).toContain('The full invitation, with every function, is on its way.')
    expect(html).toContain('priya-rahul.linksmyevent.com · the same link will show the full invitation')
    for (const fn of wedding.functions) expect(html).not.toContain(fn.venueName)
    expect(html).not.toContain('<form')
    expect(html).toContain('/_lme/page.js')
  })

  it('scratch, countdown and photo strip follow their switches', () => {
    const all = render(on())
    expect(all).toContain('data-lme-scratch')
    expect(all).toContain('Cover it again')
    expect(all).toContain('data-countdown-clock=')
    expect(all.match(/class="lme-strip-photo"/g)?.length).toBe(Math.min(4, wedding.album.photos.length))
    const none = render(on({ scratch: false, countdown: false, photoStrip: false }))
    expect(none).not.toContain('data-lme-scratch')
    expect(none).not.toContain('data-countdown-clock=')
    expect(none).not.toContain('class="lme-strip-photo"')
    expect(none).toContain('14 · 02 · 2027')
  })

  it('shows no strip without photos', () => {
    const content = on()
    content.album = { ...content.album, photos: [] }
    expect(render(content)).not.toContain('class="lme-strip"')
  })

  it('fits the occasion', () => {
    const birthday = on({}, { occasion: 'birthday', people: { primary: 'Ammu' } })
    const html = render(birthday)
    expect(html).toContain('is celebrating a birthday')
    expect(html).toContain('<h1 class="lme-std-names">Ammu</h1>')
  })

  it('is hidden from Google unless the couple allows it', () => {
    expect(render(on())).toContain('<meta name="robots" content="noindex, nofollow">')
    const open = on({}, { settings: { ...wedding.settings, indexable: true } })
    expect(render(open)).toContain('<meta name="robots" content="index, follow">')
  })

  it('a page with the save-the-date off is the full invitation', () => {
    const html = render(on({ on: false }))
    expect(html).not.toContain('Save the date')
    expect(html).toContain('<section id="functions">')
  })

  it('still opens for a page stored as a festival, an occasion we no longer have', () => {
    const html = render(on({}, { occasion: 'festive' as never }))
    expect(html).toContain('Priya &amp; Rahul')
    expect(html).not.toContain('undefined')
  })
})
