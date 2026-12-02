/**
 * Page stats (build roadmap Part 5, board PageStats): every guest page view becomes one Analytics Engine
 * data point: the event, where the visit came from, and a visitor hash that changes every day. No cookies,
 * no names, and the IP address is never stored: it only goes into the hash, with a random salt kept in KV
 * for two days and then thrown away.
 */
export type VisitSource = 'whatsapp' | 'instagram' | 'facebook' | 'other' | 'direct'

const ROBOTS =
  /bot|crawl|spider|preview|WhatsApp|facebookexternalhit|Slackbot|TelegramBot|Discordbot|Twitterbot|LinkedInBot|Googlebot/i

/** Link previews (WhatsApp, Facebook…) and robots are not guests. */
export const isRobot = (ua: string) => !ua || ROBOTS.test(ua)

export function visitSource(url: URL, headers: Headers): VisitSource {
  const referer = headers.get('referer') ?? ''
  const ua = headers.get('user-agent') ?? ''
  if (url.searchParams.get('s') === 'wa' || referer.startsWith('android-app://com.whatsapp'))
    return 'whatsapp'
  if (/Instagram/.test(ua)) return 'instagram'
  if (/FBAN|FBAV/.test(ua)) return 'facebook'
  try {
    if (referer && new URL(referer).host !== url.host) return 'other'
  } catch {
    // not an address: count as direct
  }
  return 'direct'
}

const toHex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

/** Salts this Worker already knows, by day: one KV read per day, not one per visit. */
const knownSalts = new Map<string, string>()

/** Today's random salt, made by the first visit of the day and gone after two days. */
export async function dailySalt(kv: KVNamespace, day: string): Promise<string> {
  const remembered = knownSalts.get(day)
  if (remembered) return remembered
  const key = `stats:salt:${day}`
  let salt = await kv.get(key)
  if (!salt) {
    salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer)
    await kv.put(key, salt, { expirationTtl: 172_800 })
  }
  knownSalts.clear() // only today's is needed
  knownSalts.set(day, salt)
  return salt
}

/** The same phone on the same day gives the same 16 characters; nothing leads back to the phone. */
export async function visitorHash(salt: string, ip: string, ua: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${ip}|${ua}`))
  return toHex(digest).slice(0, 16)
}

/** One data point for a guest's page view; robots are skipped. */
export async function countVisit(
  env: { KV: KVNamespace; VISITS?: AnalyticsEngineDataset },
  eventId: string,
  request: Request,
): Promise<void> {
  if (!env.VISITS) return
  const ua = request.headers.get('user-agent') ?? ''
  if (isRobot(ua)) return
  if (request.headers.get('sec-purpose')?.includes('prefetch')) return
  const salt = await dailySalt(env.KV, new Date().toISOString().slice(0, 10))
  const visitor = await visitorHash(salt, request.headers.get('cf-connecting-ip') ?? '', ua)
  env.VISITS.writeDataPoint({
    indexes: [eventId],
    blobs: [visitSource(new URL(request.url), request.headers), visitor],
    doubles: [1],
  })
}
