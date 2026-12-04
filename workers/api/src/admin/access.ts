/**
 * Cloudflare Access in front of admin.linksmyevent.com (phase 1 task 1.20). Access signs every
 * request with a JWT (Cf-Access-Jwt-Assertion); the admin site's Worker passes it on to the API,
 * which checks the signature against the team's public keys, the audience and the expiry.
 */
interface Jwk {
  kid: string
  kty: string
  n: string
  e: string
  alg?: string
}

const keyCache = new Map<string, { keys: Map<string, CryptoKey>; at: number }>()

function b64url(text: string): Uint8Array {
  const pad = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4)
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0))
}

async function teamKeys(teamDomain: string, fetcher: typeof fetch): Promise<Map<string, CryptoKey>> {
  const cached = keyCache.get(teamDomain)
  if (cached && Date.now() - cached.at < 60 * 60 * 1000) return cached.keys
  const res = await fetcher(`https://${teamDomain}/cdn-cgi/access/certs`)
  if (!res.ok) throw new Error('access_certs_unavailable')
  const { keys } = (await res.json()) as { keys: Jwk[] }
  const map = new Map<string, CryptoKey>()
  for (const jwk of keys.filter((k) => k.kty === 'RSA')) {
    map.set(
      jwk.kid,
      await crypto.subtle.importKey(
        'jwk',
        { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      ),
    )
  }
  keyCache.set(teamDomain, { keys: map, at: Date.now() })
  return map
}

/**
 * TEMPORARY (owner, 4 Dec 2026): the staging test door, so the admin panel can be tested on staging by
 * machine. One named Cloudflare Access pass counts as one test email. That account must still be on the
 * staff list and pass 2-step login. Staging only; remove after the check (docs/status.md).
 */
export interface AccessTestDoor {
  clientId: string
  email: string
}

export function accessTestDoor(env: {
  ENVIRONMENT: string
  ACCESS_TEST_CLIENT_ID?: string
  ACCESS_TEST_EMAIL?: string
}): AccessTestDoor | undefined {
  if (env.ENVIRONMENT !== 'staging' || !env.ACCESS_TEST_CLIENT_ID || !env.ACCESS_TEST_EMAIL) return undefined
  return { clientId: env.ACCESS_TEST_CLIENT_ID, email: env.ACCESS_TEST_EMAIL.toLowerCase() }
}

export interface AccessIdentity {
  email: string
}

/** Returns the signed-in Access identity, or null if the token is missing or not valid. */
export async function verifyAccessJwt(
  token: string | undefined,
  opts: {
    teamDomain: string
    audience: string
    now?: number
    fetcher?: typeof fetch
    testDoor?: AccessTestDoor
  },
): Promise<AccessIdentity | null> {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const header = JSON.parse(new TextDecoder().decode(b64url(parts[0]!))) as { alg: string; kid: string }
    const claims = JSON.parse(new TextDecoder().decode(b64url(parts[1]!))) as {
      aud: string | string[]
      exp: number
      nbf?: number
      email?: string
      iss?: string
      common_name?: string
    }
    if (header.alg !== 'RS256') return null
    const key = (await teamKeys(opts.teamDomain, opts.fetcher ?? fetch)).get(header.kid)
    if (!key) return null
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      b64url(parts[2]!),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    )
    if (!ok) return null
    const now = (opts.now ?? Date.now()) / 1000
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
    if (!aud.includes(opts.audience) || claims.exp < now || (claims.nbf && claims.nbf > now + 60)) return null
    if (claims.iss && claims.iss !== `https://${opts.teamDomain}`) return null
    if (claims.email) return { email: claims.email.toLowerCase() }
    // TEMPORARY test door: a pass (service token) has no email, only its own ID.
    const door = opts.testDoor
    return door && claims.common_name === door.clientId ? { email: door.email } : null
  } catch {
    return null
  }
}

/** Test helper: forget cached keys. */
export function clearAccessKeys() {
  keyCache.clear()
}
