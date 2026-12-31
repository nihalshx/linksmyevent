import { describe, expect, it } from 'vitest'
import { hideFromSearch } from './noindex'

describe('staging stays out of Google', () => {
  it('marks a page noindex and keeps the rest of the answer', async () => {
    const res = hideFromSearch(
      new Response('hello', { status: 404, headers: { 'Content-Type': 'text/html' } }),
    )
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    expect(res.headers.get('Content-Type')).toBe('text/html')
    expect(res.status).toBe(404)
    expect(await res.text()).toBe('hello')
  })
  it('works on an answer whose headers cannot be changed (a redirect)', () => {
    const res = hideFromSearch(Response.redirect('https://x.test/a', 301))
    expect(res.status).toBe(301)
    expect(res.headers.get('Location')).toBe('https://x.test/a')
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
  })
})
