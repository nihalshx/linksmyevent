import { describe, expect, it } from 'vitest'
import { tabIsCurrent } from '../src/components/AccountBar'

describe('tabIsCurrent', () => {
  const home = { to: '/' }
  const page = { to: '/page' }
  const more = { to: '/more', also: ['/wishes'] }

  it('lights Home only on the home screen', () => {
    expect(tabIsCurrent(home, '/')).toBe(true)
    expect(tabIsCurrent(home, '/guests')).toBe(false)
  })

  it('lights a tab on its own screens and the screens under it', () => {
    expect(tabIsCurrent(page, '/page')).toBe(true)
    expect(tabIsCurrent(page, '/page/settings')).toBe(true)
    expect(tabIsCurrent(page, '/pages')).toBe(false)
  })

  it('keeps More lit on Wishes, which opens from More', () => {
    expect(tabIsCurrent(more, '/wishes')).toBe(true)
    expect(tabIsCurrent(more, '/more/plan')).toBe(true)
    expect(tabIsCurrent(page, '/wishes')).toBe(false)
  })
})
