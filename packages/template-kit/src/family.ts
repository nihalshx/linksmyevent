/**
 * The family designs (Ivory, Marigold, Mehendi, Kasavu, Noel, Balloons, Chapel, Ring, Little star,
 * Forever) share every section except the cover. The shared copies live in packages/template-kit/family/sections; `pnpm template:family`
 * copies them into each design, because a design package must be complete on its own (it is
 * uploaded and stored as one bundle). familyDrift() is the test's guard against hand edits.
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const FAMILY_MEMBERS = [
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
] as const

export const FAMILY_SECTIONS = [
  'countdown',
  'story',
  'functions',
  'rsvp',
  'album',
  'livestream',
  'links',
  'faq',
  'footer',
  '_divider',
] as const

export const FAMILY_CSS_START =
  '/* ==== family base: copied by `pnpm template:family` from packages/template-kit/family/base.css. Edit it there. ==== */'
export const FAMILY_CSS_END = '/* ==== end of family base: this design’s own styles follow ==== */'

const baseCss = (root: string) => readFileSync(join(root, 'packages/template-kit/family/base.css'), 'utf8')
const block = (root: string) => `${FAMILY_CSS_START}\n${baseCss(root)}${FAMILY_CSS_END}\n`

/** The design's own CSS (everything after the family block, or the whole file if there is none). */
function ownCss(css: string): string {
  const end = css.indexOf(FAMILY_CSS_END)
  return end === -1 ? css : css.slice(end + FAMILY_CSS_END.length).replace(/^\n/, '')
}

const source = (root: string, name: string) =>
  join(root, 'packages/template-kit/family/sections', `${name}.liquid`)
const target = (root: string, id: string, name: string) =>
  join(root, 'templates', id, 'sections', `${name}.liquid`)

/** Copies the family sections into every member design that exists. Returns the files written. */
export function syncFamily(root: string, members: readonly string[] = FAMILY_MEMBERS): string[] {
  const written: string[] = []
  for (const id of members) {
    if (!existsSync(join(root, 'templates', id, 'sections'))) continue
    for (const name of FAMILY_SECTIONS) {
      copyFileSync(source(root, name), target(root, id, name))
      written.push(`templates/${id}/sections/${name}.liquid`)
    }
    const styles = join(root, 'templates', id, 'styles.css')
    const own = existsSync(styles) ? ownCss(readFileSync(styles, 'utf8')) : ''
    writeFileSync(styles, block(root) + own)
    written.push(`templates/${id}/styles.css`)
  }
  return written
}

/** Member files that differ from the family (edited by hand, or not synced yet). */
export function familyDrift(root: string, members: readonly string[] = FAMILY_MEMBERS): string[] {
  const drift: string[] = []
  for (const id of members) {
    if (!existsSync(join(root, 'templates', id, 'sections'))) continue
    for (const name of FAMILY_SECTIONS) {
      const file = target(root, id, name)
      if (!existsSync(file) || readFileSync(file, 'utf8') !== readFileSync(source(root, name), 'utf8'))
        drift.push(`templates/${id}/sections/${name}.liquid`)
    }
    const styles = join(root, 'templates', id, 'styles.css')
    if (!existsSync(styles) || !readFileSync(styles, 'utf8').startsWith(block(root)))
      drift.push(`templates/${id}/styles.css`)
  }
  return drift
}
