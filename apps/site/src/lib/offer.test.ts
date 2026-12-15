import type { Offer } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { offerTiles } from './offer'

// Plans are sold by the year only (owner, 14 Dec 2026), so the pop-up shows the year's price: no price a
// month, which read like a monthly charge.
describe('the offer pop-up prices', () => {
  const offer = { plusPct: 20, proPct: 25 } as Offer
  it('shows the price for the year, before and with the offer', () => {
    expect(offerTiles(offer)).toEqual([
      { id: 'plus', name: 'Plus', was: '₹399', now: '₹319', save: '₹80' },
      { id: 'pro', name: 'Pro', was: '₹5,000', now: '₹3,750', save: '₹1,250' },
    ])
  })

  it('leaves Pro out while admin has closed it (owner, 14 Dec 2026)', () => {
    expect(offerTiles(offer, true).map((t) => t.id)).toEqual(['plus'])
  })
})
