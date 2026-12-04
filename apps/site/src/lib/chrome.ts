import {
  announcementLive,
  countdown,
  offerEnd,
  type Offer,
  type SiteMediaMap,
  type SiteSettings,
} from '@linksmyevent/content'
import { siteMediaUrl } from './media'

/**
 * What every page wears from admin's settings (golden rule 10): the uploaded logo, the small browser-tab icon
 * and the line at the top. Worked out again on every request, so the line's start and end are honoured to the
 * second; a change admin publishes shows within a minute (the settings' one-minute edge cache).
 * Anything missing or wrong means the built-in logo and icon, and no line.
 */
export interface SiteLogo {
  src: string
  /** The picture's own size; `logoBox` fits it into the header or footer. */
  width: number
  height: number
}
export interface SiteLine {
  text: string
  /** A page on this website or an https address (checked when admin saves and again when read); null: no link. */
  link: string | null
  linkText: string
}
export interface SiteChrome {
  logo: SiteLogo | null
  favicon: { src: string; size: number } | null
  announcement: SiteLine | null
}

export function siteChrome({
  settings,
  media = {},
  apiOrigin,
  offer = null,
  now,
}: {
  settings?: SiteSettings
  media?: SiteMediaMap
  /** The API that serves admin's pictures; without it the built-in logo and icon stay. */
  apiOrigin?: string
  /** The live offer: while its top bar shows, the line stays hidden (the offer wins). */
  offer?: Offer | null
  now: Date
}): SiteChrome {
  if (!settings) return { logo: null, favicon: null, announcement: null }
  const pick = (id: string | null, kind: 'logo' | 'favicon') => {
    const info = id ? media[id] : undefined
    return id && info && info.kind === kind && apiOrigin && info.width > 0 && info.height > 0
      ? { id, info, origin: apiOrigin }
      : null
  }
  const logo = pick(settings.brand.logo, 'logo')
  const icon = pick(settings.brand.favicon, 'favicon')
  const offerBar = Boolean(
    offer?.show.bar && countdown(new Date(offerEnd(offer)).toISOString(), now) !== null,
  )
  const a = settings.announcement
  const linked = Boolean(a.link && a.linkText.trim())
  return {
    logo: logo && {
      src: siteMediaUrl(logo.origin, logo.id, 'logo.webp'),
      width: logo.info.width,
      height: logo.info.height,
    },
    favicon: icon && { src: siteMediaUrl(icon.origin, icon.id, 'favicon.png'), size: icon.info.width },
    announcement:
      !offerBar && announcementLive(settings, now)
        ? { text: a.text.trim(), link: linked ? a.link : null, linkText: a.linkText }
        : null,
  }
}

/**
 * The size an uploaded logo is drawn at: `height` px tall, or less tall when that would make it wider than
 * `maxWidth` (so a wide logo never pushes the header's buttons off a phone). Its shape never changes, and the
 * numbers go on the `<img>`, so the page does not jump when it loads.
 */
export function logoBox(logo: { width: number; height: number }, height: number, maxWidth: number) {
  const ratio = logo.width / logo.height
  const width = Math.round(height * ratio)
  return width <= maxWidth ? { width, height } : { width: maxWidth, height: Math.round(maxWidth / ratio) }
}
