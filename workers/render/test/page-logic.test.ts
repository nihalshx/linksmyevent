import { describe, expect, it } from 'vitest'
import { clockParts } from '../runtime/clock'
import { rsvpAnswers } from '../runtime/rsvp-answers'
import { replyBlocked } from '../runtime/reply-mode'
import { easyKey, nextEasy } from '../runtime/easy'
import { downloadName, photoIndexForSrc } from '../runtime/photos'
import { scratchedShare } from '../runtime/scratch'
import { lookAnimAttrs } from '../runtime/look'
import { songLabel } from '../runtime/song'
import { thanksLine, thanksWait } from '../runtime/thanks-words'

describe('rsvpAnswers (Coming / Can’t come for each function)', () => {
  it('sends the functions a guest is coming to', () => {
    expect(
      rsvpAnswers([
        { fn: 'fn_a', value: 'coming', checked: true },
        { fn: 'fn_a', value: 'no', checked: false },
        { fn: 'fn_b', value: 'coming', checked: false },
        { fn: 'fn_b', value: 'no', checked: true },
      ]),
    ).toEqual({ attending: 'yes', functions: ['fn_a'], missing: [] })
  })

  it('says no when the guest can’t come to anything', () => {
    expect(
      rsvpAnswers([
        { fn: 'fn_a', value: 'no', checked: true },
        { fn: 'fn_b', value: 'no', checked: true },
      ]),
    ).toEqual({ attending: 'no', functions: [], missing: [] })
  })

  it('lists functions without an answer', () => {
    expect(
      rsvpAnswers([
        { fn: 'fn_a', value: 'coming', checked: true },
        { fn: 'fn_b', value: 'coming', checked: false },
        { fn: 'fn_b', value: 'no', checked: false },
      ]).missing,
    ).toEqual(['fn_b'])
  })
})

describe('clockParts (live countdown)', () => {
  it('splits the time left into days, hours, minutes and seconds', () => {
    expect(clockParts(Date.parse('2027-02-14T05:30:00Z'), Date.parse('2027-02-12T04:29:59Z'))).toEqual({
      days: 2,
      hours: 1,
      mins: 0,
      secs: 1,
      done: false,
    })
  })

  it('never goes below zero once the moment has passed', () => {
    expect(clockParts(Date.parse('2027-02-14T05:30:00Z'), Date.parse('2027-02-15T00:00:00Z'))).toEqual({
      days: 0,
      hours: 0,
      mins: 0,
      secs: 0,
      done: true,
    })
  })
})

describe('replyBlocked (pages where replies are never sent)', () => {
  it('stops replies on the website’s sample pages and in the editor preview', () => {
    expect(replyBlocked({ demo: true })).toBe('This is a sample page. Replies work on your own page.')
    expect(replyBlocked({ preview: true })).toBe('This is a preview. Replies work on your live page.')
    expect(replyBlocked({})).toBeNull()
  })
})

describe('photo viewer helpers (plan 2026-12-02-page-features, Task 3)', () => {
  const photos = [{ id: 'med_a' }, { id: 'med_b' }]
  it('photoIndexForSrc finds the photo in a page or preview address', () => {
    expect(photoIndexForSrc(photos, '/_m/evt_1/med_b/800.webp')).toBe(1)
    expect(
      photoIndexForSrc(photos, 'https://api.example/v1/public/media/evt_1/med_b/400.webp?exp=1&sig=x'),
    ).toBe(1)
    expect(photoIndexForSrc(photos, '/_m/evt_1/med_zzz/400.webp')).toBe(-1)
  })

  it('photoIndexForSrc does not take one id for a longer one', () => {
    expect(photoIndexForSrc([{ id: 'med_a' }, { id: 'med_ab' }], '/_m/evt_1/med_ab/400.webp')).toBe(1)
  })

  it('downloadName names the file after the couple', () => {
    expect(downloadName('Anu & Rahul · 14 Feb 2027', 2)).toBe('anu-rahul-3.jpg')
    expect(downloadName('', 0)).toBe('photo-1.jpg')
  })
})

describe('Bigger text helpers', () => {
  it('keeps the choice per page and flips it', () => {
    expect(easyKey('evt_1')).toBe('lme.easy:evt_1')
    expect(nextEasy(false)).toBe(true)
    expect(nextEasy(true)).toBe(false)
  })
})

describe('scratch card (save-the-date)', () => {
  const pixels = (alphas: number[]) => {
    const data = new Uint8ClampedArray(alphas.length * 4)
    alphas.forEach((a, i) => (data[i * 4 + 3] = a))
    return data
  }
  it('measures how much of the cover is scratched away', () => {
    expect(scratchedShare(pixels([0, 0, 0, 0]))).toBe(1)
    expect(scratchedShare(pixels([255, 255, 255, 255]))).toBe(0)
    expect(scratchedShare(pixels([0, 0, 255, 255]))).toBe(0.5)
    expect(scratchedShare(new Uint8ClampedArray(0))).toBe(0)
  })
})

describe('lookAnimAttrs (the design’s look animations, Part 8)', () => {
  it('turns the look’s list into data-anim attributes per part', () => {
    expect(
      lookAnimAttrs('[{"part":"names","preset":"rise-by-word","delay":0.4,"strength":"gentle"}]'),
    ).toEqual([{ part: 'names', anim: 'rise-by-word', delay: '0.4', strength: 'gentle' }])
  })
  it('ignores anything it doesn’t know', () => {
    expect(lookAnimAttrs('nonsense')).toEqual([])
    expect(lookAnimAttrs('{"part":"names"}')).toEqual([])
    expect(lookAnimAttrs('[{"part":"names","preset":"evil","delay":0,"strength":"normal"}]')).toEqual([])
    expect(lookAnimAttrs('[{"part":"x\\"]","preset":"float","delay":0,"strength":"normal"}]')).toEqual([])
    expect(lookAnimAttrs('[{"part":"names","preset":"float","delay":"1;x","strength":"loud"}]')).toEqual([])
  })
})

describe('songLabel (the song button)', () => {
  it('says what a tap will do', () => {
    expect(songLabel(false)).toBe('Play our song')
    expect(songLabel(true)).toBe('Pause our song')
  })
})

describe('replyBlocked for wishes', () => {
  it('names wishes on sample pages and previews', () => {
    expect(replyBlocked({ demo: true }, 'Wishes')).toBe(
      'This is a sample page. Wishes work on your own page.',
    )
    expect(replyBlocked({ preview: true }, 'Wishes')).toBe(
      'This is a preview. Wishes work on your live page.',
    )
    expect(replyBlocked({})).toBeNull()
  })
})

describe('the thank-you after a reply or a wish', () => {
  it('says what happened, and never that a sample reply was saved', () => {
    expect(thanksLine('yes')).toBe('Your reply is saved. We can’t wait to celebrate with you.')
    expect(thanksLine('no')).toBe('Your reply is saved. We will miss you.')
    expect(thanksLine('wish')).toBe('Your wish is on its way to us.')
    for (const what of ['yes', 'no', 'wish'] as const)
      expect(thanksLine(what, true)).not.toMatch(/saved|on its way/)
  })

  it('waits for the scene a design plays itself, five seconds at most', () => {
    expect(thanksWait(undefined)).toBe(700)
    expect(thanksWait('3200')).toBe(3200)
    expect(thanksWait('90000')).toBe(5000)
    expect(thanksWait('soon')).toBe(700)
  })
})
