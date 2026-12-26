import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { renderLocal } from '../src/local-render'
import { loadSample } from '../src/samples'

const root = join(import.meta.dirname, '..', '..', '..', 'templates')
const designs = readdirSync(root).filter((id) => existsSync(join(root, id, 'template.json')))
const content = loadSample('wedding-5-functions.json')
const OPENING = /<div[^>]+data-part="envelope"/

// "The opening animations are not seen anywhere we show the templates" (owner, 26 Dec 2026).
describe('the couple’s preview of a design', () => {
  it.each(designs)('%s can start on its opening, and still sends nothing', (id) => {
    const bundle = buildBundle(join(root, id))
    const show = (preview: 'page' | 'opening') =>
      renderLocal(bundle, content, { origin: 'http://localhost', preview })
    const page = show('page')
    expect(page).not.toMatch(OPENING)
    expect(page.slice(0, 2000)).toContain('data-has-opening="true"')
    const opening = show('opening')
    expect(opening).toMatch(OPENING)
    expect(opening).toContain('"preview":true')
  })
})
