import { describe, expect, it } from 'vitest'
import { pageCacheKey } from '../src/cache-key'

const page = {
  eventId: 'evt_priyarahul01',
  publishedAt: '2026-12-01T10:00:00.000Z',
  templateId: 'celeste',
  templateVersion: '1.2.0',
}
const url = 'https://priya-rahul.linksmyevent.com/'

describe('the edge cache key for a guest page', () => {
  it('stays the same for the same page, deploy and design', () => {
    expect(pageCacheKey('dep1', page, url)).toBe(pageCacheKey('dep1', { ...page }, url))
  })
  it('changes with a new publish or a new deploy', () => {
    const key = pageCacheKey('dep1', page, url)
    expect(pageCacheKey('dep2', page, url)).not.toBe(key)
    expect(pageCacheKey('dep1', { ...page, publishedAt: '2026-12-02T10:00:00.000Z' }, url)).not.toBe(key)
  })
  it('changes when staff move the page to a fixed design version', () => {
    expect(pageCacheKey('dep1', { ...page, templateVersion: '1.3.0' }, url)).not.toBe(
      pageCacheKey('dep1', page, url),
    )
  })
})
