import { describe, expect, it } from 'vitest'
import { shortLink } from '../src'

describe('shortLink: a page link the way a couple reads and types it', () => {
  it('drops https and the last slash', () => {
    expect(shortLink('https://anu-rahul.linksmyevent.com/')).toBe('anu-rahul.linksmyevent.com')
    expect(shortLink('https://www.anurahul.in/')).toBe('www.anurahul.in')
  })
  it('keeps a path (staging and local pages live on paths)', () => {
    expect(shortLink('https://staging.linksmyevent.com/anu-rahul')).toBe('staging.linksmyevent.com/anu-rahul')
    expect(shortLink('http://localhost:8788/anu-rahul')).toBe('localhost:8788/anu-rahul')
  })
  it('leaves anything that is not a link alone', () => {
    expect(shortLink('not a url')).toBe('not a url')
    expect(shortLink('')).toBe('')
  })
})
