import {
  resolveSiteSettings,
  type Offer,
  type SiteMediaInfo,
  type SiteMediaMap,
  type SiteSettings,
} from '@linksmyevent/content'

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
): Promise<{ settings: SiteSettings; offers: Offer[]; media: SiteMediaMap; preview: boolean }> {
  const token = url.searchParams.get('preview')
  const preview = Boolean(token && /^[A-Za-z0-9]{1,64}$/.test(token))
  if (!kv) return { settings: resolveSiteSettings(null), offers: [], media: {}, preview }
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
  // Published: { version, settings, media }. Preview: { settings, media }, or the bare settings of older links.
  const box = (stored ?? {}) as { settings?: unknown; media?: unknown; home?: unknown }
  const settings = resolveSiteSettings(preview && box.home ? stored : (box.settings ?? null))
  return { settings, offers: Array.isArray(offers) ? offers : [], media: readMedia(box.media), preview }
}

const isInfo = (v: unknown): v is SiteMediaInfo => {
  const m = v as Partial<SiteMediaInfo> | null
  return (
    !!m &&
    typeof m.name === 'string' &&
    ['photo', 'video', 'sticker'].includes(m.kind as string) &&
    Number.isFinite(m.width) &&
    Number.isFinite(m.height)
  )
}

/** The picture names and shapes beside the settings; anything malformed is left out. */
function readMedia(v: unknown): SiteMediaMap {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  return Object.fromEntries(Object.entries(v).filter(([id, m]) => /^med_[\w-]{1,40}$/.test(id) && isInfo(m)))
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
