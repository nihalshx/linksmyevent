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
})

describe('MakeDraftSchema', () => {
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
})
