import { describe, expect, it } from 'vitest'
// The same check `pnpm preflight production` runs before going live.
import { businessFactNotes, missingBusinessFacts } from '../../../../scripts/business-facts.mjs'
import facts from './business.json'

const filled = {
  legalName: 'Asha Menon, trading as Linksmyevent',
  address: '12 MG Road, Kochi, Kerala 682016',
  phone: '+91 98765 43210',
  grievanceOfficer: { name: 'Asha Menon', designation: 'Founder', email: '', phone: '' },
}

describe('business details the law asks for', () => {
  it('names every empty fact in plain words', () => {
    expect(missingBusinessFacts(facts)).toEqual([
      'legal name',
      'business address',
      'customer-care phone',
      'grievance officer’s name',
      'grievance officer’s designation',
    ])
  })

  it('treats spaces as empty and accepts a filled-in set', () => {
    expect(missingBusinessFacts({ ...filled, phone: '   ' })).toEqual(['customer-care phone'])
    expect(missingBusinessFacts(filled)).toEqual([])
  })

  it('stops production while any is missing, and only warns on staging', () => {
    const empty = { ...filled, address: '' }
    expect(businessFactNotes('production', empty).problems).toEqual([
      'apps/site/src/content/business.json: business address is empty. Indian law asks for it on the website before taking payments',
    ])
    expect(businessFactNotes('staging', empty)).toEqual({
      problems: [],
      warnings: [
        'apps/site/src/content/business.json: business address is empty (production won’t go live without it)',
      ],
    })
    expect(businessFactNotes('production', filled)).toEqual({ problems: [], warnings: [] })
  })
})
