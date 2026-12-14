import { describe, expect, it } from 'vitest'
import { site } from '../content/site'
import { compareShown, plansShown } from './plans'

// Admin can close Pro (owner, 14 Dec 2026): the website then shows Free and Plus only.
describe('the plans the website shows', () => {
  it('shows all three plans while Pro is offered', () => {
    expect(plansShown(false).map((p) => p.id)).toEqual(['free', 'plus', 'pro'])
    const c = compareShown(false)
    expect(c.plans.map((p) => p.id)).toEqual(['free', 'plus', 'pro'])
    expect(c.rows).toHaveLength(site.pricing.compare.length)
    expect(c.rows.every((r) => r.values.length === 3)).toBe(true)
  })

  it('leaves Pro out when it is closed, and the rows only Pro had', () => {
    expect(plansShown(true).map((p) => p.id)).toEqual(['free', 'plus'])
    const c = compareShown(true)
    expect(c.plans.map((p) => p.id)).toEqual(['free', 'plus'])
    expect(c.rows.every((r) => r.values.length === 2)).toBe(true)
    expect(c.rows.map((r) => r.row)).not.toContain('Photo album after the day')
    expect(c.rows.map((r) => r.row)).not.toContain('Guests find their photos by face')
    expect(c.rows.find((r) => r.row === 'Live pages')!.values).toEqual(['1', '1'])
  })
})
