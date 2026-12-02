import { createDb, domainsToCheck } from '@linksmyevent/db'
import * as Sentry from '@sentry/cloudflare'
import type { Env } from '../env'
import { checkDomain, clientFor, removeDomain, type DomainDeps } from '../routes/domains'

/** Own domains are checked every 10 minutes until they are live (build roadmap Part 6). */
export const DOMAIN_CRON = '*/10 * * * *'

/** At most this many Cloudflare reads a run, so one run stays well inside a Worker's limits. */
const PER_RUN = 50

/**
 * An address that is still not live after this long is taken away, so nobody can hold a name they don't
 * own (or fill the zone's limit) by adding it and walking off. The couple can add it again any time.
 */
export const STALE_MS = 7 * 24 * 60 * 60 * 1000

export async function checkPendingDomains(env: Env, deps: DomainDeps, now = Date.now()) {
  const client = clientFor(env, deps.fetch)
  if (!client) return { checked: 0, failed: 0, removed: 0 }
  let checked = 0
  let failed = 0
  let removed = 0
  for (const row of await domainsToCheck(createDb(env.DB), PER_RUN)) {
    try {
      const after = await checkDomain(env, deps, client, row, now)
      // Only an address that never went live is taken away: one that was live may just be renewing its lock.
      const neverLive = !row.liveEmailAt
      if (neverLive && after.status !== 'active' && now - new Date(row.createdAt).getTime() > STALE_MS) {
        await removeDomain(env, client, row)
        removed++
        continue
      }
      checked++
    } catch (error) {
      // One address Cloudflare can't answer for must not stop the others.
      failed++
      Sentry.captureException(error)
      console.error('domain_check_failed', row.id)
    }
  }
  return { checked, failed, removed }
}
