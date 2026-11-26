import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  checkPageSafety,
  describeMatches,
  EventContentSchema,
  normalizeForSafety,
  type EventContent,
} from '../src'

const samplesDir = join(import.meta.dirname, '..', 'samples')
const samples = readdirSync(samplesDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => [f, EventContentSchema.parse(JSON.parse(readFileSync(join(samplesDir, f), 'utf8')))] as const)
const wedding = samples.find(([f]) => f === 'wedding-5-functions.json')![1]

const withStory = (text: string): EventContent => ({
  ...wedding,
  story: { text },
})

describe('scam word check on publish', () => {
  it('leaves real pages alone (every sample, including Malayalam and long names)', () => {
    for (const [file, content] of samples)
      expect([file, checkPageSafety(content)]).toEqual([file, { flagged: false, matches: [] }])
  })

  it('flags a page with one strong word and says where it is', () => {
    const page = withStory('Complete your KYC to receive the wedding gift.')
    const result = checkPageSafety(page)
    expect(result.flagged).toBe(true)
    expect(result.matches).toEqual([{ term: 'kyc', field: 'Story', strong: true }])
    expect(describeMatches(result.matches)).toBe('Words found: KYC (Story)')
  })

  it('looks in functions, links and questions too', () => {
    const page: EventContent = {
      ...wedding,
      functions: wedding.functions.map((f, i) =>
        i === 0 ? { ...f, notes: 'Share the OTP with our coordinator.' } : f,
      ),
      links: [{ id: 'l1', label: 'Get a loan', url: 'https://bit.ly/abc', kind: 'other' }],
      faq: [{ q: 'Lucky draw?', a: 'Yes!' }],
    }
    const { flagged, matches } = checkPageSafety(page)
    expect(flagged).toBe(true)
    expect(matches.map((m) => `${m.term}@${m.field}`).sort()).toEqual(
      [
        'bit.ly@Links',
        'loan@Links',
        'lucky draw@Questions',
        `otp@${wedding.functions[0]!.name} · notes`,
      ].sort(),
    )
  })

  it('needs two different everyday money words before flagging', () => {
    expect(checkPageSafety(withStory('We met at the bank where we both worked.')).flagged).toBe(false)
    expect(
      checkPageSafety(withStory('Our venue is on Bank Road; payment counters at the gate.')).flagged,
    ).toBe(true)
    expect(checkPageSafety(withStory('Bank, bank and more bank.')).flagged).toBe(false)
  })

  it('matches whole words only', () => {
    for (const text of [
      'Optical shop',
      'Bankside walk',
      'A kayaking trip',
      'Topper of the class',
      'We had a ballooning trip',
    ]) {
      expect(checkPageSafety(withStory(text)).flagged).toBe(false)
    }
  })

  it('sees through capitals, spacing, dots and invisible characters', () => {
    for (const text of [
      'Send your O.T.P now',
      'Update K Y C',
      'otp',
      'OTP:',
      'Share​ OTP',
      'Pan-Card copy',
      'PANCARD',
      'UPI ID: x@okaxis',
    ]) {
      expect([text, checkPageSafety(withStory(text)).flagged]).toEqual([text, true])
    }
    expect(normalizeForSafety('O.T.P and K-Y-C')).toBe('otp and kyc')
  })

  it('knows a few Hindi and Malayalam scam words', () => {
    expect(checkPageSafety(withStory('तुरंत लोन पाएं')).flagged).toBe(true)
    expect(checkPageSafety(withStory('ലോട്ടറി അടിച്ചു')).flagged).toBe(true)
    // the word inside a longer word is not a match
    expect(checkPageSafety(withStory('लोनी')).flagged).toBe(false)
  })
})
