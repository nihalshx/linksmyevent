import { describe, expect, it } from 'vitest'
import {
  MEMORY_LIMITS,
  FREE_OPEN_DAYS,
  FREE_REPLY_LIMIT,
  PLAN_LIMITS,
  freeDaysLeft,
  freeUntil,
  isPlanId,
  planLimits,
  replyRoom,
} from '../src'

describe('Free is open to guests for 14 days (owner, 14 Dec 2026; it was 30)', () => {
  it('counts 14 days from the day the page first went live', () => {
    expect(FREE_OPEN_DAYS).toBe(14)
    expect(FREE_REPLY_LIMIT).toBe(50)
    expect(freeUntil('2026-12-05T10:00:00.000Z')).toBe('2026-12-19T10:00:00.000Z')
    expect(freeUntil(new Date('2026-12-05T10:00:00.000Z'))).toBe('2026-12-19T10:00:00.000Z')
  })

  it('says how many days are left, never less than none', () => {
    const until = '2026-12-19T10:00:00.000Z'
    expect(freeDaysLeft(until, new Date('2026-12-05T10:00:00.000Z'))).toBe(14)
    expect(freeDaysLeft(until, new Date('2026-12-14T10:00:00.000Z'))).toBe(5)
    // Part of a day still counts as a day: "1 more day" until the last minute.
    expect(freeDaysLeft(until, new Date('2026-12-18T18:00:00.000Z'))).toBe(1)
    expect(freeDaysLeft(until, new Date('2026-12-19T10:00:00.000Z'))).toBe(0)
    expect(freeDaysLeft(until, new Date('2027-01-05T00:00:00.000Z'))).toBe(0)
  })
})

describe('plan limits live in one table (build roadmap Part 9, step 1)', () => {
  it('holds the limits the website promises', () => {
    expect(PLAN_LIMITS.free).toEqual({
      livePages: 1,
      functions: 2,
      replies: 50,
      openDays: 14,
      helpers: 0,
      premiumDesigns: false,
      ownDomain: false,
      passwordPage: false,
      album: false,
      badge: true,
    })
    expect(PLAN_LIMITS.plus).toEqual({
      livePages: 3,
      functions: null,
      replies: null,
      openDays: null,
      helpers: 1,
      premiumDesigns: true,
      ownDomain: true,
      passwordPage: true,
      album: false,
      badge: false,
    })
    expect(PLAN_LIMITS.pro).toEqual({ ...PLAN_LIMITS.plus, livePages: 10, helpers: 5, album: true })
  })

  it('treats a plan it does not know as Free', () => {
    for (const p of [undefined, null, '', 'business', 'PRO']) expect(planLimits(p)).toEqual(PLAN_LIMITS.free)
    expect(isPlanId('plus')).toBe(true)
    expect(isPlanId('business')).toBe(false)
    expect(isPlanId('toString')).toBe(false)
  })

  it('lifts every limit while limits are off, and keeps the badge of the plan', () => {
    expect(planLimits('free', true)).toEqual({
      livePages: null,
      functions: null,
      replies: null,
      openDays: null,
      helpers: null,
      premiumDesigns: true,
      ownDomain: true,
      passwordPage: true,
      album: true,
      badge: true,
    })
    expect(planLimits('pro', true).badge).toBe(false)
  })
})

describe('memory mode: Free after a plan (payments plan)', () => {
  it('is Free’s limits without the 14 days', () => {
    expect(MEMORY_LIMITS).toEqual({ ...PLAN_LIMITS.free, openDays: null })
    expect(planLimits('free', false, true)).toEqual(MEMORY_LIMITS)
    expect(planLimits('business', false, true)).toEqual(MEMORY_LIMITS)
  })
  it('changes nothing for a paid plan, or an account that never paid', () => {
    expect(planLimits('plus', false, true)).toEqual(PLAN_LIMITS.plus)
    expect(planLimits('pro', false, true)).toEqual(PLAN_LIMITS.pro)
    expect(planLimits('free', false, false)).toEqual(PLAN_LIMITS.free)
  })
  it('the beta switch still lifts every limit', () => {
    expect(planLimits('free', true, true)).toEqual(planLimits('free', true))
  })
})

describe('replyRoom: how close a page is to the replies its plan takes', () => {
  it('is open with no limit, however many replies', () => {
    expect(replyRoom(null, 900)).toEqual({ state: 'open', left: null })
  })
  it('is open while more than ten replies are left', () => {
    expect(replyRoom(50, 39)).toEqual({ state: 'open', left: 11 })
  })
  it('is nearly full for the last ten', () => {
    expect(replyRoom(50, 40)).toEqual({ state: 'nearly_full', left: 10 })
    expect(replyRoom(50, 49)).toEqual({ state: 'nearly_full', left: 1 })
  })
  it('is full at the limit and past it', () => {
    expect(replyRoom(50, 50)).toEqual({ state: 'full', left: 0 })
    expect(replyRoom(50, 53)).toEqual({ state: 'full', left: 0 })
  })
})
