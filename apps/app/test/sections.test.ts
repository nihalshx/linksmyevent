import { defaultContent, publishProblems } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import {
  draws,
  hasWords,
  inOrder,
  isOn,
  madeTitle,
  movable,
  moveTo,
  onPage,
  putPart,
  turn,
} from '../src/lib/sections'

const page = () => defaultContent('wedding', { primary: 'Anu', secondary: 'Rahul', mainDate: '2027-02-14' })

describe('the parts of a page', () => {
  it('has one switch for guest replies and one for the countdown', () => {
    const c = page()
    for (const type of ['rsvp', 'countdown'] as const) {
      turn(c, type, false)
      expect(isOn(c, type)).toBe(false)
      turn(c, type, true)
      expect(isOn(c, type)).toBe(true)
    }
    c.rsvp.enabled = false
    expect(isOn(c, 'rsvp')).toBe(false)
    turn(c, 'rsvp', true)
    expect(c.rsvp.enabled).toBe(true)
    expect(publishProblems(c)).toEqual(expect.any(Array))
  })

  it('does not call a part with nothing in it "on the page"', () => {
    const c = page()
    turn(c, 'faq', true)
    expect(isOn(c, 'faq')).toBe(true)
    expect(hasWords(c, 'faq')).toBe(false)
    expect(onPage(c, 'faq')).toBe(false)
    c.faq = [{ q: 'Parking?', a: 'Yes' }]
    expect(onPage(c, 'faq')).toBe(true)
  })

  it('moves parts between the names and the thank-you line, and loses none', () => {
    const c = page()
    const order = movable(c.sections)
    expect(order.some((s) => s.type === 'cover' || s.type === 'footer')).toBe(false)
    const next = inOrder(c.sections, [...order].reverse())
    expect(next[0]!.type).toBe('cover')
    expect(next.at(-1)!.type).toBe('footer')
    expect(next.map((s) => s.type).sort()).toEqual(c.sections.map((s) => s.type).sort())
  })
})

describe('a part the design has no place for', () => {
  it('is known from what the design says it draws', () => {
    expect(draws(['Functions', 'Replies'], 'story')).toBe(false)
    expect(draws(['Functions', 'Our story'], 'story')).toBe(true)
    expect(draws(['Functions'], 'cover')).toBe(true)
    expect(draws(null, 'story')).toBe(true)
  })
})

describe('moving a part', () => {
  it('goes by name, both ways, and leaves the first and last alone', () => {
    const c = page()
    const order = () => movable(c.sections).map((s) => s.type)
    const [a, b, third] = order() as [never, never, never]
    moveTo(c, a, third)
    expect(order().slice(0, 3)).toEqual([b, third, a])
    moveTo(c, a, b)
    expect(order().slice(0, 3)).toEqual([a, b, third])
    expect(c.sections[0]!.type).toBe('cover')
    expect(c.sections.at(-1)!.type).toBe('footer')
  })

  it('a form saves its own part, and keeps what changed elsewhere while it was open', () => {
    const form = page()
    const stored = page()
    // Meanwhile: the gallery moved up, the countdown went off, and a cover photo arrived.
    moveTo(stored, 'album', 'countdown')
    turn(stored, 'countdown', false)
    stored.cover.photo = { id: 'med_new0000001', w: 3, h: 4 }
    const order = stored.sections
    form.people.primary = 'Priya'
    form.title = madeTitle(form)
    putPart(stored, form, 'cover')
    expect(stored.title).toBe(madeTitle(stored))
    expect(stored.people.primary).toBe('Priya')
    expect(stored.sections).toEqual(order)
    expect(isOn(stored, 'countdown')).toBe(false)
    expect(stored.cover.photo?.id).toBe('med_new0000001')
    // A story emptied in its form goes; the rest stays.
    stored.story = { text: 'We met in Kochi' }
    delete form.story
    putPart(stored, form, 'story')
    expect(stored.story).toBeUndefined()
    expect(stored.people.primary).toBe('Priya')
  })

  it('makes the title from the names without the space a keyboard adds', () => {
    const c = page()
    c.people = { primary: 'Meera ', secondary: 'Rahul ' }
    expect(madeTitle(c)).not.toMatch(/ ’| {2}/)
  })
})
