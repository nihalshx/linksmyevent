import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EventContentSchema,
  FUNCTION_SUGGESTIONS,
  OCCASIONS,
  OPEN_OCCASIONS,
  isOpenOccasion,
  REVIEW_OCCASIONS,
  SECTION_TYPES,
  defaultContent,
  friendlyIssues,
  migrateContent,
  publishProblems,
  visibleSections,
  ContentVersionError,
} from '../src'

const samplesDir = join(import.meta.dirname, '..', 'samples')
const samples = readdirSync(samplesDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => [f, JSON.parse(readFileSync(join(samplesDir, f), 'utf8'))] as const)

describe('sample data', () => {
  it('reads a page saved while there was a Pro photo album, and drops the album switches', () => {
    const [, data] = samples[0]!
    const read = EventContentSchema.parse({ ...data, photoAlbum: { on: true, faces: true } })
    expect('photoAlbum' in read).toBe(false)
  })
  it('has the sample files the template checker needs', () => {
    expect(samples.map(([f]) => f).sort()).toEqual([
      'anniversary.json',
      'baby-shower.json',
      'birthday.json',
      'engagement.json',
      'long-names.json',
      'malayalam.json',
      'no-photos.json',
      'wedding-5-functions.json',
    ])
  })

  it.each(samples)('%s is valid and ready to publish', (_name, data) => {
    const result = EventContentSchema.safeParse(data)
    if (!result.success) console.error(friendlyIssues(result.error))
    expect(result.success).toBe(true)
    expect(publishProblems(EventContentSchema.parse(data))).toEqual([])
  })

  it('asks for a function with replies only while replies are on the page', () => {
    const content = EventContentSchema.parse(samples[0]![1])
    content.rsvp.enabled = true
    for (const f of content.functions) f.rsvpEnabled = false
    content.sections = content.sections.map((s) => (s.type === 'rsvp' ? { ...s, enabled: true } : s))
    expect(publishProblems(content)).toHaveLength(1)
    content.sections = content.sections.map((s) => (s.type === 'rsvp' ? { ...s, enabled: false } : s))
    expect(publishProblems(content)).toEqual([])
  })
})

describe('functions only (owner, 3 Dec 2026)', () => {
  it('has no festive occasion', () => {
    expect(OCCASIONS).toEqual(['wedding', 'engagement', 'birthday', 'baby_shower', 'anniversary', 'other'])
    // What a new page can be for; the others are hidden until they have designs (owner, 26 Dec 2026).
    // Birthdays opened with their first design, Balloon Post (29 Dec 2026).
    expect(OPEN_OCCASIONS).toEqual(['wedding', 'engagement', 'anniversary', 'birthday'])
    expect(isOpenOccasion('birthday')).toBe(true)
    expect(isOpenOccasion('baby_shower')).toBe(false)
    expect(REVIEW_OCCASIONS).not.toContain('festive')
  })
  it('reads a stored festive page as something else', () => {
    const wedding = samples.find(([f]) => f === 'wedding-5-functions.json')![1]
    expect(EventContentSchema.parse({ ...wedding, occasion: 'festive' }).occasion).toBe('other')
  })
  it('offers housewarming and naming ceremony under something else', () => {
    expect(FUNCTION_SUGGESTIONS.other).toEqual(expect.arrayContaining(['Housewarming', 'Naming ceremony']))
  })
})

describe('the year a couple married (anniversary pages)', () => {
  const page = (marriedYear: number) => ({
    ...defaultContent('anniversary', { primary: 'Joseph', secondary: 'Mary', mainDate: '2027-05-01' }),
    people: { primary: 'Joseph', secondary: 'Mary', marriedYear },
  })
  const firstIssue = (marriedYear: number) => {
    const result = EventContentSchema.safeParse(page(marriedYear))
    return result.success ? null : friendlyIssues(result.error)[0]
  }

  it('accepts the year a couple married', () => {
    const result = EventContentSchema.safeParse(page(2002))
    expect(result.success).toBe(true)
    expect(result.data?.people.marriedYear).toBe(2002)
  })

  it('rejects a year after the celebration', () => {
    expect(firstIssue(2028)).toMatchObject({
      path: 'people.marriedYear',
      message: 'The year you married can’t be after the celebration.',
    })
  })

  it('rejects a year that is not real', () => {
    for (const year of [1800, 20021])
      expect(firstIssue(year)?.message).toBe('Please check the year you married.')
  })

  it('a new anniversary page keeps the year they married', () => {
    const c = defaultContent('anniversary', {
      primary: 'Joseph',
      secondary: 'Mary',
      mainDate: '2027-05-01',
      marriedYear: 2002,
    })
    expect(c.people.marriedYear).toBe(2002)
  })
})

