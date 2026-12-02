import { createDb, domainsToCheck } from '@linksmyevent/db'
import * as Sentry from '@sentry/cloudflare'
import type { Env } from '../env'
import { checkDomain, clientFor, type DomainDeps } from '../routes/domains'

/** Own domains are checked every 10 minutes until they are live (build roadmap Part 6). */
export const DOMAIN_CRON = '*/10 * * * *'

/** At most this many Cloudflare reads a run, so one run stays well inside a Worker's limits. */
const PER_RUN = 50

export async function checkPendingDomains(env: Env, deps: DomainDeps, now = Date.now()) {
  const client = clientFor(env, deps.fetch)
  if (!client) return { checked: 0, failed: 0 }
  let checked = 0
  let failed = 0
  for (const row of await domainsToCheck(createDb(env.DB), PER_RUN)) {
    try {
      await checkDomain(env, deps, client, row, now)
      checked++
    } catch (error) {
      // One address Cloudflare can't answer for must not stop the others.
      failed++
      Sentry.captureException(error)
      console.error('domain_check_failed', row.id)
    }
  }
  return { checked, failed }
}
