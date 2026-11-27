import { PRIVATE_DATA_COLLECTION, scrubBreadcrumb, scrubEvent, type Service } from './index'

/** The two calls we need from @sentry/react (or @sentry/browser), so this file doesn't import it. */
interface BrowserSentry {
  init(options: Record<string, unknown>): unknown
  captureException(error: unknown): unknown
}

let sentry: Promise<BrowserSentry | null> | null = null

/**
 * Start Sentry in the couple app or admin (task 1.24). It loads in the background, so the first
 * screen never waits for it, and only when a DSN is set. Reports go through our API (`tunnel`), so
 * ad blockers don't drop them and the pages' security rules only need to allow our own API.
 */
export function startBrowserMonitoring(options: {
  load: () => Promise<BrowserSentry>
  dsn: string | undefined
  tunnel: string
  service: Service
  environment: string
  release?: string | undefined
}) {
  if (!options.dsn || sentry) return
  sentry = options
    .load()
    .then((S) => {
      S.init({
        dsn: options.dsn,
        tunnel: options.tunnel,
        environment: options.environment,
        release: options.release,
        tracesSampleRate: 0,
        dataCollection: PRIVATE_DATA_COLLECTION,
        initialScope: { tags: { service: options.service } },
        beforeSend: scrubEvent,
        beforeBreadcrumb: scrubBreadcrumb,
      })
      return S
    })
    .catch(() => null)
}

/** Report an error we caught ourselves (a screen that crashed, a failed request that isn't the API's). */
export function reportError(error: unknown) {
  if (!sentry) {
    console.error(error)
    return
  }
  void sentry.then((S) => S?.captureException(error))
}
