import { builderAccess, writeAudit, type DB } from '@linksmyevent/db'
import type { Context } from 'hono'
import type { AppEnv } from '../app'

/**
 * Built for you (spec 2026-12-03 section 8): the one way our team opens a couple's page from the account.
 * Only the staff member assigned to the request, only while it is being built or checked, and only in a
 * session that has passed staff 2-step login. Every change is in the audit log; an opening is recorded once
 * in ten minutes. The log holds ids and the route, never names or what anyone wrote.
 *
 * Routes opt in: the page's content, its preview and its photos. Guests, replies, wishes, stats, settings,
 * going live and everything owner-only stay closed ("not found") to the builder.
 */
const OPEN_NOTE_TTL = 10 * 60
// The same key admin's 2-step login writes (admin/routes.ts, verifiedKey).
const twoStepKey = (sessionId: string) => `staff2fa:${sessionId}`

export async function eventForBuilder(c: Context<AppEnv>, db: DB, eventId: string) {
  const row = await builderAccess(db, eventId, c.get('user').id)
  if (!row) return null
  if (!(await c.env.KV.get(twoStepKey(c.get('sessionId'))))) return null
  // A preview is a POST that changes nothing: it counts as opening the page.
  const change = !['GET', 'HEAD'].includes(c.req.method) && !c.req.routePath.endsWith('/preview')
  const noteKey = `build-open:${row.buildId}:${row.staffId}`
  if (change || !(await c.env.KV.get(noteKey))) {
    await writeAudit(db, {
      staffId: row.staffId,
      action: change ? 'build.change' : 'build.open',
      targetType: 'event',
      targetId: row.event.id,
      details: { build: row.buildId, method: c.req.method, route: c.req.routePath },
    })
    if (!change) await c.env.KV.put(noteKey, '1', { expirationTtl: OPEN_NOTE_TTL })
  }
  return { event: row.event, role: 'builder' as const, buildId: row.buildId }
}
