import { describe, expect, it } from 'vitest'
import { BADGE_STYLES, type BadgeStyle } from '@linksmyevent/content'
import { badgeCss, renderEventPage, withBadge } from '../src'
import { bundle, runtime, sample } from './fixtures'

const wedding = sample('wedding-5-functions.json')

const page = (showBadge: boolean, over = {}, badge?: BadgeStyle) =>
  renderEventPage({ bundle, content: { ...wedding, ...over }, runtime: runtime({ showBadge, badge }) })
const count = (html: string) => html.split('class="lme-badge" data-lme-badge=').length - 1

describe('the "Made with Linksmyevent" badge', () => {
  it('stands once, at the end of the page, in place of the small link (owner, 28 Dec 2026)', () => {
    const html = page(true)
    expect(count(html)).toBe(1)
    expect(html).not.toContain('class="badge"')
    // It never floats over the design.
    for (const style of BADGE_STYLES) expect(badgeCss(style)).not.toContain('position:fixed')
    expect(html).not.toContain('data-lme-badge="float"')
    // And it comes after everything the design drew.
    expect(html.slice(html.indexOf('class="lme-badge"'))).not.toContain('<section')
  })

  it('is the quiet line unless admin chose another (owner, 28 Dec 2026)', () => {
    expect(page(true)).toContain('data-lme-badge="quiet"')
    for (const style of BADGE_STYLES) {
      const html = page(true, {}, style)
      expect(html).toContain(`data-lme-badge="${style}"`)
      expect(count(html)).toBe(1)
      expect(html).toContain('aria-label="Made with Linksmyevent"')
    }
  })

  it('takes the dot after the old link away too', () => {
    const html = withBadge(
      '<body><a class="badge" href="https://linksmyevent.com/?ref=badge" rel="nofollow noopener">Made with Linksmyevent</a><span aria-hidden="true"> · </span><a href="/r">Report this page</a></body>',
      'simple',
    )
    expect(html).not.toContain(' · ')
    expect(html).toContain('Report this page')
  })

  it('is on the save-the-date and the thank-you page as well, once', () => {
    for (const over of [
      { thankYou: { on: true } },
      { saveTheDate: { on: true, scratch: true, photoStrip: true, countdown: true } },
    ])
      expect(count(page(true, over, 'quiet'))).toBe(1)
  })

  it('is nowhere when the page is only being tried or previewed', () => {
    for (const over of [{}, { thankYou: { on: true } }]) expect(page(false, over)).not.toContain('lme-badge')
  })

  it('only the bold one moves, and it stands still for people who ask for less motion', () => {
    expect(badgeCss('simple')).not.toContain('animation')
    expect(badgeCss('quiet')).not.toContain('animation')
    const [still, moving] = badgeCss('bold').split('@media (prefers-reduced-motion:no-preference){')
    expect(still).not.toContain('animation:')
    expect(moving).toContain('lme-badge-ring')
    expect(page(true, {}, 'bold')).toContain('lme-badge-ring')
  })
})
