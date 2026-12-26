import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { designFilm, filmTag } from './design-films'
import { templates } from './templates'

const at = (path: string) => new URL(`../../${path}`, import.meta.url).pathname

// "The opening animations are not seen anywhere we show the templates" (owner, 26 Dec 2026).
describe('films of the real openings', () => {
  it.each(templates.map((t) => t.id))('%s has a film of its current version, in both sizes', (id) => {
    const design = JSON.parse(readFileSync(at(`../../templates/${id}/template.json`), 'utf8')) as {
      version: string
    }
    expect(designFilm(id)?.version, `film ${id} again: scripts/design-films.mjs`).toBe(design.version)
    expect(filmTag(id)).toBe(`${id}@${design.version}`)
    for (const size of ['', '-360'])
      expect(existsSync(at(`public/designs/films/${id}${size}.mp4`))).toBe(true)
  })
})
