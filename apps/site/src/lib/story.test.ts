import { resolveSiteSettings, type Review } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { reviewLine, storyNumbers } from './story'

/** Our story's numbers and the reviews' detail line (plan 2026-12-02-website-pages-and-blog, Task 7). */

const review: Review = {
  id: 'r1',
  names: 'Lakshmi & Vivek',
  stars: 5,
  quote: 'Lovely',
  pageUrl: null,
  verified: true,
}

describe('storyNumbers', () => {
  it('shows nothing when only the designs number would show, like the home page', () => {
    expect(storyNumbers(resolveSiteSettings({}), 2)).toEqual([])
    expect(storyNumbers(resolveSiteSettings({}), 0)).toEqual([])
  })
  it('adds couples and the rating once admin enters them', () => {
    const s = resolveSiteSettings({
      stats: { couples: 2400 },
      reviews: [review, { ...review, id: 'r2', stars: 4 }],
    })
    expect(storyNumbers(s, 2)).toEqual([
      { value: '2', label: 'designs' },
      { value: '2,400', label: 'couples' },
      { value: '4.5', label: 'rating' },
    ])
  })
  it('an unverified review makes no rating', () => {
    const s = resolveSiteSettings({ stats: { couples: 10 }, reviews: [{ ...review, verified: false }] })
    expect(storyNumbers(s, 2).map((n) => n.label)).toEqual(['designs', 'couples'])
  })
})

describe('reviewLine', () => {
  it('joins the parts there are', () => {
    expect(reviewLine({ ...review, occasion: 'wedding', city: 'Kochi', month: '2026-11' })).toBe(
      'Wedding · Kochi · Nov 2026',
    )
    expect(reviewLine({ ...review, city: 'Pune' })).toBe('Pune')
    expect(reviewLine(review)).toBe('')
  })
})
