import { describe, expect, it } from 'vitest'
import {
  EventContentSchema,
  MakeDraftSchema,
  ReadyDraftSchema,
  draftToContent,
  publishProblems,
  toIso,
  type MakeDraft,
} from '../src'

const draft: MakeDraft = {
  occasion: 'wedding',
  primary: 'Meera',
  secondary: 'Arjun',
  date: '2027-03-10',
  time: '10:30',
  place: 'Temple Hall',
  mapsUrl: 'https://maps.app.goo.gl/abc123',
  functions: ['Haldi', 'Wedding'],
  look: { templateId: 'celeste', palette: 'rose' },
}

describe('toIso', () => {
  it("keeps the wall-clock time in the event's zone", () => {
    expect(toIso('2027-02-14', '10:30', 'Asia/Kolkata')).toBe('2027-02-14T10:30:00+05:30')
  })
})

describe('draftToContent', () => {
  it('gives a page that passes the schema and can go live', () => {
    const content = draftToContent(draft)
    expect(() => EventContentSchema.parse(content)).not.toThrow()
    expect(publishProblems(content)).toEqual([])
  })

  it('keeps names, date, functions and design', () => {
    const content = draftToContent(draft)
    expect(content.people).toEqual({ primary: 'Meera', secondary: 'Arjun' })
    expect(content.mainDate).toBe('2027-03-10')
    expect(content.functions.map((f) => f.name)).toEqual(['Haldi', 'Wedding'])
    for (const f of content.functions) {
      expect(f.startsAt).toBe('2027-03-10T10:30:00+05:30')
      expect(f.venueName).toBe('Temple Hall')
      expect(f.mapsUrl).toBe('https://maps.app.goo.gl/abc123')
      expect(f.id).toMatch(/^fn_/)
    }
    expect(content.look.templateId).toBe('celeste')
    expect(content.look.palette).toBe('rose')
  })

  it('fills a preview that has no time or place yet', () => {
    const { time: _t, place: _p, ...rest } = draft
    const content = draftToContent({ ...rest, functions: ['Wedding'] })
    expect(content.functions[0]!.startsAt).toBe('2027-03-10T10:00:00+05:30')
    expect(content.functions[0]!.venueName).toBe('Venue to follow')
  })

  it('keeps the year an anniversary couple married', () => {
    const content = draftToContent({
      ...draft,
      occasion: 'anniversary',
      functions: ['Anniversary'],
      marriedYear: 2002,
    })
    expect(content.people.marriedYear).toBe(2002)
    expect(() => EventContentSchema.parse(content)).not.toThrow()
  })

  it('puts the line under the names and the chosen library song on the page', () => {
    const song = { id: 'med_abcdefgh12', title: 'Morning raga' }
    const content = draftToContent({
      ...draft,
      tagline: 'Together with our families',
      song,
      slug: 'meera-arjun',
    })
    expect(content.cover.tagline).toBe('Together with our families')
    expect(content.music).toEqual({ on: true, song: { kind: 'library', ...song } })
    expect(EventContentSchema.safeParse(content).success).toBe(true)
    expect(draftToContent(draft).music).toBeUndefined()
  })

  it('refuses a song that is not from the library', () => {
    const own = { ...draft, song: { id: 'sng_abcdefgh12', title: 'Ours' } }
    expect(MakeDraftSchema.safeParse(own).success).toBe(false)
  })

  it('leaves a married year out of a page that is not an anniversary', () => {
    expect(draftToContent({ ...draft, marriedYear: 2002 }).people.marriedYear).toBeUndefined()
  })
})

describe('MakeDraftSchema', () => {
  it('takes a birthday with one name, since birthdays have a design (29 Dec 2026)', () => {
    const { secondary: _, ...one } = draft
    const birthday = { ...one, occasion: 'birthday', primary: 'Aarav', functions: ['Birthday party'] }
    expect(MakeDraftSchema.safeParse(birthday).success).toBe(true)
    expect(MakeDraftSchema.safeParse({ ...birthday, occasion: 'baby_shower' }).success).toBe(false)
    const content = draftToContent(MakeDraftSchema.parse(birthday))
    expect(content.occasion).toBe('birthday')
    expect(content.people.secondary).toBeUndefined()
  })

  it.each([
    ['an empty name', { primary: ' ' }],
    ['a date that does not exist', { date: '2027-13-40' }],
    ['too many functions', { functions: Array.from({ length: 13 }, (_, i) => `Fn ${i}`) }],
    ['a link that is not Google Maps', { mapsUrl: 'https://example.com/x' }],
    ['a script link', { mapsUrl: 'javascript:alert(1)' }],
    ['a design id with a path in it', { look: { templateId: '../x', palette: 'rose' } }],
    ['a time that does not exist', { time: '25:00' }],
  ])('refuses %s', (_label, change) => {
    expect(MakeDraftSchema.safeParse({ ...draft, ...change }).success).toBe(false)
  })

  it('accepts the full draft', () => {
    expect(MakeDraftSchema.safeParse(draft).success).toBe(true)
  })

  const anniversary: MakeDraft = { ...draft, occasion: 'anniversary', functions: ['Anniversary'] }
  const messages = (input: unknown) => MakeDraftSchema.safeParse(input).error?.issues.map((i) => i.message)

  it('accepts the year an anniversary couple married', () => {
    expect(MakeDraftSchema.safeParse({ ...anniversary, marriedYear: 2002 }).success).toBe(true)
    expect(MakeDraftSchema.safeParse({ ...anniversary, marriedYear: 2027 }).success).toBe(true)
  })

  it.each([1800, 2002.5, 3000])('asks to check a married year of %s', (marriedYear) => {
    expect(messages({ ...anniversary, marriedYear })?.[0]).toBe('Please check the year you married.')
  })

  it('explains a married year after the celebration', () => {
    expect(messages({ ...anniversary, marriedYear: 2030 })).toEqual([
      'The year you married can’t be after the celebration.',
    ])
  })
})

describe('ReadyDraftSchema', () => {
  it('needs a function, a time and a place', () => {
    const { time: _t, place: _p, ...rest } = draft
    const result = ReadyDraftSchema.safeParse({ ...rest, functions: [] })
    expect(result.success).toBe(false)
    const messages = result.error!.issues.map((i) => i.message)
    expect(messages).toEqual(
      expect.arrayContaining([
        'Pick at least one function.',
        'Please pick the time.',
        'Please add the place.',
      ]),
    )
  })

  it('accepts a finished draft', () => {
    expect(ReadyDraftSchema.safeParse(draft).success).toBe(true)
  })

  it('refuses a married year after the celebration', () => {
    const result = ReadyDraftSchema.safeParse({ ...draft, occasion: 'anniversary', marriedYear: 2030 })
    expect(result.error?.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
      ['marriedYear', 'The year you married can’t be after the celebration.'],
    ])
  })
})
