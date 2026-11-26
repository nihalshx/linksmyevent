/**
 * Google Maps link rules (docs/02-data-model.md, "Resolving Google Maps links").
 * Pure functions only: the API does the one-hop redirect fetch and then calls parseMapsUrl.
 */

const GOOGLE_HOST = /^(www\.)?google\.(com|co\.in|co\.uk|com\.au|ae|ca|de|fr|sg|lk|com\.np|com\.bd)$/
const MAPS_SUBDOMAIN = /^maps\.google\.(com|co\.in|co\.uk|com\.au|ae|ca|de|fr|sg|lk|com\.np|com\.bd)$/

/** True for links couples get from "Share" in Google Maps. Indian links are often google.co.in. */
export function isGoogleMapsUrl(value: string): boolean {
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    return false
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false
  const host = url.hostname.toLowerCase()
  if (host === 'maps.app.goo.gl') return true
  if (host === 'goo.gl') return url.pathname.startsWith('/maps')
  if (MAPS_SUBDOMAIN.test(host)) return true
  if (GOOGLE_HOST.test(host)) return url.pathname.startsWith('/maps')
  return false
}

/** Short links have to be followed once (by the API) before they can be parsed. */
export function isShortMapsUrl(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase()
    return host === 'maps.app.goo.gl' || host === 'goo.gl'
  } catch {
    return false
  }
}

export interface ParsedPlace {
  lat?: number
  lng?: number
  label?: string
}

const LAT_LNG = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/

function validLatLng(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
}

function decodeLabel(raw: string): string | undefined {
  try {
    const label = decodeURIComponent(raw.replace(/\+/g, ' ')).trim()
    return label.length > 0 && label.length <= 200 ? label : undefined
  } catch {
    return undefined
  }
}

/**
 * Pull a place out of a full Google Maps URL. Returns null when nothing useful is found;
 * the template then still shows "Get directions" with the original link (never block saving).
 */
export function parseMapsUrl(value: string): ParsedPlace | null {
  if (!isGoogleMapsUrl(value) || isShortMapsUrl(value)) return null
  const url = new URL(value)
  const out: ParsedPlace = {}

  // /maps/place/<name>/... gives the label
  const place = url.pathname.match(/\/maps\/place\/([^/]+)/)
  if (place?.[1]) out.label = decodeLabel(place[1])

  // !3d<lat>!4d<lng> is the exact pin; @lat,lng is only the map centre, so prefer the pin.
  const pin = value.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
  const centre = url.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
  const coords = pin ?? centre
  if (coords) {
    const lat = Number(coords[1])
    const lng = Number(coords[2])
    if (validLatLng(lat, lng)) Object.assign(out, { lat, lng })
  }

  // ?q=, ?query=, ?destination=, ?ll= may hold "lat,lng" or text
  if (out.lat === undefined) {
    for (const key of ['q', 'query', 'destination', 'll']) {
      const raw = url.searchParams.get(key)
      if (!raw) continue
      const m = raw.match(LAT_LNG)
      if (m && validLatLng(Number(m[1]), Number(m[2]))) {
        Object.assign(out, { lat: Number(m[1]), lng: Number(m[2]) })
        break
      }
      if (!out.label) out.label = decodeLabel(raw)
    }
  }

  return out.lat !== undefined || out.label ? out : null
}

interface PlaceLike {
  venueName: string
  address?: string | undefined
  mapsUrl?: string | undefined
  mapPlace?: { lat: number; lng: number; label?: string | undefined } | undefined
}

/** "Get directions" link for a function. Works even when nothing could be parsed. */
export function directionsUrl(fn: PlaceLike): string {
  if (fn.mapPlace) {
    return `https://www.google.com/maps/dir/?api=1&destination=${fn.mapPlace.lat},${fn.mapPlace.lng}`
  }
  if (fn.mapsUrl) return fn.mapsUrl
  const text = [fn.venueName, fn.address].filter(Boolean).join(', ')
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(text)}`
}

/** The q= value for the Maps Embed API, or null when we have nothing reliable to show. */
export function embedQuery(fn: PlaceLike): string | null {
  if (fn.mapPlace) return `${fn.mapPlace.lat},${fn.mapPlace.lng}`
  if (fn.address) return [fn.venueName, fn.address].join(', ')
  return null
}