describe('defaultContent', () => {
  it.each(OCCASIONS)('gives a valid page for %s with every section exactly once', (occasion) => {
    const content = defaultContent(occasion, { primary: 'Priya', secondary: 'Rahul', mainDate: '2027-02-14' })
    expect(EventContentSchema.safeParse(content).success).toBe(true)
    expect(content.sections.map((s) => s.type).sort()).toEqual([...SECTION_TYPES].sort())
    expect(content.sections.at(-1)?.type).toBe('footer')
  })

  it('sets wedding food options and a friendly title', () => {
    const c = defaultContent('wedding', { primary: ' Priya ', secondary: 'Rahul', mainDate: '2027-02-14' })
    expect(c.title).toBe('Priya & Rahul’s wedding')
    expect(c.rsvp.foodOptions).toEqual(['Vegetarian', 'Non-vegetarian', 'Jain'])
    expect(c.timeZone).toBe('Asia/Kolkata')
  })

  it('does not ask about food for a birthday', () => {
    const c = defaultContent('birthday', { primary: 'Aarav', mainDate: '2027-03-20' })
    expect(c.rsvp.askFood).toBe(false)
    expect(c.title).toBe('Aarav’s birthday')
  })

  it('a new page is not ready to publish until it has a function', () => {
    const c = defaultContent('wedding', { primary: 'Priya', secondary: 'Rahul', mainDate: '2027-02-14' })
    expect(publishProblems(c).map((p) => p.path)).toContain('functions')
  })
})

describe('friendly errors', () => {
  const base = () =>
    defaultContent('wedding', { primary: 'Priya', secondary: 'Rahul', mainDate: '2027-02-14' })

  it('explains a missing name in plain words', () => {
    const bad = { ...base(), people: { primary: '   ' } }
    const result = EventContentSchema.safeParse(bad)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(friendlyIssues(result.error)).toContainEqual({
        path: 'people.primary',
        message: 'Please add a name.',
      })
    }
  })

  it('rejects a non-Google maps link with a hint', () => {
    const bad = base()
    bad.functions = [
      {
        id: 'fn_test0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:00:00+05:30',
        venueName: 'Hall',
        mapsUrl: 'https://example.com/map',
        rsvpEnabled: true,
      },
    ]
    const result = EventContentSchema.safeParse(bad)
    expect(result.success).toBe(false)
    if (!result.success) {
      const issue = friendlyIssues(result.error)[0]
      expect(issue?.path).toBe('functions.0.mapsUrl')
      expect(issue?.message).toMatch(/Google Maps link/)
    }
  })

  it('catches an end time before the start time', () => {
    const bad = base()
    bad.functions = [
      {
        id: 'fn_test0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:00:00+05:30',
        endsAt: '2027-02-14T09:00:00+05:30',
        venueName: 'Hall',
        rsvpEnabled: true,
      },
    ]
    const result = EventContentSchema.safeParse(bad)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(friendlyIssues(result.error)[0]?.message).toBe('The end time must be after the start time.')
    }
  })

  it('refuses a page with a missing or repeated section (would break template switching)', () => {
    const missing = base()
    missing.sections = missing.sections.filter((s) => s.type !== 'faq')
    expect(EventContentSchema.safeParse(missing).success).toBe(false)

    const twice = base()
    twice.sections = [...twice.sections, { type: 'cover', enabled: false }]
    expect(EventContentSchema.safeParse(twice).success).toBe(false)
  })

  it('refuses more than 12 functions', () => {
    const many = base()
    many.functions = Array.from({ length: 13 }, (_, i) => ({
      id: `fn_many${String(i).padStart(4, '0')}`,
      name: `Function ${i}`,
      startsAt: '2027-02-14T10:00:00+05:30',
      venueName: 'Hall',
      rsvpEnabled: true,
    }))
    const result = EventContentSchema.safeParse(many)
    expect(result.success).toBe(false)
    if (!result.success) expect(friendlyIssues(result.error)[0]?.message).toBe('Up to 12 functions per page.')
  })

  it('only allows https links (no javascript: urls on event pages)', () => {
    const bad = base()
    bad.links = [{ id: 'l1', label: 'Click', url: 'javascript:alert(1)', kind: 'other' }]
    expect(EventContentSchema.safeParse(bad).success).toBe(false)
  })
})

describe('migrateContent', () => {
  it('passes current content through', () => {
    const [, wedding] = samples.find(([f]) => f === 'wedding-5-functions.json')!
    expect(migrateContent(wedding).title).toBe('Priya & Rahul’s wedding')
  })
  it('refuses content from a newer version', () => {
    expect(() => migrateContent({ version: 99 })).toThrow(ContentVersionError)
  })
})

describe('a switched-on part with nothing in it', () => {
  it('does not stop the page going live: guests never see it', () => {
    const c = EventContentSchema.parse(samples[0]![1])
    c.sections = c.sections.map((x) => ({ ...x, enabled: true }))
    delete c.livestream
    delete c.faq
    expect(publishProblems(c)).toEqual([])
    expect(visibleSections(c).map((x) => x.type)).not.toEqual(expect.arrayContaining(['faq']))
  })
})

describe('visibleSections', () => {
  it('hides empty sections even when switched on', () => {
    const [, data] = samples.find(([f]) => f === 'no-photos.json')!
    const content = EventContentSchema.parse(data)
    const types = visibleSections(content).map((s) => s.type)
    expect(types).not.toContain('album')
    expect(types).toContain('functions')
  })
})
