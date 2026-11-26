import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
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
  it('treats any other host as a custom domain', () => {
    expect(resolveEvent(u('https://priyawedsrahul.com/'), 'linksmyevent.com')).toEqual({
      kind: 'host',
      host: 'priyawedsrahul.com',
    })
  })
})

describe('render worker', () => {
  const env = { ENVIRONMENT: 'dev', ROOT_DOMAIN: 'localhost' } as never
  it('answers the health route', async () => {
    const res = await createApp().request('http://localhost/__health', {}, env)
    expect(await res.json()).toEqual({ ok: true, service: 'render', env: 'dev' })
  })
  it('marks event pages noindex', async () => {
    const res = await createApp().request('http://priya-rahul.localhost/', {}, env)
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(await res.text()).toBe('event:priya-rahul')
  })
})
