import { describe, expect, it } from 'vitest'
import { jobsDue, TICK_CRON } from '../src/schedule'

/**
 * One schedule runs every job (a free Cloudflare account has 5 schedules in all, and staging and production
 * share one account): each 10-minute tick decides what is due from the time it was meant to run.
 */
describe('what is due at a tick', () => {
  const at = (iso: string) => jobsDue(new Date(iso).getTime())

  it('ticks every 10 minutes', () => {
    expect(TICK_CRON).toBe('*/10 * * * *')
  })
  it('checks own domains at every tick', () => {
    expect(at('2026-12-03T09:40:00Z')).toEqual(['domains'])
  })
  it('sends the reply summary at 8 pm in India, once', () => {
    expect(at('2026-12-03T14:30:00Z')).toEqual(['domains', 'summary'])
    expect(at('2026-12-03T14:20:00Z')).toEqual(['domains'])
    expect(at('2026-12-03T14:40:00Z')).toEqual(['domains'])
  })
  it('looks after plans and payments at 8:30 pm in India, once', () => {
    expect(at('2026-12-03T15:00:00Z')).toEqual(['domains', 'billing'])
    expect(at('2026-12-03T15:10:00Z')).toEqual(['domains'])
    expect(at('2026-12-03T03:00:00Z')).toEqual(['domains'])
  })
  it('backs up at 1:50 am in India, once', () => {
    expect(at('2026-12-03T20:20:00Z')).toEqual(['domains', 'backup'])
    expect(at('2026-12-03T20:10:00Z')).toEqual(['domains'])
    expect(at('2026-12-03T08:20:00Z')).toEqual(['domains'])
  })
  it('still knows the slot when a tick runs a few seconds late', () => {
    expect(at('2026-12-03T20:20:07Z')).toEqual(['domains', 'backup'])
  })
})
