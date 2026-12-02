import { describe, expect, it } from 'vitest'
import { handsApexOn, resolveEvent } from '../src/resolve'

const u = (s: string) => new URL(s)

describe('resolveEvent', () => {
  it('reads the slug from a subdomain', () => {
    expect(resolveEvent(u('https://priya-rahul.linksmyevent.com/'), 'linksmyevent.com')).toEqual({
      kind: 'slug',
      slug: 'priya-rahul',
    })
  })
  it('reads the slug from the path on the main domain', () => {
    expect(resolveEvent(u('https://linksmyevent.com/priya-rahul'), 'linksmyevent.com')).toEqual({
      kind: 'slug',
      slug: 'priya-rahul',
    })
  })
  it('works with localhost in dev', () => {
    expect(resolveEvent(u('http://priya-rahul.localhost:8788/'), 'localhost')).toEqual({
      kind: 'slug',
      slug: 'priya-rahul',
    })
    expect(resolveEvent(u('http://localhost:8788/priya-rahul'), 'localhost')).toEqual({
      kind: 'slug',
      slug: 'priya-rahul',
    })
  })
  it('never treats reserved names as events', () => {
    expect(resolveEvent(u('https://app.linksmyevent.com/'), 'linksmyevent.com')).toEqual({ kind: 'none' })
    expect(resolveEvent(u('https://linksmyevent.com/pricing'), 'linksmyevent.com')).toEqual({ kind: 'none' })
  })
  it('only serves the page at the event address itself', () => {
    expect(resolveEvent(u('https://priya-rahul.linksmyevent.com/favicon.ico'), 'linksmyevent.com')).toEqual({
      kind: 'none',
    })
    expect(resolveEvent(u('https://linksmyevent.com/priya-rahul/extra'), 'linksmyevent.com')).toEqual({
      kind: 'none',
    })
    expect(resolveEvent(u('https://linksmyevent.com/priya-rahul/'), 'linksmyevent.com')).toEqual({
      kind: 'slug',
      slug: 'priya-rahul',
    })
  })
  it('treats any other host as a custom domain', () => {
    expect(resolveEvent(u('https://priyawedsrahul.com/'), 'linksmyevent.com')).toEqual({
      kind: 'host',
      host: 'priyawedsrahul.com',
    })
  })
})

describe('handsApexOn (plan 2026-12-02-sharing-and-team, Task 5)', () => {
  const on = (s: string, opts: { zoneRoute: boolean; viaSite: boolean }) =>
    handsApexOn(u(s), 'linksmyevent.com', opts)
  it('on the zone route, hands the website’s own address to the website', () => {
    expect(on('https://linksmyevent.com/', { zoneRoute: true, viaSite: false })).toBe(true)
    expect(on('https://linksmyevent.com/pricing', { zoneRoute: true, viaSite: false })).toBe(true)
  })
  it('keeps requests the website sent, requests without the zone route, and own domains', () => {
    expect(on('https://linksmyevent.com/priya-rahul', { zoneRoute: true, viaSite: true })).toBe(false)
    expect(on('https://linksmyevent.com/', { zoneRoute: false, viaSite: false })).toBe(false)
    expect(on('https://www.anuandrahul.in/', { zoneRoute: true, viaSite: false })).toBe(false)
  })
})
