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
