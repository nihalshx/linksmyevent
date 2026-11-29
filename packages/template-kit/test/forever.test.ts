import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import { renderLocal } from '../src/local-render'
import { loadSample } from '../src/samples'

const repo = join(import.meta.dirname, '..', '..', '..')

function forever(marriedYear: number | undefined): string {
  const content = loadSample('anniversary.json')
  if (marriedYear === undefined) delete content.people.marriedYear
  else content.people.marriedYear = marriedYear
  const text = renderLocal(buildBundle(join(repo, 'templates', 'forever')), content, {
    origin: 'http://localhost',
  })
  return text.replace(/\s+/g, ' ')
}

describe('Forever, the anniversary design', () => {
  it('shows the years together when the couple gave the year they married', () => {
    const page = forever(2002)
    expect(page).toContain('>25<')
    expect(page).toContain('25th anniversary')
    expect(page).toContain('Together since 2002')
  })

  it('shows an infinity sign, and never "0 years", without the year', () => {
    const page = forever(undefined)
    expect(page).toContain('∞')
    expect(page).toContain('celebrate their anniversary')
    expect(page).not.toMatch(/\b0 years|\b0th\b/)
  })

  it('says "1 year" and "1st" for a first anniversary', () => {
    const page = forever(2026)
    expect(page).toContain('1st anniversary')
    expect(page).toMatch(/>\s?year\s?</)
    expect(page).not.toMatch(/\b1 years\b/)
  })
})
