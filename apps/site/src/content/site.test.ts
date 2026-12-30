import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { assertPricesFinal, formatPrice } from '../lib/prices'
import { site } from './site'
import { designPath, relatedDesigns, showsLine, templateById, templates, useItUrl } from './templates'

describe('site content', () => {
  it('never says beta', () => {
    expect(JSON.stringify(site).toLowerCase()).not.toContain('beta')
  })

  it('keeps no sample reviews in the code: real, verified ones come from the website settings', () => {
    expect(site.reviews).not.toHaveProperty('items')
  })

  it('has the two plans, Free at no cost and Plus marked (no Pro plan, owner 20 Dec 2026)', () => {
    expect(site.pricing.plans.map((p) => p.id)).toEqual(['free', 'plus'])
    const [free, plus] = site.pricing.plans
    expect(free.yearlyPaise).toBe(0)
    expect(plus.badge).toBeTruthy()
  })

  it('sells by the year only, and says how long Free is open (owner, 14 Dec 2026)', () => {
    expect(JSON.stringify(site.pricing).toLowerCase()).not.toContain('monthly')
    expect(JSON.stringify(site.pricing).toLowerCase()).not.toContain('a month')
    expect(site.pricing.plans[0].items).toContain('Open to guests for 14 days')
    expect(site.pricing.forever).toBe('to start')
  })
})

describe('designs (fresh start: the new designs are added as they are built)', () => {
  it('lists the designs that are built', () => {
    expect(templates.map((t) => t.id)).toEqual([
      'rose-swan',
      'celeste',
      'kingfisher-courtyard',
      'peony-cake',
      'the-ring-box',
      'garden-gate',
      'orchard-lights',
      'ink-and-petal',
      'sakura-drive',
      'wisteria-court',
      'willow-river',
      'moonrise',
      'balloon-post',
      'silk-peacocks',
      'paper-palace',
      'silver-locket',
      'velvet-hour',
      'the-garden-walk',
      'painted-lotus',
      'white-curtains',
      'jacaranda-house',
      'shikara-lake',
      'kavad-nights',
      'midnight-lace',
      'raj-bagh',
      'kesar-mahal',
      'thirumanam',
      'riviera-garden',
      'candlelit-garden',
      'nacre',
      'ruby',
      'blue-florence',
      'pearl',
      'peony',
      'bordeaux',
      'calla',
      'photo-booth',
    ])
    expect(templateById('rose-swan')).toMatchObject({ name: 'Rosé Swan', tier: 'premium', photos: 4 })
    const celeste = templateById('celeste')
    expect(celeste.tier).toBe('premium')
    expect(celeste.occasions).toEqual(['wedding', 'engagement', 'anniversary'])
    // Owner, 26 Dec 2026: Simple is gone, and Midnight Lace is the one free design.
    expect(templates.filter((t) => t.tier === 'free').map((t) => t.name)).toEqual(['Midnight Lace'])
  })

  it('gives every design a page: unique link, words for Google, what is inside, its colours', () => {
    expect(new Set(templates.map((t) => t.slug)).size).toBe(templates.length)
    for (const t of templates) {
      expect(t.slug).toMatch(/^[a-z0-9-]+$/)
      expect(t.description.length).toBeGreaterThan(60)
      expect(t.description.length).toBeLessThanOrEqual(155)
      expect(t.features.length).toBeGreaterThanOrEqual(4)
      expect(t.colours.length).toBeGreaterThanOrEqual(1)
    }
    expect(designPath(templateById('midnight-lace'))).toBe('/templates/midnight-lace')
  })

  it('gives every design a picture for when its link is shared (scripts/make-images.cjs)', () => {
    for (const t of templates)
      expect(existsSync(join(import.meta.dirname, `../../public/og/designs/${t.slug}.png`)), t.slug).toBe(
        true,
      )
  })

  it('starts a page on a design’s real id', () => {
    expect(useItUrl(templateById('midnight-lace'))).toBe('/account/make?design=midnight-lace')
    expect(useItUrl(templateById('celeste'))).toBe('/account/make?design=celeste')
    expect(useItUrl(templateById('rose-swan'))).toBe('/account/make?design=rose-swan')
  })

  it('suggests other designs, never the same one', () => {
    const related = relatedDesigns(templateById('celeste'))
    expect(related.map((t) => t.id)).toEqual(['rose-swan', 'kingfisher-courtyard', 'peony-cake'])
    expect(relatedDesigns(templateById('midnight-lace')).map((t) => t.id)).not.toContain('midnight-lace')
  })

  it('has the words for a design page', () => {
    const w = site.designPage
    expect(w.tryLive).toBe('Try it live')
    expect(w.faq.length).toBe(3)
    expect(w.price.free).toContain('{name}')
    expect(w.price.plus).toContain('{name}')
  })

  it('marks the newest designs new and says what each design shows', () => {
    // Every design is from the owner's kits of December 2026.
    for (const t of templates) expect(t.isNew, t.id).toBe(true)
    expect(showsLine(templateById('rose-swan'))).toBe('Shows Countdown, functions, map, replies, 4 photos')
    expect(showsLine(templateById('celeste'))).toBe('Shows Countdown, functions, map, replies, 6 photos')
    for (const t of templates) expect(t.shows.length).toBeGreaterThan(0)
  })

  it('says how many photos each design shows, as its own template.json does (Part 8d)', () => {
    const root = join(import.meta.dirname, '../../../..')
    const dirs: Record<string, string> = {
      'rose-swan': 'templates/rose-swan',
      celeste: 'templates/celeste',
    }
    for (const t of templates) {
      const manifest = JSON.parse(
        readFileSync(join(root, dirs[t.id] ?? `templates/${t.id}`, 'template.json'), 'utf8'),
      )
      const { cover, story, gallery } = manifest.photoSpots
      expect(t.photos, t.id).toBe((cover ? 1 : 0) + (story ? 1 : 0) + gallery)
    }
    expect(showsLine({ ...templateById('celeste'), photos: 1 })).toMatch(/, 1 photo$/)
    expect(showsLine({ ...templateById('celeste'), photos: 0 })).toBe(
      'Shows Countdown, functions, map, replies',
    )
  })

  it('refuses unknown design ids', () => {
    expect(() => templateById('nope')).toThrow()
  })

  it('has words for the gallery while there are no designs yet', () => {
    const empty = site.templatesPage.empty
    expect(empty.heading).toBe('New designs are on the way')
    expect(empty.sub).toBeTruthy()
    expect(empty.cta).toBeTruthy()
  })
})

