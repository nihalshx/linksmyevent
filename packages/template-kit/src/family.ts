/**
 * The new designs (Ivory, Marigold, Mehendi, Kasavu, Noel, Balloons) share every section except the
 * cover. The shared copies live in packages/template-kit/family/sections; `pnpm template:family`
 * copies them into each design, because a design package must be complete on its own (it is
 * uploaded and stored as one bundle). familyDrift() is the test's guard against hand edits.
 */
import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const FAMILY_MEMBERS = ['ivory', 'marigold', 'mehendi', 'kasavu', 'noel', 'balloons'] as const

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
  }
  return drift
}
