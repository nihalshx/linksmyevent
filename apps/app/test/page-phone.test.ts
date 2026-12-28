import { readFileSync } from 'node:fs'
import type { EventContent } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { asThankYou, forSmallPhone, PHONE_FRAME } from '../src/lib/page-phone'

describe('the small phone with the real page in it', () => {
  it('cuts the screen out where the website does, so the page fits the owner’s phone photo', () => {
    const site = readFileSync(new URL('../../site/src/content/phones.ts', import.meta.url), 'utf8')
    const front = site.slice(site.indexOf('front: {'))
    const num = (k: string) => Number(front.match(new RegExp(`${k}: (-?[\\d.]+)`))![1])
    expect(PHONE_FRAME).toEqual({
      w: num('w'),
      h: num('h'),
      dx: num('dx'),
      dy: num('dy'),
      matrix3d: front.match(/matrix3d:\s*'([^']+)'/)![1],
    })
  })

  it('shows the page without a scroll bar, and leaves the page’s own words alone', () => {
    const page = '<!doctype html><html><body><h1>Anu &amp; Rahul</h1></body></html>'
    const small = forSmallPhone(page)
    expect(small.startsWith(page)).toBe(true)
    expect(small).toContain('scrollbar-width:none')
  })

  it('draws the thank-you page from the same words, without changing the page being edited', () => {
    const content = { title: 'Anu & Rahul', thankYou: { on: false } } as unknown as EventContent
    expect(asThankYou(content).thankYou).toEqual({ on: true })
    expect(asThankYou(content).title).toBe('Anu & Rahul')
    expect(content.thankYou).toEqual({ on: false })
  })
})
