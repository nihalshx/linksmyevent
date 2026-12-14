import { liveOffer, type Offer, type SiteMediaMap, type SiteSettings } from '@linksmyevent/content'
import { env } from 'cloudflare:workers'
import { loadSettings, type SiteKv } from './settings'

/**
 * What a page rendered on request hands to the Base layout so it wears admin's logo, small icon, top line and
 * live offer (golden rule 10). A preview link is never cached and never shown to Google.
 */
export interface LivePage {
  settings: SiteSettings
  media: SiteMediaMap
  offer: Offer | null
  apiOrigin: string | undefined
  noindex: boolean
  proClosed: boolean
}

export async function livePage(astro: { url: URL; response: { headers: Headers } }): Promise<LivePage> {
  const { settings, offers, media, preview, proClosed } = await loadSettings(
    env.SITE_KV as SiteKv | undefined,
    astro.url,
  )
  if (preview) astro.response.headers.set('Cache-Control', 'no-store')
  return {
    settings,
    media,
    offer: liveOffer(offers, new Date()),
    apiOrigin: env.API_ORIGIN as string | undefined,
    noindex: preview,
    proClosed,
  }
}
