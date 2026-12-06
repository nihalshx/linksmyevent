import { describe, expect, it } from 'vitest'
import { indiaStarts } from '../src/admin-queries'

// The owner counts a day in India: money "today" starts at midnight there, 18:30 UTC the day before.
describe('where a day and a month start in India', () => {
  it('early morning in India is still the day before in UTC', () => {
    const s = indiaStarts(new Date('2026-12-05T20:00:00Z')) // 1:30 am on 6 Dec in India
    expect(s.today.toISOString()).toBe('2026-12-05T18:30:00.000Z')
    expect(s.month.toISOString()).toBe('2026-11-30T18:30:00.000Z')
    expect(s.lastMonth.toISOString()).toBe('2026-10-31T18:30:00.000Z')
  })

  it('January looks back to December of the year before', () => {
    const s = indiaStarts(new Date('2027-01-10T06:00:00Z'))
    expect(s.month.toISOString()).toBe('2026-12-31T18:30:00.000Z')
    expect(s.lastMonth.toISOString()).toBe('2026-11-30T18:30:00.000Z')
  })

  it('lists the last days oldest first, ending today', () => {
    expect(indiaStarts(new Date('2026-12-05T20:00:00Z')).days(3)).toEqual([
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ])
  })
})
