import { describe, expect, it } from 'vitest'
import { BUILD_STATUSES, BuildChangeSchema, BuildRequestSchema, friendlyIssues } from '../src'

/** Built for you (spec 2026-12-03 section 8): what a couple sends our team. */

const sent = {
  occasion: 'wedding',
  primary: ' Anu ',
  secondary: 'Rahul',
  date: '2027-02-14',
  functions: 'Haldi, 12 Feb, 10 am, at home. Wedding, 14 Feb, 10:30 am, Bolgatty Palace, Kochi.',
}

describe('a Built for you request', () => {
  it('takes names, the occasion, the date and the functions; the design is ours to choose unless they pick', () => {
    const r = BuildRequestSchema.parse(sent)
    expect(r.primary).toBe('Anu')
    expect(r.design).toBe('choose')
    expect(r.about).toBeUndefined()
    expect(
      BuildRequestSchema.parse({ ...sent, design: 'celeste', about: ' We met in Kochi. ' }),
    ).toMatchObject({
      design: 'celeste',
      about: 'We met in Kochi.',
    })
  })

  it('asks in plain words for what is missing', () => {
    const says = (over: Record<string, unknown>) => {
      const p = BuildRequestSchema.safeParse({ ...sent, ...over })
      return p.success ? [] : friendlyIssues(p.error).map((i) => i.message)
    }
    expect(says({ primary: ' ' })).toEqual(['Please add a name.'])
    expect(says({ functions: '' })).toEqual(['Please tell us your functions, with dates, times and places.'])
    expect(says({ date: 'soon' })).toEqual(['Please pick the date.'])
    expect(says({ occasion: 'festive' })).toEqual(['Please choose what you are celebrating.'])
  })

  it('keeps what they write short enough to read', () => {
    expect(BuildRequestSchema.safeParse({ ...sent, functions: 'x'.repeat(2001) }).success).toBe(false)
    expect(BuildRequestSchema.safeParse({ ...sent, about: 'x'.repeat(1001) }).success).toBe(false)
    expect(BuildRequestSchema.safeParse({ ...sent, design: '../etc' }).success).toBe(false)
  })

  it('moves through four steps', () => {
    expect(BUILD_STATUSES).toEqual(['new', 'building', 'with_couple', 'done'])
  })

  it('a change request is a short note', () => {
    expect(BuildChangeSchema.parse({ text: ' Please move the sangeet to 7 pm. ' }).text).toBe(
      'Please move the sangeet to 7 pm.',
    )
    expect(BuildChangeSchema.safeParse({ text: ' ' }).success).toBe(false)
    expect(BuildChangeSchema.safeParse({ text: 'x'.repeat(1001) }).success).toBe(false)
  })
})
