import { isReservedSlug } from '@linksmyevent/content'

export type EventLookup = { kind: 'slug'; slug: string } | { kind: 'host'; host: string } | { kind: 'none' }

/**
 * Work out which event a request is for (docs/01-architecture.md, "Request flow").
 * - <slug>.<root>      → slug from the subdomain
 * - <root>/<slug>      → slug from the first path segment
 * - any other host     → custom domain, looked up in KV as host:<hostname>
 */
export function resolveEvent(url: URL, rootDomain: string): EventLookup {
  const host = url.hostname.toLowerCase()
  const root = rootDomain.toLowerCase()

  const parts = url.pathname.split('/').filter(Boolean)

  if (host === root || host === `www.${root}`) {
    // linksmyevent.com/<slug> (with or without a trailing slash), nothing deeper.
    const first = parts[0]?.toLowerCase()
    if (!first || parts.length > 1 || isReservedSlug(first)) return { kind: 'none' }
    return { kind: 'slug', slug: first }
  }

  // On a subdomain or custom domain the page is only at "/" (files live under /_lme, /_t, /_m).
  if (parts.length > 0) return { kind: 'none' }

  if (host.endsWith(`.${root}`)) {
    const sub = host.slice(0, -(root.length + 1))
    if (sub.includes('.') || isReservedSlug(sub)) return { kind: 'none' }
    return { kind: 'slug', slug: sub }
  }

  return { kind: 'host', host }
}

/**
 * Hosts under our domain that other Workers serve on their own Custom Domains: the couple app,
 * API, admin, studio, the www redirect and everything for staging. The event page route
 * `*.linksmyevent.com/*` matches them too, and Cloudflare runs routes before Custom Domains, so
 * the render worker hands these straight on (app.ts). A route's `*.` matches subdomains at any
 * depth, so anything two or more levels down (api.staging.linksmyevent.com) is someone else's.
 */
const OTHER_WORKERS = new Set(['app', 'api', 'admin', 'studio', 'www', 'staging'])

export function belongsToAnotherWorker(url: URL, rootDomain: string): boolean {
  const host = url.hostname.toLowerCase()
  const root = rootDomain.toLowerCase()
  if (!host.endsWith(`.${root}`)) return false
  const sub = host.slice(0, -(root.length + 1))
  return sub.includes('.') || OTHER_WORKERS.has(sub)
}

/**
 * Own domains (build roadmap Part 6). In production this Worker also has the zone-wide route (pattern
 * star-slash-star in wrangler.toml), the
 * documented way to serve Cloudflare for SaaS custom hostnames from a Worker. That route also matches the
 * website's own address, linksmyevent.com, which the website's Worker serves (its Custom Domain). Those
 * requests are handed on, except the ones the website itself sends here (event pages at
 * linksmyevent.com/<slug>), which carry `x-lme-site: 1`. The owner can skip this hop with a dashboard
 * route for linksmyevent.com set to no Worker (docs/07-launch.md).
 */
export function handsApexOn(
  url: URL,
  rootDomain: string,
  opts: { zoneRoute: boolean; viaSite: boolean },
): boolean {
  return opts.zoneRoute && !opts.viaSite && url.hostname.toLowerCase() === rootDomain.toLowerCase()
}
