import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { renderLocal } from '../src/local-render'
import { loadSample } from '../src/samples'

const TEMPLATES = join(import.meta.dirname, '..', '..', '..', 'templates')
const designs = readdirSync(TEMPLATES, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
const wedding = loadSample('wedding-5-functions.json')
const names = [wedding.people.primary, wedding.people.secondary].join(' &amp; ')

/** Owner, 27 Dec 2026: every design says thank you with its own art. */
describe.each(designs)('the thank-you of %s', (id) => {
  const bundle = buildBundle(join(TEMPLATES, id))
  const page = renderLocal(bundle, wedding, { origin: 'http://localhost' })
  const after = renderLocal(bundle, { ...wedding, thankYou: { on: true } }, { origin: 'http://localhost' })
  const card = page.match(/<template id="lme-thanks">[\s\S]*?<\/template>/)?.[0] ?? ''
  const hero = after.match(/<div class="lme-ty"[\s\S]*?<div class="lme-thanks-rest">/)?.[0] ?? ''

  it('waits in the invitation for a reply, with places for the guest’s name and the line', () => {
    expect(card).toContain(`data-design="${id}"`)
    expect(card).not.toContain('data-plain="true"')
    expect(card.match(/data-ty-who/g)).toHaveLength(1)
    expect(card.match(/data-ty-line/g)).toHaveLength(1)
    expect(card).toContain('Back to the invitation')
  })

  it('opens the page after the day, with the couple’s names', () => {
    expect(hero).toContain('Thank you')
    expect(hero).toContain('for celebrating with us')
    expect(hero).toContain(names)
  })

  it('is made from pictures the design has', () => {
    // As a picture, or as the shape a colour is poured through (Ink and Petal's drawings are masks).
    const used = [...hero.matchAll(/(?:src="|url\()[^")]*\/assets\/([^")]+)[")]/g)].map((m) => m[1]!)
    expect(used.length).toBeGreaterThan(0)
    for (const file of used) expect(Object.keys(bundle.assets), file).toContain(`assets/${file}`)
  })
})
