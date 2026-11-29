import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  FAMILY_CSS_END,
  FAMILY_CSS_START,
  FAMILY_MEMBERS,
  FAMILY_SECTIONS,
  familyDrift,
  syncFamily,
} from '../src/family'

const repo = join(import.meta.dirname, '..', '..', '..')

/** A throwaway repo root with the family sources and two member designs. */
function scratch() {
  const root = mkdtempSync(join(tmpdir(), 'lme-family-'))
  cpSync(join(repo, 'packages/template-kit/family'), join(root, 'packages/template-kit/family'), {
    recursive: true,
  })
  for (const id of ['ivory', 'noel']) mkdirSync(join(root, 'templates', id, 'sections'), { recursive: true })
  return root
}

describe('the shared section family', () => {
  it('covers every section except the cover', () => {
    expect([...FAMILY_SECTIONS].sort()).toEqual(
      [
        '_divider',
        'album',
        'countdown',
        'faq',
        'footer',
        'functions',
        'links',
        'livestream',
        'rsvp',
        'story',
      ].sort(),
    )
    expect(FAMILY_MEMBERS).toEqual([
      'ivory',
      'marigold',
      'mehendi',
      'kasavu',
      'noel',
      'balloons',
      'chapel',
      'ring',
      'little-star',
      'forever',
    ])
  })

  it('copies every family section into each design that exists', () => {
    const root = scratch()
    const written = syncFamily(root)
    expect(written).toHaveLength(2 * (FAMILY_SECTIONS.length + 1))
    for (const name of FAMILY_SECTIONS)
      expect(readFileSync(join(root, 'templates/noel/sections', `${name}.liquid`), 'utf8')).toBe(
        readFileSync(join(root, 'packages/template-kit/family/sections', `${name}.liquid`), 'utf8'),
      )
    expect(existsSync(join(root, 'templates/marigold'))).toBe(false)
  })

  it('reports a copy that someone edited by hand', () => {
    const root = scratch()
    syncFamily(root)
    writeFileSync(join(root, 'templates/ivory/sections/rsvp.liquid'), '<section>changed</section>')
    expect(familyDrift(root)).toEqual(['templates/ivory/sections/rsvp.liquid'])
  })

  it('puts the shared base CSS at the top of each design’s styles.css and keeps the design’s own CSS', () => {
    const root = scratch()
    writeFileSync(join(root, 'templates/noel/styles.css'), '.cover { color: red; }\n')
    syncFamily(root)
    const css = readFileSync(join(root, 'templates/noel/styles.css'), 'utf8')
    const base = readFileSync(join(root, 'packages/template-kit/family/base.css'), 'utf8')
    expect(css.startsWith(`${FAMILY_CSS_START}\n${base}`)).toBe(true)
    expect(css).toContain(FAMILY_CSS_END)
    expect(css.trimEnd().endsWith('.cover { color: red; }')).toBe(true)
    syncFamily(root)
    expect(readFileSync(join(root, 'templates/noel/styles.css'), 'utf8')).toBe(css)
    writeFileSync(
      join(root, 'templates/noel/styles.css'),
      css.replace(FAMILY_CSS_END, '.x{}\n' + FAMILY_CSS_END),
    )
    expect(familyDrift(root)).toContain('templates/noel/styles.css')
  })

  it('has no drift in this repository', () => {
    expect(familyDrift(repo)).toEqual([])
  })
})
