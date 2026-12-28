import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EventContentSchema,
  PageSettingsSchema,
  WishInputSchema,
  applyPageSettings,
  musicOf,
  thankYouOf,
  wishesOn,
  badgeOn,
  liveMapOn,
  dressColoursOn,
  type EventContent,
} from '../src'

/** Thank-you page, music and wishes (plan 2026-12-02-guest-extras, Task 1). */

const sample = (): EventContent =>
  EventContentSchema.parse(
    JSON.parse(readFileSync(join(import.meta.dirname, '..', 'samples', 'wedding-5-functions.json'), 'utf8')),
  )

describe('defaults for pages made before Part 8', () => {
  it('has no thank-you page, no music and wishes on', () => {
    const c = sample()
    expect(thankYouOf(c)).toEqual({ on: false })
    expect(musicOf(c)).toEqual({ on: false })
    expect(wishesOn(c)).toBe(true)
  })
})

describe('page settings', () => {
  it('turns on the thank-you page, chooses a song and turns wishes off', () => {
    const song = { kind: 'own' as const, id: 'sng_abcdefgh1234', title: 'Our first dance' }
    const s = PageSettingsSchema.parse({ thankYou: { on: true }, music: { on: true, song }, wishes: false })
    const c = applyPageSettings(sample(), s)
    expect(thankYouOf(c)).toEqual({ on: true })
    expect(musicOf(c)).toEqual({ on: true, song })
    expect(wishesOn(c)).toBe(false)
    expect(EventContentSchema.safeParse(c).success).toBe(true)
  })

  it('refuses a song id that could point anywhere else', () => {
    const bad = { on: true, song: { kind: 'own', id: '../x', title: 'x' } }
    expect(PageSettingsSchema.safeParse({ music: bad }).success).toBe(false)
    const long = { on: true, song: { kind: 'library', id: 'med_abcdefgh1234', title: 'x'.repeat(61) } }
    expect(PageSettingsSchema.safeParse({ music: long }).success).toBe(false)
  })
})

describe('WishInputSchema', () => {
  const msg = (input: unknown) => {
    const r = WishInputSchema.safeParse(input)
    return r.success ? null : r.error.issues[0]!.message
  }
  it('asks for a name and a wish in plain words', () => {
    expect(msg({ name: '   ', message: 'Congratulations!' })).toBe('Please add your name.')
    expect(msg({ name: 'Asha', message: ' ' })).toBe('Please write your wish.')
    expect(msg({ name: 'Asha', message: 'x'.repeat(301) })).toBe('Please keep your wish under 300 letters.')
  })
  it('keeps markup and emoji as text', () => {
    const r = WishInputSchema.parse({ name: ' Asha ', message: '<b>hi</b> 🎉' })
    expect(r).toEqual({ name: 'Asha', message: '<b>hi</b> 🎉' })
  })
})

// Owner, 26 Dec 2026: couples choose a live Google map of the venue, and may hide a design's dress-colour dots.
describe('the couple’s design switches', () => {
  it('a page shows the design as drawn until the couple changes it: no live map, colour dots on', () => {
    const c = sample()
    expect(liveMapOn(c)).toBe(false)
    expect(dressColoursOn(c)).toBe(true)
  })
  it('keeps the couple’s choice in the page’s settings', () => {
    const c = sample()
    c.settings.liveMap = true
    c.settings.dressColours = false
    const kept = EventContentSchema.parse(c)
    expect(liveMapOn(kept)).toBe(true)
    expect(dressColoursOn(kept)).toBe(false)
  })
})

// Owner, 28 Dec 2026: a Plus couple may turn the Linksmyevent badge off; it is on until they do.
describe('the badge switch', () => {
  it('is on for every page until the couple turns it off', () => {
    expect(badgeOn(sample())).toBe(true)
    const off = applyPageSettings(sample(), PageSettingsSchema.parse({ badge: false }))
    expect(badgeOn(off)).toBe(false)
    expect(EventContentSchema.safeParse(off).success).toBe(true)
    expect(badgeOn(applyPageSettings(off, { badge: true }))).toBe(true)
  })
})
