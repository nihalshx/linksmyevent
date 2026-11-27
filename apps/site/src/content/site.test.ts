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

describe('designs', () => {
  it('has the 11 launch designs with unique ids', () => {
    const ids = templates.map((t) => t.id)
    expect(new Set(ids).size).toBe(11)
    expect(ids).toEqual([
      'ivory',
      'marigold',
      'mehendi',
      'royal',
      'chapel',
      'kasavu',
      'noel',
      'balloons',
      'ring',
      'little-star',
      'forever',
    ])
  })

  it('finds a design by id and refuses unknown ids', () => {
    expect(templateById('kasavu').name).toBe('Kasavu')
    expect(() => templateById('nope')).toThrow()
  })

  it('marks Mehendi, Royal, Ring and Forever as premium', () => {
    expect(templates.filter((t) => t.tier === 'premium').map((t) => t.id)).toEqual([
      'mehendi',
      'royal',
      'ring',
      'forever',
    ])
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
