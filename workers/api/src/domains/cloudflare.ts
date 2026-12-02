/**
 * Cloudflare for SaaS custom hostnames (build roadmap Part 6): the couple's own address, with a certificate
 * Cloudflare issues once their CNAME record points at us. Plain fetch, no SDK. The token needs
 * "SSL and Certificates: Edit" on the linksmyevent.com zone.
 */

export interface CfHostname {
  id: string
  status: string
  sslStatus: string
  /** Cloudflare's own words (for support); never shown to couples as they are. */
  errors: string[]
}

export class CfError extends Error {
  constructor(
    readonly status: number,
    readonly code: number | null,
  ) {
    super(`cloudflare_hostnames_${status}${code ? `_${code}` : ''}`)
    this.name = 'CfError'
  }
  /** Cloudflare already has this address (on our zone or another). */
  get duplicate() {
    return this.code === 1406
  }
}

interface RawHostname {
  id: string
  status?: string
  verification_errors?: string[]
  ssl?: { status?: string; validation_errors?: { message?: string }[] }
}

const shape = (r: RawHostname): CfHostname => ({
  id: r.id,
  status: r.status ?? 'pending',
  sslStatus: r.ssl?.status ?? 'pending',
  errors: [
    ...(r.verification_errors ?? []),
    ...(r.ssl?.validation_errors ?? []).map((e) => e.message ?? '').filter(Boolean),
  ],
})

export function hostnamesClient({
  zoneId,
  token,
  fetch,
}: {
  zoneId: string
  token: string
  fetch: typeof globalThis.fetch
}) {
  const base = `https://api.cloudflare.com/client/v4/zones/${zoneId}/custom_hostnames`
  const call = async (path: string, init: { method: string; body?: unknown }) => {
    const res = await fetch(`${base}${path}`, {
      method: init.method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
    const body = (await res.json().catch(() => ({}))) as {
      success?: boolean
      errors?: { code?: number }[]
      result?: RawHostname
    }
    if (!res.ok || body.success === false) throw new CfError(res.status, body.errors?.[0]?.code ?? null)
    return body.result as RawHostname
  }
  const missing = (e: unknown) => e instanceof CfError && e.status === 404

  return {
    async create(hostname: string) {
      return shape(
        await call('', {
          method: 'POST',
          body: { hostname, ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } } },
        }),
      )
    },
    async get(id: string): Promise<CfHostname | null> {
      try {
        return shape(await call(`/${id}`, { method: 'GET' }))
      } catch (e) {
        if (missing(e)) return null
        throw e
      }
    },
    /** Also deletes its certificate. Already gone counts as done. */
    async remove(id: string) {
      try {
        await call(`/${id}`, { method: 'DELETE' })
      } catch (e) {
        if (!missing(e)) throw e
      }
    },
  }
}

export type HostnamesClient = ReturnType<typeof hostnamesClient>

const DAY = 86_400_000

/** What the couple sees: live, waiting for their record (up to a day), or needs help, in plain words. */
export function domainState(
  h: CfHostname | null,
  createdAt: string | Date,
  now: number,
): { status: 'pending' | 'active' | 'failed'; error: string | null } {
  if (!h)
    return { status: 'failed', error: 'Cloudflare no longer has this address. Remove it and add it again.' }
  if (h.status === 'active' && h.sslStatus === 'active') return { status: 'active', error: null }
  if (h.status === 'blocked' || h.status === 'moved')
    return {
      status: 'failed',
      error: 'This address was stopped. Write to hello@linksmyevent.com and we’ll look at it with you.',
    }
  if (h.sslStatus.endsWith('_timed_out'))
    return { status: 'failed', error: 'The secure lock timed out. Remove this address and add it again.' }
  if (now - new Date(createdAt).getTime() > DAY)
    return { status: 'failed', error: 'We can’t see the record yet. Check it matches exactly.' }
  return { status: 'pending', error: null }
}
