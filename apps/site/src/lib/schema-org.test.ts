import { describe, expect, it } from 'vitest'
import { softwareApplication, website } from './schema-org'

/** What search engines read about the site (docs/06-seo-performance.md, research of Dec 2026). */
describe('structured data', () => {
  it('gives Google the site name and the ways people write it', () => {
    const w = website()
    expect(w.name).toBe('Linksmyevent')
    expect(w.alternateName).toEqual(['Links My Event', 'linksmyevent.com'])
    expect(w.url).toBe('https://linksmyevent.com')
  })

  it('has no search box action: Google no longer shows one', () => {
    expect(website()).not.toHaveProperty('potentialAction')
  })

  it('never claims ratings we do not have', () => {
    const app = softwareApplication()
    expect(app).not.toHaveProperty('aggregateRating')
    expect(app).not.toHaveProperty('review')
    expect(app.offers.price).toBe('0')
  })
})
