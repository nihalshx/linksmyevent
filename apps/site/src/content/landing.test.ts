import { describe, expect, it } from 'vitest'
import { CITY_PAGES, COMPARE, OCCASION_PAGES } from './landing'
import { templates } from './templates'

/** Pages people find through Google (plan 2026-12-02-website-pages-and-blog, Task 6). */

const seoOk = (title: string, description: string) => {
  expect(title.length, title).toBeGreaterThanOrEqual(30)
  expect(title.length, title).toBeLessThanOrEqual(60)
  expect(description.length, description).toBeGreaterThanOrEqual(70)
  expect(description.length, description).toBeLessThanOrEqual(160)
}

describe('occasion pages', () => {
  it('has the five pages at the addresses Google knows', () => {
    expect(OCCASION_PAGES.map((p) => p.path)).toEqual([
      '/wedding-website',
      '/engagement-invitation',
      '/birthday-invitation-link',
      '/baby-shower-invitation',
      '/anniversary-invitation',
    ])
  })
  it('each has six features, four questions, good search words and a real design', () => {
    for (const p of OCCASION_PAGES) {
      expect(p.features, p.path).toHaveLength(6)
      expect(p.faq, p.path).toHaveLength(4)
      seoOk(p.title, p.description)
      expect(
        templates.some((t) => t.occasions.includes(p.occasion)),
        p.path,
      ).toBe(true)
    }
  })
})

describe('city pages: no thin pages', () => {
  it('has the first ten cities', () => {
    expect(CITY_PAGES.map((c) => c.slug)).toEqual([
      'kochi',
      'thiruvananthapuram',
      'kozhikode',
      'thrissur',
      'chennai',
      'bangalore',
      'hyderabad',
      'mumbai',
      'delhi',
      'pune',
    ])
  })
  it('each has its own timeline, four tips, three questions and good search words', () => {
    for (const c of CITY_PAGES) {
      expect(c.timeline, c.slug).toHaveLength(4)
      expect(c.tips, c.slug).toHaveLength(4)
      expect(c.faq, c.slug).toHaveLength(3)
      seoOk(c.title, c.description)
    }
  })
  it('no tip, timeline note or question appears in two cities', () => {
    const seen = new Map<string, string>()
    for (const c of CITY_PAGES) {
      const words = [
        ...c.tips.flatMap((t) => [t.title, t.text]),
        ...c.timeline.map((t) => t.note),
        ...c.faq.flatMap((f) => [f.q, f.a]),
        c.sub,
        c.description,
      ]
      for (const w of words) {
        const key = w.toLowerCase().replaceAll(c.city.toLowerCase(), '{city}')
        expect(seen.get(key), `“${w}” is in ${seen.get(key)} and ${c.slug}`).toBeUndefined()
        seen.set(key, c.slug)
      }
    }
  })
  it('each city’s words are about that city', () => {
    for (const c of CITY_PAGES) {
      const all = JSON.stringify(c)
      expect(all.split(c.city).length - 1, c.slug).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('comparison page', () => {
  it('compares seven things, with good search words', () => {
    expect(COMPARE.rows).toHaveLength(7)
    seoOk(COMPARE.title, COMPARE.description)
  })
})
