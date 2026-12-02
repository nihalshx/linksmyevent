import { createDb, getDomain, listDomainsAdmin } from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { checkDomain, clientFor, domainView, removeDomain, type DomainDeps } from '../routes/domains'
import type { Audit } from './website'

type C = Context<AppEnv>
type DomainGuard = (action: 'domains.read' | 'domains.action') => (c: C) => Response | null

/**
 * Admin Domains (build roadmap Part 6, board AdminDomains): every couple's own address, how it is doing,
 * and the two things support can do about it: check again, or remove it. Both are written to the audit log.
 */
export function registerAdminDomainRoutes(
  app: Hono<AppEnv>,
  { guard, audit, deps }: { guard: DomainGuard; audit: Audit; deps: DomainDeps },
) {
  const NOT_READY = 'Own domains aren’t switched on yet (no Cloudflare token).'

  app.get('/v1/admin/domains', async (c) => {
    const denied = guard('domains.read')(c)
    if (denied) return denied
    const rows = await listDomainsAdmin(createDb(c.env.DB))
    const counts = { active: 0, pending: 0, failed: 0 }
    for (const r of rows) counts[r.domain.status]++
    return c.json({
      counts,
      domains: rows.map((r) => ({ id: r.domain.id, ...domainView(c.env, r.domain), event: r.event })),
    })
  })

  app.post('/v1/admin/domains/:id/check', async (c) => {
    const denied = guard('domains.action')(c)
    if (denied) return denied
    const row = await getDomain(createDb(c.env.DB), c.req.param('id'))
    if (!row) return apiError(c, 404, 'not_found', 'No such address.')
    const client = clientFor(c.env, deps.fetch)
    if (!client) return apiError(c, 503, 'not_ready', NOT_READY)
    const checked = await checkDomain(c.env, deps, client, row)
    await audit(c, 'domain.check', 'domain', row.id, { hostname: row.hostname, status: checked.status })
    return c.json({ domain: domainView(c.env, checked) })
  })

  app.delete('/v1/admin/domains/:id', async (c) => {
    const denied = guard('domains.action')(c)
    if (denied) return denied
    const row = await getDomain(createDb(c.env.DB), c.req.param('id'))
    if (!row) return apiError(c, 404, 'not_found', 'No such address.')
    const client = clientFor(c.env, deps.fetch)
    if (!client) return apiError(c, 503, 'not_ready', NOT_READY)
    await removeDomain(c.env, client, row)
    await audit(c, 'domain.remove', 'domain', row.id, { hostname: row.hostname, eventId: row.eventId })
    return c.json({ ok: true })
  })
}
