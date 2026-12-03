/**
 * Sentry for every worker and app (phase 1 task 1.24), with one privacy filter.
 *
 * Guest and couple names, emails and phone numbers are personal data (CLAUDE.md rule 7, India's DPDP
 * Act), so nothing that can carry them leaves for Sentry: no user, cookies, request bodies or query
 * strings, no console breadcrumbs, and emails and phone numbers in error text are blanked out.
 * With no DSN set, Sentry stays off and nothing is sent.
 */

/** The parts of a Sentry event the filter touches. Loose on purpose: it works with any SDK's event type. */
export interface ScrubbableEvent {
  message?: string
  user?: unknown
  request?: {
    url?: string
    query_string?: unknown
    data?: unknown
    cookies?: unknown
    headers?: Record<string, string>
  }
  breadcrumbs?: ScrubbableBreadcrumb[]
  exception?: { values?: { value?: string }[] }
}

export interface ScrubbableBreadcrumb {
  category?: string
  message?: string
  data?: { [key: string]: unknown }
}

const EMAIL = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)+/g
// 10 to 13 digits, each maybe followed by one space or dash: Indian and international phone numbers,
// but not dates (2026-11-27 has 8 digits).
const PHONE = /\+?(?:\d[\s-]?){9,12}\d/g
const KEEP_HEADERS = new Set(['user-agent', 'content-type', 'cf-ray'])

/** A failed database query's message lists every bound value after "params:" (names, notes, hashes): cut there. */
const QUERY_PARAMS = /\n?params:[\s\S]*$/

export const scrubText = (text: string) =>
  text.replace(QUERY_PARAMS, '\nparams: [removed]').replace(EMAIL, '[email]').replace(PHONE, '[number]')

/** The address without ?query (signed photo links carry tokens there). */
export const withoutQuery = (url: string) => url.replace(/[?#].*$/, '')

export function scrubBreadcrumb<B extends ScrubbableBreadcrumb>(crumb: B): B | null {
  // Console lines are ours and say little; dropping them all is the safe default.
  if (crumb.category === 'console') return null
  if (crumb.message) crumb.message = scrubText(crumb.message)
  // `url` on a request, `from` and `to` on a move between screens (the sign-in email rides in ?email=).
  for (const key of ['url', 'from', 'to'] as const) {
    const value = crumb.data?.[key]
    if (typeof value === 'string') crumb.data![key] = withoutQuery(value)
  }
  return crumb
}

export function scrubEvent<E extends ScrubbableEvent>(event: E): E {
  delete event.user
  if (event.request) {
    delete event.request.data
    delete event.request.cookies
    delete event.request.query_string
    if (event.request.url) event.request.url = withoutQuery(event.request.url)
    if (event.request.headers) {
      event.request.headers = Object.fromEntries(
        Object.entries(event.request.headers).filter(([k]) => KEEP_HEADERS.has(k.toLowerCase())),
      )
    }
  }
  if (event.message) event.message = scrubText(event.message)
  for (const ex of event.exception?.values ?? []) if (ex.value) ex.value = scrubText(ex.value)
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((b) => scrubBreadcrumb(b)).filter((b) => b !== null)
  }
  return event
}

export type Service = 'api' | 'render' | 'app' | 'admin' | 'page'

/** Sentry's own collection switched off: who, cookies, headers (except the browser name), bodies, query strings. */
export const PRIVATE_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: ['user-agent', 'content-type'] }, response: false as const },
  httpBodies: [] as [],
  urlQueryParams: false,
}

/** Settings for @sentry/cloudflare's withSentry, from the worker's environment. */
export function workerSentryOptions(
  env: { SENTRY_DSN?: string; ENVIRONMENT?: string; CF_VERSION_METADATA?: { id: string } },
  service: Service,
) {
  return {
    dsn: env.SENTRY_DSN || undefined,
    enabled: Boolean(env.SENTRY_DSN),
    environment: env.ENVIRONMENT ?? 'dev',
    release: env.CF_VERSION_METADATA?.id,
    dataCollection: PRIVATE_DATA_COLLECTION,
    // Errors only: performance tracing would use the free plan's quota for little gain now.
    tracesSampleRate: 0,
    initialScope: { tags: { service } },
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  }
}

export { reportError, startBrowserMonitoring } from './browser'
