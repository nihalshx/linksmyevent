import { describe, expect, it } from 'vitest'
import { resolveEvent } from '../src/resolve'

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
  // No own domains (owner, 20 Dec 2026): an address that is not ours is nobody's page.
  it('answers no page on any other address', () => {
    expect(resolveEvent(u('https://priyawedsrahul.com/'), 'linksmyevent.com')).toEqual({ kind: 'none' })
  })
})
