// Only the two calls we use, so the bundler leaves the rest of Sentry out. Loaded after the first
// screen, and only when a DSN is set (lib/monitoring in packages/monitoring/src/browser.ts).
export { captureException, init } from '@sentry/react'
