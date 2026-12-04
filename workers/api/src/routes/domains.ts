import { normalizeHostname } from '@linksmyevent/content'
import {
  countDomains,
  countWorkspaceDomains,
  createDb,
  deleteDomain,
  getEventById,
  getDomainByHostname,
  getDomainForEvent,
  getEventForUser,
  getUser,
  getWorkspace,
  insertDomain,
  markLiveEmailSent,
  updateDomain,
  type DB,
  type DomainRow,
} from '@linksmyevent/db'
import { kvKeys } from '@linksmyevent/renderer'
import * as Sentry from '@sentry/cloudflare'
import type { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../app'
import { CfError, domainState, hostnamesClient, type HostnamesClient } from '../domains/cloudflare'
import { limitsFor } from '../entitlements'
import { domainLiveEmail, type SendEmail } from '../email'
import type { Env } from '../env'
import { apiError } from '../errors'

/**
 * A couple's own web address (build roadmap Part 6, board OwnDomain). The address is a Cloudflare for SaaS
 * custom hostname; once Cloudflare sees the couple's CNAME record and issues the certificate, KV
 * host:<hostname> points at the page and the page server answers on it. Plus and Pro only.
 */

export interface DomainDeps {
  fetch: typeof fetch
  sendEmail: SendEmail
}

const DEFAULT_TARGET = 'pages.linksmyevent.com'
/** Cloudflare for SaaS includes 100 custom hostnames; past that they are billed (docs/07-launch.md H). */
const DEFAULT_CAP = 100
const target = (env: Env) => env.DOMAIN_TARGET || DEFAULT_TARGET

/** The Cloudflare client, or null until the owner has added the token (docs/07-launch.md). */
export function clientFor(env: Env, fetchImpl: typeof fetch): HostnamesClient | null {
  if (!env.CF_SAAS_TOKEN || !env.CF_ZONE_ID) return null
  return hostnamesClient({ zoneId: env.CF_ZONE_ID, token: env.CF_SAAS_TOKEN, fetch: fetchImpl })
}

export function domainView(env: Env, row: DomainRow) {
  const check = normalizeHostname(row.hostname)
  return {
    hostname: row.hostname,
    recordName: check.ok ? check.recordName : 'www',
    target: target(env),
    status: row.status,
    error: row.lastError ?? null,
    checkedAt: row.lastCheckedAt?.toISOString() ?? null,
  }
}

async function ownDomainsAllowed(db: DB, workspaceId: string) {
  return (await limitsFor(db, workspaceId)).ownDomain
}

/**
 * Asks Cloudflare how the address is doing and records it. When it is live: the page answers on it
 * (KV host:) and the owner gets one "is live" email. Used by "Check now", admin and the 10-minute check.
 */
export async function checkDomain(
  env: Env,
  deps: DomainDeps,
  client: HostnamesClient,
  row: DomainRow,
  now = Date.now(),
): Promise<DomainRow> {
  const db = createDb(env.DB)
  const state = domainState(await client.get(row.cfHostnameId), row.createdAt, now)
  const checkedAt = new Date(now)
  await updateDomain(db, row.id, { status: state.status, lastError: state.error, lastCheckedAt: checkedAt })
  if (state.status === 'active') {
    // The page answers on its own address only while its account's plan has own domains (an ended plan keeps
    // the address, switched off, until a new plan turns it back on).
    const event = await getEventById(db, row.eventId)
    const allowed = event ? (await limitsFor(db, event.workspaceId)).ownDomain : false
    if (allowed && !row.pausedByPlan) await env.KV.put(kvKeys.host(row.hostname), row.eventId)
    if (await markLiveEmailSent(db, row.id, checkedAt)) await sendLiveEmail(env, deps, db, row)
  }
  return { ...row, status: state.status, lastError: state.error, lastCheckedAt: checkedAt }
}

async function sendLiveEmail(env: Env, deps: DomainDeps, db: DB, row: DomainRow) {
  try {
    const found = await getEventForOwner(db, row.eventId)
    if (found) await deps.sendEmail(env, domainLiveEmail(found.email, row.hostname, found.title))
  } catch (error) {
    // The address works either way; the email is a courtesy.
    Sentry.captureException(error)
    console.error('domain_live_email_failed', row.id)
  }
}

async function getEventForOwner(db: DB, eventId: string) {
  const event = await db.query.events.findFirst({ where: (e, { eq }) => eq(e.id, eventId) })
  if (!event) return null
  const workspace = await getWorkspace(db, event.workspaceId)
  const owner = workspace ? await getUser(db, workspace.ownerUserId) : undefined
  return owner ? { email: owner.email, title: event.title } : null
}

/** Takes the address off Cloudflare (already gone counts as done), off the page server, then the list. */
export async function removeDomain(env: Env, client: HostnamesClient, row: DomainRow) {
  await client.remove(row.cfHostnameId)
  await env.KV.delete(kvKeys.host(row.hostname))
  await deleteDomain(createDb(env.DB), row.id)
}

const AddSchema = z.object({ hostname: z.string().max(300) })

const NOT_READY = 'Own domains aren’t switched on yet. Please try again later.'
const TAKEN = 'This address is already used by another page.'

export function registerDomainRoutes(app: Hono<AppEnv>, deps: DomainDeps) {
  app.get('/v1/events/:id/domain', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'viewer')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const domain = await getDomainForEvent(db, row.event.id)
    return c.json({
      domain: domain ? domainView(c.env, domain) : null,
      allowed: await ownDomainsAllowed(db, row.event.workspaceId),
      target: target(c.env),
    })
  })

  app.put('/v1/events/:id/domain', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    if (!(await ownDomainsAllowed(db, row.event.workspaceId)))
      return apiError(c, 403, 'plan', 'Your own domain comes with Plus and Pro.')
    const client = clientFor(c.env, deps.fetch)
    if (!client) return apiError(c, 503, 'not_ready', NOT_READY)

    const parsed = AddSchema.safeParse(await c.req.json().catch(() => null))
    const check = normalizeHostname(parsed.success ? parsed.data.hostname : '')
    if (!check.ok) return apiError(c, 400, 'invalid', check.message)
    if (await getDomainForEvent(db, row.event.id))
      return apiError(c, 409, 'has_domain', 'Remove your current address first.')
    if (await getDomainByHostname(db, check.hostname)) return apiError(c, 409, 'taken', TAKEN)
    // One own address per account, and never more than the zone's free custom hostnames (even in the beta).
    if ((await countWorkspaceDomains(db, row.event.workspaceId)) > 0)
      return apiError(
        c,
        409,
        'one_per_account',
        'You already use an own address on another page. Remove it there first.',
      )
    if ((await countDomains(db)) >= (Number(c.env.DOMAIN_CAP) || DEFAULT_CAP))
      return apiError(
        c,
        503,
        'full',
        'We can’t add more own addresses right now. Write to hello@linksmyevent.com and we’ll help.',
      )

    let created
    try {
      created = await client.create(check.hostname)
    } catch (error) {
      if (error instanceof CfError && error.duplicate) return apiError(c, 409, 'taken', TAKEN)
      throw error
    }
    let domain: DomainRow
    try {
      domain = await insertDomain(db, {
        eventId: row.event.id,
        hostname: check.hostname,
        cfHostnameId: created.id,
      })
    } catch (error) {
      // Two taps at once: keep Cloudflare and our list the same.
      await client.remove(created.id).catch(() => undefined)
      if (await getDomainForEvent(db, row.event.id))
        return apiError(c, 409, 'has_domain', 'Remove your current address first.')
      if (await getDomainByHostname(db, check.hostname)) return apiError(c, 409, 'taken', TAKEN)
      throw error
    }
    await updateDomain(db, domain.id, { lastCheckedAt: new Date() })
    const fresh = (await getDomainForEvent(db, row.event.id)) ?? domain
    return c.json({ domain: domainView(c.env, fresh) }, 201)
  })

  app.post('/v1/events/:id/domain/check', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const domain = await getDomainForEvent(db, row.event.id)
    if (!domain) return apiError(c, 404, 'not_found', 'This page has no own address yet.')
    const client = clientFor(c.env, deps.fetch)
    if (!client) return apiError(c, 503, 'not_ready', NOT_READY)
    return c.json({ domain: domainView(c.env, await checkDomain(c.env, deps, client, domain)) })
  })

  app.delete('/v1/events/:id/domain', async (c) => {
    const db = createDb(c.env.DB)
    const row = await getEventForUser(db, c.req.param('id'), c.get('user').id, 'owner')
    if (!row) return apiError(c, 404, 'not_found', 'We could not find that page.')
    const domain = await getDomainForEvent(db, row.event.id)
    if (!domain) return c.json({ ok: true })
    const client = clientFor(c.env, deps.fetch)
    if (!client) return apiError(c, 503, 'not_ready', NOT_READY)
    await removeDomain(c.env, client, domain)
    return c.json({ ok: true })
  })
}
