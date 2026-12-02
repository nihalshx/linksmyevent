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
