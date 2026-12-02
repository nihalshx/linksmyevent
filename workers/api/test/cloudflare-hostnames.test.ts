import { describe, expect, it } from 'vitest'
import { CfError, domainState, hostnamesClient, type CfHostname } from '../src/domains/cloudflare'

/** Cloudflare for SaaS custom hostnames (plan 2026-12-02-sharing-and-team, Task 3). */

interface Call {
  url: string
  method: string
  auth: string | null
  body: unknown
}

function fakeFetch(answer: (call: Call) => Response) {
  const calls: Call[] = []
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = {
      url: String(input),
      method: init?.method ?? 'GET',
      auth: new Headers(init?.headers).get('authorization'),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    }
    calls.push(call)
    return answer(call)
  }) as typeof globalThis.fetch
  return { calls, fetch }
}

const BASE = 'https://api.cloudflare.com/client/v4/zones/zone1/custom_hostnames'
const cfResult = (result: unknown, status = 200) =>
  Response.json({ success: true, errors: [], result }, { status })

describe('hostnamesClient', () => {
  it('creates a hostname with an HTTP-checked certificate', async () => {
    const f = fakeFetch(() =>
      cfResult({
        id: 'cf_1',
        hostname: 'www.anuandrahul.in',
        status: 'pending',
        verification_errors: ['custom hostname does not CNAME to this zone.'],
        ssl: { status: 'initializing', validation_errors: [{ message: 'not yet' }] },
      }),
    )
    const client = hostnamesClient({ zoneId: 'zone1', token: 't', fetch: f.fetch })
    const h = await client.create('www.anuandrahul.in')
    expect(f.calls[0]).toEqual({
      url: BASE,
      method: 'POST',
      auth: 'Bearer t',
      body: {
        hostname: 'www.anuandrahul.in',
        ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } },
      },
    })
    expect(h).toEqual({
      id: 'cf_1',
      status: 'pending',
      sslStatus: 'initializing',
      errors: ['custom hostname does not CNAME to this zone.', 'not yet'],
    })
  })

  it('reads one hostname, and gives null when Cloudflare no longer has it', async () => {
    const f = fakeFetch((c) =>
      c.url.endsWith('/cf_1')
        ? cfResult({ id: 'cf_1', status: 'active', ssl: { status: 'active' } })
        : Response.json({ success: false, errors: [{ code: 1436, message: 'not found' }] }, { status: 404 }),
    )
    const client = hostnamesClient({ zoneId: 'zone1', token: 't', fetch: f.fetch })
    expect(await client.get('cf_1')).toEqual({
      id: 'cf_1',
      status: 'active',
      sslStatus: 'active',
      errors: [],
    })
    expect(f.calls[0]).toMatchObject({ url: `${BASE}/cf_1`, method: 'GET', auth: 'Bearer t' })
    expect(await client.get('cf_gone')).toBeNull()
  })

  it('removes a hostname, and a missing one counts as removed', async () => {
    const f = fakeFetch((c) =>
      c.url.endsWith('/cf_1')
        ? cfResult({ id: 'cf_1' })
        : Response.json({ success: false, errors: [] }, { status: 404 }),
    )
    const client = hostnamesClient({ zoneId: 'zone1', token: 't', fetch: f.fetch })
    await client.remove('cf_1')
    await client.remove('cf_gone')
    expect(f.calls.map((c) => [c.method, c.url])).toEqual([
      ['DELETE', `${BASE}/cf_1`],
      ['DELETE', `${BASE}/cf_gone`],
    ])
  })

  it('throws CfError, and marks an address Cloudflare already has', async () => {
    const f = fakeFetch(() =>
      Response.json(
        { success: false, errors: [{ code: 1406, message: 'Duplicate custom hostname found.' }] },
        { status: 409 },
      ),
    )
    const client = hostnamesClient({ zoneId: 'zone1', token: 't', fetch: f.fetch })
    const error = await client.create('www.anuandrahul.in').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(CfError)
    expect(error).toMatchObject({ status: 409, code: 1406, duplicate: true })

    const g = fakeFetch(() => Response.json({ success: false, errors: [{ code: 10000 }] }, { status: 403 }))
    const other = await hostnamesClient({ zoneId: 'zone1', token: 't', fetch: g.fetch })
      .create('www.x.in')
      .catch((e: unknown) => e)
    expect(other).toMatchObject({ status: 403, code: 10000, duplicate: false })
  })
})

describe('domainState', () => {
  const created = '2027-01-10T10:00:00.000Z'
  const at = (hours: number) => Date.parse(created) + hours * 3_600_000
  const h = (over: Partial<CfHostname>): CfHostname => ({
    id: 'cf_1',
    status: 'pending',
    sslStatus: 'pending_validation',
    errors: [],
    ...over,
  })

  it('is live only when the address and its certificate are both active', () => {
    expect(domainState(h({ status: 'active', sslStatus: 'active' }), created, at(1))).toEqual({
      status: 'active',
      error: null,
    })
    expect(domainState(h({ status: 'active', sslStatus: 'pending_validation' }), created, at(1)).status).toBe(
      'pending',
    )
  })

  it('waits while the record may still be on its way, for up to a day', () => {
    expect(domainState(h({}), created, at(2))).toEqual({ status: 'pending', error: null })
    expect(domainState(h({}), created, at(25))).toEqual({
      status: 'failed',
      error: 'We can’t see the record yet. Check it matches exactly.',
    })
  })

  it('needs help when Cloudflare blocks it, the certificate timed out, or the address is gone', () => {
    expect(domainState(h({ status: 'blocked' }), created, at(1)).status).toBe('failed')
    expect(domainState(h({ status: 'moved' }), created, at(1)).status).toBe('failed')
    expect(domainState(h({ sslStatus: 'validation_timed_out' }), created, at(1)).status).toBe('failed')
    expect(domainState(null, created, at(1))).toEqual({
      status: 'failed',
      error: 'Cloudflare no longer has this address. Remove it and add it again.',
    })
  })
})
