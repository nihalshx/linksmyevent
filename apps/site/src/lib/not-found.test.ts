import { describe, expect, it } from 'vitest'
import { notFoundResponse } from './not-found'

/** Unknown article and design addresses (plan 2026-12-02-website-pages-and-blog, Task 5). */

describe('notFoundResponse', () => {
  it('serves the built 404 page with a 404 status', async () => {
    const asked: string[] = []
    const assets = {
      fetch: async (u: URL | string) => {
        asked.push(String(u))
        return new Response('<h1>This page isn’t here</h1>', { status: 200 })
      },
    }
    const res = await notFoundResponse(assets, new URL('https://linksmyevent.com/ideas/nope'))
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toContain('text/html')
    expect(await res.text()).toContain('This page isn’t here')
    expect(asked).toEqual(['https://linksmyevent.com/404'])
  })
  it('still answers 404 when the page can’t be read', async () => {
    const broken = { fetch: async () => Promise.reject(new Error('down')) }
    const res = await notFoundResponse(broken, new URL('https://linksmyevent.com/x/y'))
    expect(res.status).toBe(404)
    expect(await res.text()).toContain('Page not found')
    expect((await notFoundResponse(undefined, new URL('https://linksmyevent.com/x/y'))).status).toBe(404)
  })
})
