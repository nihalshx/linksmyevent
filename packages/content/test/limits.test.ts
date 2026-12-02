import { describe, expect, it } from 'vitest'
import { FREE_OPEN_DAYS, FREE_REPLY_LIMIT, freeDaysLeft, freeUntil } from '../src'

describe('Free is open to guests for 30 days (owner, 3 Dec 2026)', () => {
  it('counts 30 days from the day the page first went live', () => {
    expect(FREE_OPEN_DAYS).toBe(30)
    expect(FREE_REPLY_LIMIT).toBe(50)
    expect(freeUntil('2026-11-19T10:00:00.000Z')).toBe('2026-12-19T10:00:00.000Z')
    expect(freeUntil(new Date('2026-11-19T10:00:00.000Z'))).toBe('2026-12-19T10:00:00.000Z')
  })

  it('says how many days are left, never less than none', () => {
    const until = '2026-12-19T10:00:00.000Z'
    expect(freeDaysLeft(until, new Date('2026-11-19T10:00:00.000Z'))).toBe(30)
    expect(freeDaysLeft(until, new Date('2026-12-14T10:00:00.000Z'))).toBe(5)
    // Part of a day still counts as a day: "1 more day" until the last minute.
    expect(freeDaysLeft(until, new Date('2026-12-18T18:00:00.000Z'))).toBe(1)
    expect(freeDaysLeft(until, new Date('2026-12-19T10:00:00.000Z'))).toBe(0)
    expect(freeDaysLeft(until, new Date('2027-01-05T00:00:00.000Z'))).toBe(0)
  })
})
