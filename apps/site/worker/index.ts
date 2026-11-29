import { checkSlug } from '@linksmyevent/content'

/**
 * linksmyevent.com serves two things on one host (docs/00-verification.md, C3):
 *   - the static marketing site (served straight from assets, this code never runs for those)
 *   - event pages at linksmyevent.com/<slug>, handed to the render worker
 * This Worker only runs when no static file matched.
 */
// __health: the event page Worker's health check, so staging (pages by path) can be watched too.
// _demo: the design pages' "Try it live" samples (spec 2026-11-29-design-pages).
const EVENT_PAGE_PATHS = new Set([
  '_lme',
  '_t',
  '_m',
  '_ics',
  '_rsvp',
  '_report',
  '_err',
  '_demo',
  '__health',
])

interface Env {
  ASSETS: Fetcher
  RENDER: Fetcher
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4)
      return Response.redirect(url.toString(), 301)
    }

    const first = url.pathname.split('/').filter(Boolean)[0] ?? ''
    // An event page's own files and RSVP endpoint live on the same host as the page.
    if (EVENT_PAGE_PATHS.has(first)) return env.RENDER.fetch(request)
    if (first && checkSlug(first).ok) {
      // Guests type "Priya-Rahul" from a printed card; send them to the real link.
      if (first !== first.toLowerCase()) {
        url.pathname = url.pathname.replace(first, first.toLowerCase())
        return Response.redirect(url.toString(), 301)
      }
      return env.RENDER.fetch(request)
    }

    const notFound = await env.ASSETS.fetch(new URL('/404', url))
    return new Response(notFound.body, { status: 404, headers: notFound.headers })
  },
}
