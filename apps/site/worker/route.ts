import { checkSlug } from '@linksmyevent/content'

/**
 * What the site's Worker does with a request that no static file matched (docs/00-verification.md C3,
 * build roadmap Part 1). linksmyevent.com serves the marketing site (static files), the couple's account
 * at /account (the `lme-app` Worker, through the APP binding) and event pages at /<slug> (the page
 * server, through RENDER). In production a page path forwards to the page's own address instead.
 */
export type Route =
  | { kind: 'redirect'; to: string; status: 301 | 302 }
  /** A page link on the main address: forwards to the page's own address when that page is real. */
  | { kind: 'forward'; to: string; page: string }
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
  '_al',
  '_pass',
  '_report',
  '_err',
  '_demo',
  '__health',
])

/** The website's sign-in words open the account's own sign-in screen. */
const SIGN_IN_PATHS = new Set(['signin', 'signup'])

/**
 * Website pages hidden for now (owner, 26 Dec 2026): birthdays and baby showers have no design yet, and Simple is
 * gone. Their old links open the designs. Take a line out when its page comes back.
 */
const HIDDEN_PAGES = new Set(['/birthday-invitation-link', '/baby-shower-invitation', '/templates/simple'])

/**
 * `pageHost` is the address couples' pages hang off in production (`linksmyevent.com`, so pages are
 * `name.linksmyevent.com`). When it is set, `linksmyevent.com/name` forwards to the page's own address
 * (build roadmap Part 8d). Without it (staging, local) pages stay on paths.
 */
export function routeRequest(url: URL, pageHost?: string): Route {
  if (url.hostname.startsWith('www.')) {
    const to = new URL(url)
    to.hostname = url.hostname.slice(4)
    return { kind: 'redirect', status: 301, to: to.toString() }
  }

  const first = url.pathname.split('/').filter(Boolean)[0] ?? ''
  if (first === 'account') return { kind: 'account' }
  if (SIGN_IN_PATHS.has(first)) {
    return { kind: 'redirect', status: 302, to: `${url.origin}/account${url.pathname}${url.search}` }
  }
  if (HIDDEN_PAGES.has(url.pathname.replace(/\/$/, '').toLowerCase()))
    return { kind: 'redirect', status: 302, to: `${url.origin}/templates` }
  // An event page's own files and RSVP endpoint live on the same host as the page.
  if (EVENT_PAGE_PATHS.has(first)) return { kind: 'event' }
  if (first && checkSlug(first).ok) {
    if (pageHost && url.hostname === pageHost) {
      const rest = url.pathname.split('/').filter(Boolean).slice(1).join('/')
      const page = first.toLowerCase()
      return { kind: 'forward', page, to: `https://${page}.${pageHost}/${rest}${url.search}` }
    }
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
 * Is there a page with this name? Asked of the page server before `linksmyevent.com/name` forwards, so a
 * mistyped website address gets the website's own "not found" page and not a forward to nowhere. Only a
 * clear "not found" counts as no: a page with a password, a paused page or a page server in trouble
 * still forwards.
 */
export async function pageIsReal(
  render: { fetch: (request: Request) => Promise<Response> },
  url: URL,
  page: string,
): Promise<boolean> {
  try {
    const res = await render.fetch(toRender(new Request(`${url.origin}/${page}`, { method: 'HEAD' })))
    return res.status !== 404
  } catch {
    return true
  }
}

/** A request the website hands to the page server, marked as coming from the website. */
export function toRender(request: Request): Request {
  const out = new Request(request)
  out.headers.set('x-lme-site', '1')
  return out
}

/**
 * The page server found no page for a website address someone opened (a typo such as /pricng, or a page
 * name that doesn't exist): show the website's own not-found page, with its header and footer, instead of
 * the page server's plain one. Only for pages opened in a browser; replies and files keep their answer.
 */
export function wantsSiteNotFound(request: Request, response: Response): boolean {
  return (
    request.method === 'GET' &&
    response.status === 404 &&
    (response.headers.get('content-type') ?? '').startsWith('text/html')
  )
}
