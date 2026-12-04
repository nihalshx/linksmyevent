import { describe, expect, it } from 'vitest'
import { linkAround, shortLink } from '../src'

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

describe('linkAround', () => {
  it('puts the address after the name when the page has its own address', () => {
    expect(linkAround('https://anu-rahul.linksmyevent.com/', 'anu-rahul')).toEqual({
      before: '',
      after: '.linksmyevent.com',
    })
  })
  it('puts the address before the name when pages live on a path (staging, local)', () => {
    expect(linkAround('https://staging.linksmyevent.com/anu-rahul', 'anu-rahul')).toEqual({
      before: 'staging.linksmyevent.com/',
      after: '',
    })
    expect(linkAround('http://localhost:8788/anu-rahul/', 'anu-rahul')).toEqual({
      before: 'localhost:8788/',
      after: '',
    })
  })
  it('shows nothing around the name for something that is not a link', () => {
    expect(linkAround('not a link', 'anu-rahul')).toEqual({ before: '', after: '' })
  })
})
