import { describe, expect, it } from 'vitest'
import { TemplateManifestSchema, renderEventPage, type Look, type TemplateBundle } from '../src'
import { bundle, runtime, sample } from './fixtures'

/** Pages wear the design's look (plan 2026-12-02-studio-editor-and-team, Task 2). */

const look: Look = {
  v: 1,
  parts: {
    names: {
      ink: '#5A2A10',
      size: 64,
      font: 'pinyon-script',
      anim: { preset: 'rise-by-word', delay: 0.4, strength: 'gentle' },
    },
  },
}
const withLook = (l: Look | null): TemplateBundle => ({
  ...bundle,
  manifest: TemplateManifestSchema.parse({
    ...bundle.manifest,
    parts: [{ id: 'names', name: 'Names' }],
    fontChoices: [
      {
        id: 'modern',
        name: 'Modern',
        query: 'family=Jost:wght@400',
        vars: { '--font-display': "'Jost', sans-serif", '--font-body': "'Jost', sans-serif" },
      },
    ],
  }),
  files: { ...bundle.files, ...(l ? { 'look.json': JSON.stringify(l) } : {}) },
})
const wedding = sample('wedding-5-functions.json')

describe('a design with a look', () => {
  it('adds the look’s rules after the shared CSS, and loads its font', () => {
    const html = renderEventPage({ bundle: withLook(look), content: wedding, runtime: runtime() })
    const shared = html.indexOf('id="lme-shared"')
    const own = html.indexOf('<style id="lme-look">')
    expect(own).toBeGreaterThan(shared)
    expect(html).toContain('[data-part="names"]{--ink:#5A2A10 !important')
    expect(html).toMatch(/fonts\.googleapis\.com\/css2\?[^"]*family=Pinyon\+Script/)
  })

  it('leaves the look’s font out when the couple chose a font', () => {
    const content = { ...structuredClone(wedding), look: { ...wedding.look, fonts: 'modern' } }
    const html = renderEventPage({ bundle: withLook(look), content, runtime: runtime() })
    const css = /<style id="lme-look">([^<]*)<\/style>/.exec(html)![1]!
    expect(css).not.toContain('font-family')
    expect(html).not.toContain('Pinyon+Script')
  })

  it('hands its animations to the page script as data', () => {
    const html = renderEventPage({ bundle: withLook(look), content: wedding, runtime: runtime() })
    const json = /<script type="application\/json" id="lme-look-anim">([^<]*)<\/script>/.exec(html)![1]!
    expect(JSON.parse(json)).toEqual([
      { part: 'names', preset: 'rise-by-word', delay: 0.4, strength: 'gentle' },
    ])
  })

  it('changes nothing without a look', () => {
    const plain = renderEventPage({ bundle, content: wedding, runtime: runtime() })
    const none = renderEventPage({ bundle: withLook(null), content: wedding, runtime: runtime() })
    expect(plain).not.toContain('lme-look')
    expect(none).not.toContain('lme-look')
  })
})
