import { describe, expect, it } from 'vitest'
import { isNewDesign } from '@linksmyevent/content'
import { designShows, sectionsShown, type TemplateBundle } from '../src'
import { bundle, runtime } from './fixtures'

/** What a design shows, and its New badge (plan 2026-12-02-admin-support-and-data, Task 1). */

const withFiles = (files: Record<string, string>): TemplateBundle => ({
  ...bundle,
  files: { ...bundle.files, ...files },
})

describe('sectionsShown', () => {
  it('lists every section the design draws, and whether its functions have a map', () => {
    const shown = sectionsShown(bundle, runtime())
    expect(shown.sections).toEqual([
      'cover',
      'countdown',
      'story',
      'functions',
      'rsvp',
      'album',
      'livestream',
      'links',
      'faq',
    ])
    expect(shown.map).toBe(true)
  })

  it('a section that draws only a comment or spaces is not shown', () => {
    const quiet = withFiles({
      'sections/story.liquid': '{% comment %}not in this design{% endcomment %}  \n ',
      'sections/faq.liquid': '<!-- no questions here -->',
      'sections/functions.liquid': '{% for fn in content.functions %}<b>{{ fn.name }}</b>{% endfor %}',
    })
    const shown = sectionsShown(quiet, runtime())
    expect(shown.sections).not.toContain('story')
    expect(shown.sections).not.toContain('faq')
    expect(shown.sections).toContain('functions')
    expect(shown.map).toBe(false)
  })

  it('a design with only a cover is allowed: names and date only', () => {
    const empty = Object.fromEntries(
      ['countdown', 'story', 'functions', 'rsvp', 'album', 'livestream', 'links', 'faq'].map((t) => [
        `sections/${t}.liquid`,
        '',
      ]),
    )
    expect(sectionsShown(withFiles(empty), runtime())).toEqual({ sections: ['cover'], map: false })
  })
})

describe('designShows', () => {
  it('names what the design shows in plain words, in page order', () => {
    expect(
      designShows({ sections: ['cover', 'countdown', 'functions', 'rsvp', 'album', 'story'], map: true }),
    ).toEqual(['Countdown', 'Functions', 'Map', 'Replies', 'Photos', 'Our story'])
    expect(designShows({ sections: ['cover'], map: false })).toEqual(['Names and date only'])
  })
})

describe('isNewDesign', () => {
  it('is new until the end of its day', () => {
    expect(isNewDesign('2026-12-31', '2026-12-02')).toBe(true)
    expect(isNewDesign('2026-12-02', '2026-12-02')).toBe(true)
    expect(isNewDesign('2026-12-01', '2026-12-02')).toBe(false)
    expect(isNewDesign(null, '2026-12-02')).toBe(false)
  })
})
