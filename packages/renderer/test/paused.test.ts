import { describe, expect, it } from 'vitest'
import { isPaused, renderPausedPage, type PublishedSnapshot } from '../src'
import { bundle, sample } from './fixtures'

/** Free is open to guests for 30 days, then paused (plan 2026-12-03-photo-spots-free-built, Task 3; board GuestPaused). */

const wedding = sample('wedding-5-functions.json')
const snap = (over: Partial<PublishedSnapshot> = {}): PublishedSnapshot => ({
  eventId: 'evt_paused000001',
  workspaceId: 'wsp_paused000001',
  slug: 'priya-rahul',
  status: 'live',
  content: wedding,
  templateId: 'test',
  templateVersion: '1.0.0',
  plan: 'free',
  publishedAt: '2026-11-19T10:00:00.000Z',
  freeUntil: '2026-12-19T10:00:00.000Z',
  ...over,
})

describe('a Free page after its 30 days', () => {
  it('is open on day 30 and paused after it', () => {
    expect(isPaused(snap(), new Date('2026-12-19T10:00:00.000Z'))).toBe(false)
    expect(isPaused(snap(), new Date('2026-12-19T10:00:00.001Z'))).toBe(true)
    expect(isPaused(snap(), new Date('2026-12-20T10:00:00.000Z'))).toBe(true)
  })

  it('never pauses a paid page, or a page with no end date', () => {
    const later = new Date('2027-06-01T00:00:00.000Z')
    expect(isPaused(snap({ plan: 'plus' }), later)).toBe(false)
    expect(isPaused(snap({ plan: 'pro' }), later)).toBe(false)
    expect(isPaused(snap({ freeUntil: undefined }), later)).toBe(false)
  })

  it('leaves the city out on a page with a password', () => {
    const city = wedding.city!
    expect(renderPausedPage({ bundle, content: wedding })).toContain(city)
    expect(renderPausedPage({ bundle, content: wedding, hideCity: true })).not.toContain(city)
  })

  it('shows the names, the date and the city, and nothing else about the day', () => {
    const html = renderPausedPage({ bundle, content: wedding })
    expect(html).toContain('This invitation is paused')
    expect(html).toContain('Priya')
    expect(html).toContain('Rahul')
    expect(html).toContain(
      'Please ask Priya and Rahul for the details. When they open it again, this same link shows the whole invitation.',
    )
    expect(html).toContain('rel="nofollow noopener">Made with Linksmyevent')
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">')
    for (const fn of wedding.functions) expect(html).not.toContain(fn.venueName)
    expect(html).not.toContain('<form')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('/_m/')
  })

  it('names one person alone, and escapes what the couple typed', () => {
    const html = renderPausedPage({
      bundle,
      content: { ...wedding, people: { primary: '<b>Asha</b>' }, city: undefined },
    })
    expect(html).toContain('Please ask &lt;b&gt;Asha&lt;/b&gt; for the details.')
    expect(html).not.toContain('<b>Asha</b>')
  })
})
