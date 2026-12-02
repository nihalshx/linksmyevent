/**
 * Short-lived signed links for draft photos in the editor preview. The preview runs in a
 * sandboxed frame that can't send the session cookie, so photos there use a link that proves
 * the API made it (HMAC-SHA256) and stops working after an hour.
 */
const enc = new TextEncoder()

async function key(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    enc.encode(`media:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

const toHex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function signMedia(secret: string, eventId: string, mediaId: string, exp: number) {
  return toHex(
    await crypto.subtle.sign('HMAC', await key(secret), enc.encode(`${eventId}/${mediaId}/${exp}`)),
  )
}

export async function verifyMedia(
  secret: string,
  eventId: string,
  mediaId: string,
  exp: number,
  sig: string,
) {
  if (!Number.isFinite(exp) || exp < Date.now() / 1000 || !/^[0-9a-f]{64}$/.test(sig)) return false
  const bytes = new Uint8Array(sig.match(/../g)!.map((h) => parseInt(h, 16)))
  return crypto.subtle.verify('HMAC', await key(secret), bytes, enc.encode(`${eventId}/${mediaId}/${exp}`))
}

/** Expiry rounded up to the next hour + 1, so the same preview gets the same links (cacheable). */
export const previewExpiry = (now = Date.now()) => (Math.floor(now / 3_600_000) + 2) * 3600

/**
 * Private preview links for a design version in review (admin → Designs → Review). The page server shows
 * the version only when the API confirms the link (spec 2026-11-29-studio-upload); a separate key from media.
 */
async function previewKey(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    enc.encode(`design-preview:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

export async function signPreview(secret: string, slug: string, version: string, exp: number) {
  return toHex(
    await crypto.subtle.sign('HMAC', await previewKey(secret), enc.encode(`${slug}@${version}/${exp}`)),
  )
}

export async function verifyPreview(secret: string, slug: string, version: string, exp: number, sig: string) {
  if (!Number.isFinite(exp) || exp < Date.now() / 1000 || !/^[0-9a-f]{64}$/.test(sig)) return false
  const bytes = new Uint8Array(sig.match(/../g)!.map((h) => parseInt(h, 16)))
  return crypto.subtle.verify(
    'HMAC',
    await previewKey(secret),
    bytes,
    enc.encode(`${slug}@${version}/${exp}`),
  )
}

/**
 * Try first (plan 2026-12-02-try-first): a signed-out visitor passes Turnstile once and gets a pass for
 * 30 minutes, so the live preview can redraw as they type without a new check each time.
 */
export const MAKE_PASS_SECONDS = 1800

async function makeKey(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    enc.encode(`make-pass:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

/** "<exp>.<hmac>", good until `exp` (seconds). */
export async function makePass(secret: string, exp: number) {
  return `${exp}.${toHex(await crypto.subtle.sign('HMAC', await makeKey(secret), enc.encode(`make/${exp}`)))}`
}

export async function verifyMakePass(secret: string, pass: string, now = Date.now()) {
  const m = /^(\d{1,12})\.([0-9a-f]{64})$/.exec(pass)
  if (!m) return false
  const exp = Number(m[1])
  if (exp < now / 1000) return false
  const bytes = new Uint8Array(m[2]!.match(/../g)!.map((h) => parseInt(h, 16)))
  return crypto.subtle.verify('HMAC', await makeKey(secret), bytes, enc.encode(`make/${exp}`))
}
