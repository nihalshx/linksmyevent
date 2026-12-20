import { describe, expect, it } from 'vitest'
import { site } from '../content/site'

// No Pro plan (owner, 20 Dec 2026): the website shows Free and Plus, and nothing about a photo album by face.
describe('the plans the website shows', () => {
  it('shows Free and Plus only', () => {
    expect(site.pricing.plans.map((p) => p.id)).toEqual(['free', 'plus'])
  })

  it('compares two plans in every row, with no row left from Pro', () => {
    expect(site.pricing.compare.every((r) => r.values.length === 2)).toBe(true)
    const rows = site.pricing.compare.map((r) => r.row)
    expect(rows).not.toContain('Photo album after the day')
    expect(rows).not.toContain('Guests find their photos by face')
    expect(site.pricing.compare.find((r) => r.row === 'Live pages')!.values).toEqual(['1', '1'])
  })

  // No own domains (owner, 20 Dec 2026): pages live on a Linksmyevent link only.
  it('promises no own domain, in the plans or anywhere else', async () => {
    const landing = { ...(await import('../content/landing')) }
    const { defaultSiteSettings } = await import('@linksmyevent/content')
    for (const words of [site, landing, defaultSiteSettings()])
      expect(JSON.stringify(words)).not.toMatch(/own domain/i)
  })

  it('says Pro nowhere in its words', () => {
    expect(JSON.stringify(site)).not.toMatch(/\bPro\b/)
  })
})
