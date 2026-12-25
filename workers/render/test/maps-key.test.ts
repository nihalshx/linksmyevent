import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain script, shared with scripts/preflight.mjs
import { mapsKeyNotes } from '../../../scripts/maps-key.mjs'

/** Without the Google Maps key no design draws a live map, so production must not go out without it. */
describe('the Google Maps key before a deploy', () => {
  it('stops production while the key is empty, and only warns staging', () => {
    const production = mapsKeyNotes('production', { MAPS_EMBED_KEY: '' })
    expect(production.problems).toHaveLength(1)
    expect(production.problems[0]).toContain('MAPS_EMBED_KEY')
    expect(production.warnings).toEqual([])
    const staging = mapsKeyNotes('staging', {})
    expect(staging.problems).toEqual([])
    expect(staging.warnings).toHaveLength(1)
    expect(staging.warnings[0]).toContain('no live map')
  })

  it('says nothing once a key is set', () => {
    for (const target of ['staging', 'production'])
      expect(mapsKeyNotes(target, { MAPS_EMBED_KEY: 'AIzaExample' })).toEqual({ problems: [], warnings: [] })
  })
})
