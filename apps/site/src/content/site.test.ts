import { describe, expect, it } from 'vitest'
import { assertPricesFinal, formatPrice } from '../lib/prices'
import { site } from './site'
import { designPath, relatedDesigns, templateById, templates, useItUrl } from './templates'

describe('site content', () => {
  it('never says beta', () => {
    expect(JSON.stringify(site).toLowerCase()).not.toContain('beta')
  })

  it('keeps the sample reviews hidden by default', () => {
    expect(site.reviews.enabled).toBe(false)
  })

  it('has the four plans, Free at no cost and Plus marked', () => {
    expect(site.pricing.plans.map((p) => p.id)).toEqual(['free', 'plus', 'pro', 'business'])
    const [free, plus] = site.pricing.plans
    expect(free.monthlyPaise).toBe(0)
    expect(plus.badge).toBeTruthy()
  })

  it('only names designs that exist in the showcase tabs', () => {
    const ids = new Set(templates.map((t) => t.id))
    for (const tab of site.showcase.tabs) for (const id of tab.templateIds) expect(ids.has(id)).toBe(true)
  })
})

describe('designs (fresh start: the new designs are added as they are built)', () => {
  it('lists the designs that are built', () => {
    expect(templates.map((t) => t.id)).toEqual(['celeste', 'starter'])
    const celeste = templateById('celeste')
    expect(celeste.tier).toBe('premium')
    expect(celeste.occasions).toEqual(['wedding', 'engagement', 'anniversary'])
    expect(templateById('starter')).toMatchObject({ name: 'Simple', tier: 'free' })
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
    expect(designPath(templateById('starter'))).toBe('/templates/simple')
  })

  it('starts setup on a design’s real id (Simple is starter)', () => {
    expect(useItUrl(templateById('starter'))).toBe('https://app.linksmyevent.com/signup?design=starter')
    expect(useItUrl(templateById('celeste'))).toBe('https://app.linksmyevent.com/signup?design=celeste')
  })

  it('suggests other designs, never the same one', () => {
    const related = relatedDesigns(templateById('celeste'))
    expect(related.map((t) => t.id)).toEqual(['starter'])
    expect(relatedDesigns(templateById('starter')).map((t) => t.id)).not.toContain('starter')
  })

  it('has the words for a design page', () => {
    const w = site.designPage
    expect(w.tryLive).toBe('Try it live')
    expect(w.faq.length).toBe(3)
    expect(w.price.free).toContain('{name}')
    expect(w.price.plus).toContain('{name}')
  })

  it('keeps the home showcase hidden until there are more designs', () => {
    expect(site.showcase.tabs.every((tab) => tab.templateIds.length === 0)).toBe(true)
  })

  it('refuses unknown design ids', () => {
    expect(() => templateById('nope')).toThrow()
  })

  it('shows sample pages in the hero phones, not designs', () => {
    expect(site.hero.phones).toHaveLength(3)
    for (const phone of site.hero.phones) {
      expect(phone.sample.kicker).toBeTruthy()
      expect(phone.sample.names).toBeTruthy()
      expect(phone.sample.date).toBeTruthy()
      expect(phone.sample.button).toBe('Will you come?')
      expect(phone).not.toHaveProperty('template')
    }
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
