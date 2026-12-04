import { describe, expect, it } from 'vitest'
import { shouldReloadForUpdate } from '../src/update'

describe('shouldReloadForUpdate: a screen file is gone because we published a new version', () => {
  it('reloads the first time', () => {
    expect(shouldReloadForUpdate(null, 1_000_000)).toBe(true)
  })
  it('does not reload again right away, so a real fault cannot loop', () => {
    expect(shouldReloadForUpdate('1000000', 1_000_000 + 30_000)).toBe(false)
  })
  it('reloads again later (another update the same day)', () => {
    expect(shouldReloadForUpdate('1000000', 1_000_000 + 61_000)).toBe(true)
  })
  it('treats a junk saved time as never', () => {
    expect(shouldReloadForUpdate('junk', 1_000_000)).toBe(true)
  })
})
