import { describe, expect, it } from 'vitest'
import { clockParts } from '../runtime/clock'
import { deviceId, guestTokenFrom } from '../runtime/guest'
import { rsvpAnswers } from '../runtime/rsvp-answers'
import { replyBlocked } from '../runtime/reply-mode'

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

describe('personal links (?g=)', () => {
  it('reads the token from the address', () => {
    expect(guestTokenFrom('?g=k3f9x2ab7qmd&x=1')).toBe('k3f9x2ab7qmd')
    expect(guestTokenFrom('?x=1&g=0a1b2c3d4e5f')).toBe('0a1b2c3d4e5f')
    expect(guestTokenFrom('?g=<script>')).toBeNull()
    expect(guestTokenFrom('?g=short')).toBeNull()
    expect(guestTokenFrom('')).toBeNull()
  })

  it('keeps one random id per phone, and still works when storage is blocked', () => {
    const kept = new Map<string, string>()
    const storage = () => ({
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
    })
    expect(deviceId(storage, () => 'first-device-id')).toBe('first-device-id')
    expect(deviceId(storage, () => 'second-device-id')).toBe('first-device-id')
    const blocked = () => {
      throw new Error('SecurityError')
    }
    expect(deviceId(blocked, () => 'fresh-device-id')).toBe('fresh-device-id')
    const throwing = () => ({
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {},
    })
    expect(deviceId(throwing, () => 'another-fresh-id')).toBe('another-fresh-id')
  })
})
