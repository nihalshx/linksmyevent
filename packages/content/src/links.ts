/**
 * A page link the way a couple reads it and types it: no "https://", no last slash.
 * `https://anu-rahul.linksmyevent.com/` becomes `anu-rahul.linksmyevent.com`. Anything that is not a
 * link comes back unchanged.
 */
export function shortLink(url: string): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return url
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return url
  const path = parsed.pathname.replace(/\/+$/, '')
  return `${parsed.host}${path}${parsed.search}`
}

/**
 * What stands around the link name in the "Choose your link" box. In production the name comes first
 * (`anu-rahul` + `.linksmyevent.com`); where pages live on a path (staging, local) the address comes
 * first (`staging.linksmyevent.com/` + `anu-rahul`).
 */
export function linkAround(url: string, slug: string): { before: string; after: string } {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return { before: '', after: '' }
  }
  if (parsed.host.startsWith(`${slug}.`)) return { before: '', after: parsed.host.slice(slug.length) }
  return { before: `${parsed.host}/`, after: '' }
}
