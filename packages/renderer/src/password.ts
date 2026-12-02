/**
 * The page password (build roadmap Part 5, board GuestPassword). Stored only as a PBKDF2-SHA256 hash,
 * outside the page's content, so designs never see it. Guests type it once per phone: a cookie signed
 * with the stored hash lets them back in, and changing the password ends every old cookie.
 */
/**
 * PBKDF2 rounds for new hashes. Kept low enough for a Worker's CPU limit on the free plan (10 ms); the
 * count is stored in each hash, so it can be raised later without breaking existing passwords.
 */
const ROUNDS = 10_000
const MIN_ROUNDS = 10_000
const MAX_ROUNDS = 1_000_000
const enc = new TextEncoder()

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const fromB64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const toHex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

/** Guests type "Marigold " for "marigold": spaces at the ends and capitals don't matter. */
export const normalisePassword = (p: string) => p.trim().toLowerCase()

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, rounds: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(normalisePassword(password)), 'PBKDF2', false, [
    'deriveBits',
  ])
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, key, 256),
  )
}

/** "pbkdf2" + "$" + rounds + "$" + salt + "$" + hash (base64). */
export async function hashPagePassword(password: string, rounds = ROUNDS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await derive(password, salt, rounds)
  return ['pbkdf2', String(rounds), toB64(salt), toB64(hash)].join('$')
}

function sameBytes(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!
  return diff === 0
}

export async function checkPagePassword(password: string, stored: string): Promise<boolean> {
  const [kind, roundsText, salt, hash] = stored.split('$')
  const rounds = Number(roundsText)
  if (
    kind !== 'pbkdf2' ||
    !Number.isInteger(rounds) ||
    rounds < MIN_ROUNDS ||
    rounds > MAX_ROUNDS ||
    !salt ||
    !hash ||
    !normalisePassword(password)
  )
    return false
  try {
    return sameBytes(await derive(password, fromB64(salt), rounds), fromB64(hash))
  } catch {
    return false
  }
}

export const passCookieName = (eventId: string) => `lme_pass_${eventId}`

async function cookieSignature(stored: string, eventId: string, exp: number) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(stored),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(`${eventId}.${exp}`)))
}

/** "<exp>.<hmac>", signed with the stored hash: a new password ends every old cookie. */
export async function makePassCookie(stored: string, eventId: string, exp: number): Promise<string> {
  return `${exp}.${await cookieSignature(stored, eventId, exp)}`
}

export async function checkPassCookie(
  stored: string,
  eventId: string,
  value: string,
  now = Date.now(),
): Promise<boolean> {
  const m = /^(\d{1,12})\.([0-9a-f]{64})$/.exec(value)
  if (!m) return false
  const exp = Number(m[1])
  if (exp < now / 1000) return false
  return sameBytes(enc.encode(await cookieSignature(stored, eventId, exp)), enc.encode(m[2]!))
}
