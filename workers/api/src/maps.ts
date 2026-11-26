import { isGoogleMapsUrl, isShortMapsUrl, parseMapsUrl } from '@linksmyevent/content'

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>

export interface MapsResult {
  mapsUrl: string
  mapPlace: { lat: number; lng: number; label?: string } | null
  message: string
}

/**
 * Turn a pasted Google Maps link into a pin (docs/02-data-model.md "Resolving Google Maps links",
 * docs/00-verification.md S5). Only Google hosts are fetched, one hop, no redirects followed by
 * fetch itself, and the final address is checked again before it is read. Never blocks saving.
 */
export async function resolveMapsLink(url: string, fetcher: Fetcher = fetch): Promise<MapsResult | null> {
  const mapsUrl = url.trim()
  if (!isGoogleMapsUrl(mapsUrl)) return null
  let finalUrl = mapsUrl
  if (isShortMapsUrl(mapsUrl)) {
    try {
      const res = await fetcher(mapsUrl, {
        redirect: 'manual',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LinksmyeventBot/1.0)' },
      })
      const location = res.headers.get('location')
      if (location) {
        let next = new URL(location, mapsUrl).toString()
        // Google sometimes sends visitors to a consent page that carries the real link in ?continue=
        const u = new URL(next)
        if (u.hostname === 'consent.google.com' && u.searchParams.get('continue'))
          next = u.searchParams.get('continue')!
        if (isGoogleMapsUrl(next)) finalUrl = next
      }
    } catch {
      /* offline or blocked: fall back to the pasted link */
    }
  }
  const place = parseMapsUrl(finalUrl)
  if (place?.lat !== undefined && place.lng !== undefined) {
    return {
      mapsUrl,
      mapPlace: { lat: place.lat, lng: place.lng, ...(place.label ? { label: place.label } : {}) },
      message: 'Map and directions added',
    }
  }
  return { mapsUrl, mapPlace: null, message: 'We’ll show a Get directions button' }
}
