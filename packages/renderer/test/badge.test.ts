import { describe, expect, it } from 'vitest'
import { renderEventPage, withBadge } from '../src'
import { bundle, runtime, sample } from './fixtures'

const wedding = sample('wedding-5-functions.json')

const page = (showBadge: boolean, over = {}) =>
  renderEventPage({ bundle, content: { ...wedding, ...over }, runtime: runtime({ showBadge }) })
const count = (html: string, kind: string) => html.split(`data-lme-badge="${kind}" href=`).length - 1

describe('the "Made with Linksmyevent" badge', () => {
  it('floats over a Free page and stands at its end, in place of the small link', () => {
    const html = page(true)
    expect(count(html, 'float')).toBe(1)
    expect(count(html, 'end')).toBe(1)
    expect(html).not.toContain('class="badge"')
    expect(html).toContain('id="lme-mark"')
  })

  it('takes the dot after the old link away too', () => {
    const html = withBadge(
      '<body><a class="badge" href="https://linksmyevent.com/?ref=badge" rel="nofollow noopener">Made with Linksmyevent</a><span aria-hidden="true"> · </span><a href="/r">Report this page</a></body>',
    )
    expect(html).not.toContain(' · ')
    expect(html).toContain('Report this page')
  })

  it('is on the save-the-date and the thank-you page as well', () => {
    for (const over of [
      { thankYou: { on: true } },
      { saveTheDate: { on: true, scratch: true, photoStrip: true, countdown: true } },
    ]) {
      const html = page(true, over)
      expect(count(html, 'float')).toBe(1)
      expect(count(html, 'end')).toBe(1)
    }
  })

  it('is nowhere on a paid page', () => {
    for (const over of [{}, { thankYou: { on: true } }]) expect(page(false, over)).not.toContain('lme-badge')
  })

  it('stands still for people who ask for less motion', () => {
    const [still, moving] = page(true).split('.lme-badge.lme-badge.lme-badge{animation:')
    expect(still).toContain('@media (prefers-reduced-motion:no-preference){')
    expect(moving).toContain('lme-badge-ring')
  })
})
