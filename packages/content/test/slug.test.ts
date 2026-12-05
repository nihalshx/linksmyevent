import { describe, expect, it } from 'vitest'
import { checkSlug, isReservedSlug, slugify, suggestSlugs } from '../src'

describe('checkSlug', () => {
  it('accepts normal link names', () => {
    expect(checkSlug('priya-rahul')).toEqual({ ok: true, slug: 'priya-rahul' })
    expect(checkSlug('  Aarav5 ')).toEqual({ ok: true, slug: 'aarav5' })
  })
  it.each([
    ['ab', 'too_short'],
    ['a'.repeat(41), 'too_long'],
    ['priya_rahul', 'bad_characters'],
    ['priya rahul', 'bad_characters'],
    ['-priya', 'bad_hyphens'],
    ['priya-', 'bad_hyphens'],
    ['xn--priya', 'bad_hyphens'],
    ['pricing', 'reserved'],
    ['admin', 'reserved'],
    ['privacy', 'reserved'],
    ['wedding-website', 'reserved'],
  ])('%s -> %s', (input, reason) => {
    const r = checkSlug(input)
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.reason).toBe(reason)
      expect(r.message.length).toBeGreaterThan(5)
    }
  })
  // Paths the website will use (build roadmap, 30 Nov 2026); linksmyevent.com/<slug> shares the host.
  it.each([
    'make',
    'try',
    'reviews',
    'our-story',
    'story',
    'invitation-guide',
    'guide',
    'ideas',
    'celebrations',
    'designs',
    'compare',
    'offer',
    'offers',
    'menu',
  ])('reserves the website path %s', (s) => {
    expect(checkSlug(s)).toMatchObject({ ok: false, reason: 'reserved' })
  })
  it('blocks abusive words hidden inside a name', () => {
    expect(isReservedSlug('priya-f-u-c-k')).toBe(true)
    expect(isReservedSlug('priya-f-uck')).toBe(true)
    expect(isReservedSlug('fuckyou')).toBe(true)
    expect(isReservedSlug('ishita-shit')).toBe(true)
  })
  // Common names that contain a blocked word by chance, and two names that only make one when joined.
  it.each([
    'ishita-pranav',
    'harshita-weds-rohan',
    'kshitij-anjali',
    'shital-amit',
    'nazia-imran',
    'kiran-dimple',
  ])('lets a couple use their own names: %s', (s) => {
    expect(checkSlug(s)).toEqual({ ok: true, slug: s })
  })
})

describe('slugify and suggestions', () => {
  it('turns names into link names', () => {
    expect(slugify('Priyá & Rahul')).toBe('priya-and-rahul')
    expect(slugify('പ്രിയ')).toBe('')
  })
  it('suggests valid names, best first', () => {
    expect(suggestSlugs({ primary: 'Priya Menon', secondary: 'Rahul Nair' }, 2027)).toEqual([
      'priya-rahul',
      'priya-weds-rahul',
      'priyarahul',
      'priya-and-rahul',
      'rahul-priya',
      'priya-rahul-2027',
    ])
    expect(suggestSlugs({ primary: 'Aarav' })).toEqual(['aarav', 'aarav-celebrates', 'aarav-party'])
  })
})
