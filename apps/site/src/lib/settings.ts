import {
  DAY_PATTERN,
  isNewDesign,
  proClosedFrom,
  resolveSiteSettings,
  SITE_PLANS_KEY,
  todayInIndia,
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
): Promise<{
  settings: SiteSettings
  offers: Offer[]
  media: SiteMediaMap
  designs: DesignMeta
  preview: boolean
  /** Admin has closed Pro (owner, 14 Dec 2026): the website shows Free and Plus only. */
  proClosed: boolean
}> {
  const token = url.searchParams.get('preview')
  const preview = Boolean(token && /^[A-Za-z0-9]{1,64}$/.test(token))
  if (!kv)
    return {
      settings: resolveSiteSettings(null),
      offers: [],
      media: {},
      designs: {},
      preview,
      proClosed: false,
    }
  const read = async <T>(key: string, cache: boolean): Promise<T | null> => {
    try {
      return (await kv.get<T>(key, cache ? { type: 'json', cacheTtl: 60 } : { type: 'json' })) ?? null
    } catch {
      return null
    }
  }
  const [stored, offers, designMeta, plans] = await Promise.all([
    preview
      ? read<unknown>(`site:preview:${token}`, false)
      : read<{ settings: unknown }>('site:published', true),
    read<Offer[]>('site:offers', !preview),
    read<unknown>('site:designs', true),
    read<unknown>(SITE_PLANS_KEY, true),
  ])
  // Published: { version, settings, media }. Preview: { settings, media }, or the bare settings of older links.
  const box = (stored ?? {}) as { settings?: unknown; media?: unknown; home?: unknown }
  const settings = resolveSiteSettings(preview && box.home ? stored : (box.settings ?? null))
  return {
    settings,
    offers: Array.isArray(offers) ? offers : [],
    media: readMedia(box.media),
    designs: readDesigns(designMeta),
    preview,
    proClosed: proClosedFrom(plans),
  }
}

/** Each design's New badge day from admin (KV site:designs, build roadmap Part 7); anything malformed is left out. */
export type DesignMeta = Record<string, { newUntil: string | null }>
function readDesigns(v: unknown): DesignMeta {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: DesignMeta = {}
  for (const [id, m] of Object.entries(v as Record<string, unknown>)) {
    if (!/^[a-z0-9-]{2,40}$/.test(id) || !m || typeof m !== 'object') continue
    const until = (m as { newUntil?: unknown }).newUntil
    if (until === null || (typeof until === 'string' && DAY_PATTERN.test(until)))
      out[id] = { newUntil: until }
  }
  return out
}

/** Whether a design shows its New badge: admin's day when admin has set the designs, else the code's flag. */
export function isNewOnSite(designs: DesignMeta, t: { id: string; isNew: boolean }, today = todayInIndia()) {
  const meta = designs[t.id]
  return meta ? isNewDesign(meta.newUntil, today) : Object.keys(designs).length === 0 && t.isNew
}

const isInfo = (v: unknown): v is SiteMediaInfo => {
  const m = v as Partial<SiteMediaInfo> | null
  return (
    !!m &&
    typeof m.name === 'string' &&
    ['photo', 'video', 'sticker', 'logo', 'favicon'].includes(m.kind as string) &&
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
