import type { EventContent } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { eventPageHeaders, renderEventPage, watermarkLine } from '../src'
import { bundle, runtime, sample } from './fixtures'

/** Page settings in the renderer (plan 2026-12-02-page-features, Task 2). */

const wedding = sample('wedding-5-functions.json')
const withSettings = (settings: Partial<EventContent['settings']>): EventContent => ({
  ...structuredClone(wedding),
  settings: { ...wedding.settings, ...settings },
})
const robots = (html: string) => /<meta name="robots" content="([^"]+)">/.exec(html)?.[1]
const runtimeJson = (html: string) =>
  JSON.parse(/<script type="application\/json" id="lme-runtime">([^<]*)<\/script>/.exec(html)![1]!)

describe('Let Google show my page', () => {
  it('pages stay hidden from Google by default', () => {
    expect(robots(renderEventPage({ bundle, content: wedding, runtime: runtime() }))).toBe(
      'noindex, nofollow',
    )
    expect(eventPageHeaders()['X-Robots-Tag']).toBe('noindex, nofollow')
  })

  it('lets search engines in when the couple allows it, unless the page is hidden', () => {
    const content = withSettings({ indexable: true })
    expect(robots(renderEventPage({ bundle, content, runtime: runtime() }))).toBe('index, follow')
    expect(robots(renderEventPage({ bundle, content, runtime: runtime({ hidden: true }) }))).toBe(
      'noindex, nofollow',
    )
    expect(robots(renderEventPage({ bundle, content, runtime: runtime({ preview: true }) }))).toBe(
      'noindex, nofollow',
    )
    expect(eventPageHeaders({ indexable: true })['X-Robots-Tag']).toBeUndefined()
  })
})

describe('Bigger text', () => {
  it('easy mode adds the Bigger text button, not bigger text', () => {
    const html = renderEventPage({ bundle, content: withSettings({ easyMode: true }), runtime: runtime() })
    const htmlTag = /<html[^>]*>/.exec(html)![0]
    expect(htmlTag).toContain('data-easy-button="true"')
    expect(htmlTag).not.toContain('data-easy="true"')
    expect(runtimeJson(html).easyButton).toBe(true)
    expect(html).toContain('html[data-easy="true"] body')
  })
})

describe('the album for the page script', () => {
  it('passes every photo, the switches and the names line', () => {
    const content = structuredClone(wedding)
    content.album.allowDownload = true
    content.album.watermark = true
    const album = runtimeJson(renderEventPage({ bundle, content, runtime: runtime() })).album
    expect(album.photos).toHaveLength(wedding.album.photos.length)
    expect(album.photos[0].src).toMatch(/\/1600\.webp$/)
    expect(album.photos[0].id).toBe(wedding.album.photos[0]!.id)
    expect(album).toMatchObject({ allowDownload: true, watermark: true, line: 'Priya & Rahul · 14 Feb 2027' })
  })

  it('watermarkLine names one person when there is one', () => {
    const content = structuredClone(wedding)
    delete content.people.secondary
    expect(watermarkLine(content)).toBe('Priya · 14 Feb 2027')
  })
})

describe('pages from before this part', () => {
  it('render as before', () => {
    const content = structuredClone(wedding) as EventContent & Record<string, unknown>
    delete content.saveTheDate
    delete content.settings.indexable
    delete content.look.fonts
    const html = renderEventPage({ bundle, content, runtime: runtime() })
    expect(robots(html)).toBe('noindex, nofollow')
    expect(html).not.toContain('data-easy-button')
    expect(html).toContain('<section id="cover">')
  })
})
