import { describe, expect, it } from 'vitest'
import { continueLine } from './continue'

describe('continueLine: the sentence on the "continue where you left off" bar', () => {
  it('names the couple', () => {
    expect(continueLine(JSON.stringify({ primary: 'Anu', secondary: 'Rahul' }))).toBe(
      'Your page for Anu & Rahul is saved.',
    )
  })
  it('names one person when there is no second name', () => {
    expect(continueLine(JSON.stringify({ primary: 'Meera', secondary: '' }))).toBe(
      'Your page for Meera is saved.',
    )
    expect(continueLine(JSON.stringify({ primary: ' Meera ' }))).toBe('Your page for Meera is saved.')
  })
  it('says nothing without a name, a draft, or a readable draft', () => {
    expect(continueLine(JSON.stringify({ primary: '  ' }))).toBeNull()
    expect(continueLine(JSON.stringify({ primary: 42 }))).toBeNull()
    expect(continueLine('{broken')).toBeNull()
    expect(continueLine('null')).toBeNull()
    expect(continueLine(null)).toBeNull()
  })
  it('cuts very long names', () => {
    const line = continueLine(JSON.stringify({ primary: 'x'.repeat(500), secondary: 'y'.repeat(500) }))!
    expect(line.length).toBeLessThan(140)
  })
})
