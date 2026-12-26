import { describe, expect, it } from 'vitest'
import { filmsWelcome, filmSrc } from '../src/films'

const visitor = (still: boolean, connection?: { saveData?: boolean; effectiveType?: string }) =>
  ({ matchMedia: () => ({ matches: still }), navigator: { connection } }) as unknown as Window

describe('films of the designs', () => {
  it('takes the small film for cards and the sharper one for a big phone', () => {
    expect(filmSrc({ id: 'celeste', version: '1.3.2' }, 480)).toBe('/designs/films/celeste-360.mp4?v=1.3.2')
    expect(filmSrc({ id: 'celeste', version: '1.3.2' }, 800)).toBe('/designs/films/celeste.mp4?v=1.3.2')
    expect(filmSrc({ id: 'celeste' }, 800, true)).toBe('/designs/films/celeste-360.mp4')
    expect(filmSrc({ id: 'pearl' }, 300)).toBe('/designs/films/pearl-360.mp4')
  })
  it('plays nothing for less motion, saved data or a very slow connection', () => {
    expect(filmsWelcome(visitor(false))).toBe(true)
    expect(filmsWelcome(visitor(false, { effectiveType: '4g' }))).toBe(true)
    expect(filmsWelcome(visitor(true))).toBe(false)
    expect(filmsWelcome(visitor(false, { saveData: true }))).toBe(false)
    expect(filmsWelcome(visitor(false, { effectiveType: 'slow-2g' }))).toBe(false)
  })
})
