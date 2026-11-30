import { resolveSiteSettings, type Offer, type SiteSettings } from '@linksmyevent/content'

/**
 * The website settings and offers for a page rendered on request (build roadmap Part 2). Published settings
 * and offers are read with a one-minute edge cache, so admin's changes show within a minute. A preview link
 * (`?preview=<token>`) reads that draft instead. Anything missing or broken falls back to the defaults: the
 * site never shows a blank page because of settings.
 */
/** The part of a KV namespace the site uses (the `SITE_KV` binding). */
export interface SiteKv {
  get<T>(key: string, options: { type: 'json'; cacheTtl?: number }): Promise<T | null>
}

export async function loadSettings(
  kv: SiteKv | undefined,
  url: URL,
): Promise<{ settings: SiteSettings; offers: Offer[]; preview: boolean }> {
  const token = url.searchParams.get('preview')
  const preview = Boolean(token && /^[A-Za-z0-9]{1,64}$/.test(token))
  if (!kv) return { settings: resolveSiteSettings(null), offers: [], preview }
  const read = async <T>(key: string, cache: boolean): Promise<T | null> => {
    try {
      return (await kv.get<T>(key, cache ? { type: 'json', cacheTtl: 60 } : { type: 'json' })) ?? null
    } catch {
      return null
    }
  }
  const [stored, offers] = await Promise.all([
    preview
      ? read<unknown>(`site:preview:${token}`, false)
      : read<{ settings: unknown }>('site:published', true),
    read<Offer[]>('site:offers', !preview),
  ])
  const settings = preview
    ? resolveSiteSettings(stored)
    : resolveSiteSettings((stored as { settings?: unknown } | null)?.settings ?? null)
  return { settings, offers: Array.isArray(offers) ? offers : [], preview }
}

/**
 * The hero lays its headline out in four lines (the pill after the first, the function icons before the
 * last word): "One beautiful link | for your wedding and | all its | functions".
 */
export function heroLines(headline: string): [string, string, string, string] {
  const w = headline.trim().split(/\s+/).filter(Boolean)
  if (w.length < 6) return [w.join(' '), '', '', '']
  return [w.slice(0, 3).join(' '), w.slice(3, -3).join(' '), w.slice(-3, -1).join(' '), w.at(-1)!]
}
