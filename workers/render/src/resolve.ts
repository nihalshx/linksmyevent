import { isReservedSlug } from '@linksmyevent/content'

export type EventLookup =
  | { kind: 'slug'; slug: string }
  | { kind: 'host'; host: string }
  | { kind: 'none' }

/**
 * Work out which event a request is for (docs/01-architecture.md, "Request flow").
 * - <slug>.<root>      → slug from the subdomain
 * - <root>/<slug>      → slug from the first path segment
 * - any other host     → custom domain, looked up in KV as host:<hostname>
 */
export function resolveEvent(url: URL, rootDomain: string): EventLookup {
  const host = url.hostname.toLowerCase()
  const root = rootDomain.toLowerCase()

  if (host === root || host === `www.${root}`) {
    const first = url.pathname.split('/').filter(Boolean)[0]?.toLowerCase()
    if (!first || isReservedSlug(first)) return { kind: 'none' }
    return { kind: 'slug', slug: first }
  }

  if (host.endsWith(`.${root}`)) {
    const sub = host.slice(0, -(root.length + 1))
    if (sub.includes('.') || isReservedSlug(sub)) return { kind: 'none' }
    return { kind: 'slug', slug: sub }
  }

  return { kind: 'host', host }
}
