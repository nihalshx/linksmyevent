import { checkSlug } from '@linksmyevent/content'

/**
 * What the site's Worker does with a request that no static file matched (docs/00-verification.md C3,
 * build roadmap Part 1). linksmyevent.com serves the marketing site (static files), the couple's account
 * at /account (the `lme-app` Worker, through the APP binding) and event pages at /<slug> (the page
 * server, through RENDER). The old app addresses (app.linksmyevent.com) only redirect here.
 */
export type Route =
  | { kind: 'redirect'; to: string; status: 301 | 302 }
  | { kind: 'account' }
  | { kind: 'event' }
  | { kind: 'notFound' }

// __health: the event page Worker's health check, so staging (pages by path) can be watched too.
// _demo: the design pages' "Try it live" samples (spec 2026-11-29-design-pages).
const EVENT_PAGE_PATHS = new Set([
  '_lme',
  '_t',
  '_m',
  '_ics',
  '_rsvp',
  '_wish',
  '_a',
  '_pass',
  '_report',
  '_err',
  '_demo',
  '__health',
])

/** The website's sign-in words open the account's own sign-in screen. */
const SIGN_IN_PATHS = new Set(['signin', 'signup'])

export function routeRequest(url: URL): Route {
  if (url.hostname.startsWith('www.')) {
    const to = new URL(url)
    to.hostname = url.hostname.slice(4)
    return { kind: 'redirect', status: 301, to: to.toString() }
  }

  // app.linksmyevent.com/guests?remind=1 → linksmyevent.com/account/guests?remind=1
  if (url.hostname.startsWith('app.')) {
    const path = url.pathname === '/' ? '' : url.pathname
    return {
      kind: 'redirect',
      status: 301,
      to: `${url.protocol}//${url.hostname.slice(4)}/account${path}${url.search}`,
    }
  }

  const first = url.pathname.split('/').filter(Boolean)[0] ?? ''
  if (first === 'account') return { kind: 'account' }
  if (SIGN_IN_PATHS.has(first)) {
    return { kind: 'redirect', status: 302, to: `${url.origin}/account${url.pathname}${url.search}` }
  }
  // An event page's own files and RSVP endpoint live on the same host as the page.
  if (EVENT_PAGE_PATHS.has(first)) return { kind: 'event' }
  if (first && checkSlug(first).ok) {
    // Guests type "Priya-Rahul" from a printed card; send them to the real link.
    if (first !== first.toLowerCase()) {
      const to = new URL(url)
      to.pathname = url.pathname.replace(first, first.toLowerCase())
      return { kind: 'redirect', status: 301, to: to.toString() }
    }
    return { kind: 'event' }
  }
  return { kind: 'notFound' }
}

/**
 * A request the website hands to the page server, marked so the page server serves it instead of handing
 * the website's own address back (own domains, build roadmap Part 6; workers/render/src/resolve.ts).
 */
export function toRender(request: Request): Request {
  const out = new Request(request)
  out.headers.set('x-lme-site', '1')
  return out
}