describe('prices', () => {
  it('blocks sample prices from production only', () => {
    expect(() => assertPricesFinal('production', { pricesFinal: false })).toThrow()
    expect(() => assertPricesFinal('staging', { pricesFinal: false })).not.toThrow()
    expect(() => assertPricesFinal('production', { pricesFinal: true })).not.toThrow()
  })

  it('formats paise as rupees', () => {
    expect(formatPrice(29900)).toBe('₹299')
    expect(formatPrice(299000)).toBe('₹2,990')
    expect(formatPrice(0)).toBe('₹0')
  })
})

// No Pro plan (owner, 20 Dec 2026): the website's words never name it.
describe('words without a Pro plan', () => {
  it('never says Pro, in the plans or anywhere else', async () => {
    const landing = { ...(await import('./landing')) }
    for (const text of [JSON.stringify(site), JSON.stringify(landing)]) expect(text).not.toMatch(/\bPro\b/)
  })
})

describe('what’s inside says how many photos (owner, 28 Dec 2026)', () => {
  it('counts the couple’s own photos in plain words', async () => {
    const { photosLine } = await import('./templates')
    expect(photosLine({ photos: 10 })).toBe('Room for 10 of your photos')
    expect(photosLine({ photos: 1 })).toBe('Room for 1 photo of yours')
    expect(photosLine({ photos: 0 })).toBe('No photos needed: the design is all drawn art')
  })
})
