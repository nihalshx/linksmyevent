import { describe, expect, it } from 'vitest'
import { tabIsCurrent } from '../src/components/AccountBar'

describe('tabIsCurrent', () => {
  const home = { to: '/' }
  const page = { to: '/page' }
  const guests = { to: '/guests', also: ['/wishes'] }
  const more = { to: '/more' }

  it('lights Home only on the home screen', () => {
    expect(tabIsCurrent(home, '/')).toBe(true)
    expect(tabIsCurrent(home, '/guests')).toBe(false)
  })

  it('lights a tab on its own screens and the screens under it', () => {
    expect(tabIsCurrent(page, '/page')).toBe(true)
    expect(tabIsCurrent(page, '/page/settings')).toBe(true)
    expect(tabIsCurrent(page, '/pages')).toBe(false)
  })

  it('keeps Guests lit on Wishes and Page stats, which open from Guests (owner, 28 Dec 2026)', () => {
    expect(tabIsCurrent(guests, '/wishes')).toBe(true)
    expect(tabIsCurrent(guests, '/guests/stats')).toBe(true)
    expect(tabIsCurrent(more, '/wishes')).toBe(false)
    expect(tabIsCurrent(more, '/more/plan')).toBe(true)
    expect(tabIsCurrent(page, '/wishes')).toBe(false)
  })
})
