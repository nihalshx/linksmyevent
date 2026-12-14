import type { Offer } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { offerTiles } from './offer'

// The pop-up shows the yearly offer as a price a month (owner, 6 Dec 2026): it reads smaller, and the line
// under it says what is really paid, once a year. Months round up, so the pop-up never promises less.
describe('the offer pop-up prices', () => {
  const offer = { plusPct: 20, proPct: 25 } as Offer
  it('shows the yearly offer price by the month, with the yearly amount said plainly', () => {
    expect(offerTiles(offer)).toEqual([
      { id: 'plus', name: 'Plus', was: '₹334', now: '₹267', save: '₹800', yearly: '₹3,200 paid once a year' },
      { id: 'pro', name: 'Pro', was: '₹417', now: '₹313', save: '₹1,250', yearly: '₹3,750 paid once a year' },
    ])
  })

  it('leaves Pro out while admin has closed it (owner, 14 Dec 2026)', () => {
    expect(offerTiles(offer, true).map((t) => t.id)).toEqual(['plus'])
  })
})
