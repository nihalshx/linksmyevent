import { describe, expect, it } from 'vitest'
import { barHeights, dayWords, monthChange, wholeRupees } from '../src/lib/money'

describe('this month against last month', () => {
  it('says how far up or down, to the whole percent', () => {
    expect(monthChange(150_000, 100_000)).toEqual({ tone: 'up', words: '50% more than last month' })
    expect(monthChange(92_000, 100_000)).toEqual({ tone: 'down', words: '8% less than last month' })
    expect(monthChange(100_000, 100_000)).toEqual({ tone: 'same', words: 'Same as last month' })
  })
  it('has nothing to compare when last month was empty', () => {
    expect(monthChange(150_000, 0)).toBeNull()
    expect(monthChange(0, 0)).toBeNull()
  })
})

describe('the money chart', () => {
  it('scales bars to the best day and keeps a paid day visible', () => {
    expect(barHeights([0, 50, 100, 1], 100)).toEqual([0, 50, 100, 3])
  })
  it('draws nothing when no money came in', () => {
    expect(barHeights([0, 0], 100)).toEqual([0, 0])
  })
  it('names a day the way people say it', () => {
    expect(dayWords('2026-12-06')).toBe('Sun, 6 Dec')
  })
})

describe('the big money numbers', () => {
  it('are whole rupees', () => {
    expect(wholeRupees(2799420)).toBe('₹27,994')
    expect(wholeRupees(8509350)).toBe('₹85,094')
    expect(wholeRupees(0)).toBe('₹0')
  })
})
