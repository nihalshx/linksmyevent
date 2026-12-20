import type { Offer } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { offerTiles } from './offer'

// Plans are sold by the year only (owner, 14 Dec 2026), so the pop-up shows the year's price: no price a
// month, which read like a monthly charge. Plus is the one paid plan (owner, 20 Dec 2026).
describe('the offer pop-up prices', () => {
  it('shows the price of Plus for the year, before and with the offer', () => {
    expect(offerTiles({ plusPct: 20 } as Offer)).toEqual([
      { id: 'plus', name: 'Plus', was: '₹399', now: '₹319', save: '₹80' },
    ])
  })
})
