import type { EventContent } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { TemplateManifestSchema, renderEventPage, type TemplateBundle } from '../src'
import { bundle, runtime, sample } from './fixtures'

/** Font choices (plan 2026-12-02-page-features, Task 7). */

const modern = {
  id: 'modern',
  name: 'Modern and plain',
  hint: 'Clean letters',
  query: 'family=Jost:wght@400;500;600',
  vars: { '--font-display': "'Jost', sans-serif", '--font-body': "'Jost', sans-serif" },
}
const withChoices: TemplateBundle = {
  ...bundle,
  manifest: TemplateManifestSchema.parse({ ...bundle.manifest, fontChoices: [modern] }),
}
const wedding = sample('wedding-5-functions.json')
const withFonts = (fonts?: string): EventContent => ({
  ...structuredClone(wedding),
  look: { ...wedding.look, ...(fonts ? { fonts } : {}) },
})
const root = (html: string) => /<style>:root\{([^}]*)\}/.exec(html)![1]!

describe('font choices', () => {
  it('a font choice loads its fonts and sets its variables', () => {
    const html = renderEventPage({ bundle: withChoices, content: withFonts('modern'), runtime: runtime() })
    expect(html).toContain('family=Jost:wght@400;500;600')
    expect(html).toContain('family=Cormorant+Garamond')
    expect(root(html)).toContain("--font-display:'Jost', sans-serif")
    expect(root(html)).toContain("--font-body:'Jost', sans-serif")
  })

  it('a choice this design does not offer is ignored', () => {
    const html = renderEventPage({ bundle: withChoices, content: withFonts('classic'), runtime: runtime() })
    expect(html).not.toContain('Jost')
    expect(root(html)).not.toContain('--font-display')
  })

  it('as designed loads nothing extra', () => {
    const html = renderEventPage({ bundle: withChoices, content: withFonts(), runtime: runtime() })
    expect(html).not.toContain('Jost')
  })

  it('the manifest takes up to three choices with safe values', () => {
    const parse = (fontChoices: unknown) =>
      TemplateManifestSchema.safeParse({ ...bundle.manifest, fontChoices }).success
    expect(parse([modern])).toBe(true)
    expect(parse([1, 2, 3, 4].map((n) => ({ ...modern, id: `m${n}` })))).toBe(false)
    expect(parse([{ ...modern, vars: { '--font-display': "'Jost'}body{color:red" } }])).toBe(false)
    expect(parse([{ ...modern, vars: { '--color': "'Jost'" } }])).toBe(false)
    expect(parse([{ ...modern, query: 'family=Jost"><script>' }])).toBe(false)
  })
})

describe('designs stored before font choices existed', () => {
  it('render with a font choice set, as designed', () => {
    const { fontChoices: _gone, ...manifest } = bundle.manifest
    const old = { ...bundle, manifest } as unknown as TemplateBundle
    const html = renderEventPage({ bundle: old, content: withFonts('modern'), runtime: runtime() })
    expect(html).not.toContain('--font-display')
  })
})
