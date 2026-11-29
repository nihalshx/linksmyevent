import { describe, expect, it } from 'vitest'
import { assertPricesFinal, formatPrice } from '../lib/prices'
import { site } from './site'
import { templateById, templates } from './templates'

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
    expect(templates.map((t) => t.id)).toEqual(['celeste'])
    const celeste = templateById('celeste')
    expect(celeste.tier).toBe('premium')
    expect(celeste.occasions).toEqual(['wedding', 'engagement', 'anniversary'])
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
