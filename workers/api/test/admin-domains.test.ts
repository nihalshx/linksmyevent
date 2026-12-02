import { createDb, insertDomain, schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { APP, staffClient, testApi } from './helpers'

/** Admin Domains (plan 2026-12-02-sharing-and-team, Task 6). */

type Api = Awaited<ReturnType<typeof testApi>>
const json = async (res: Response) => (await res.json()) as any

const removed: string[] = []
const cfFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const id = String(input).split('/').pop()!
  if (init?.method === 'DELETE') {
    removed.push(id)
    return Response.json({ success: true, errors: [], result: { id } })
  }
  return Response.json({
    success: true,
    errors: [],
    result: { id, status: 'active', ssl: { status: 'active' } },
  })
}) as typeof fetch

let api: Api
let support: Awaited<ReturnType<typeof staffClient>>
let waitingId: string
let eventId: string

beforeAll(async () => {
  api = await testApi({ hostnamesFetch: cfFetch })
  api.env.CF_SAAS_TOKEN = 't'
  api.env.CF_ZONE_ID = 'zone1'
  const owner = await api.signIn('anu@example.com')
  const ids: string[] = []
  for (const primary of ['Anu', 'Meera']) {
    const res = await owner.post('/v1/events', { occasion: 'wedding', primary, mainDate: '2027-02-14' })
    ids.push((await json(res)).event.id)
  }
  eventId = ids[0]!
  const db = createDb(api.env.DB)
  waitingId = (
    await insertDomain(db, { eventId: ids[0]!, hostname: 'www.anuandrahul.in', cfHostnameId: 'cf_a' })
  ).id
  await insertDomain(db, { eventId: ids[1]!, hostname: 'www.meera.in', cfHostnameId: 'cf_m' })
  support = await staffClient(api, 'support@linksmyevent.com', 'support')
})
afterAll(() => api.dispose())

describe('admin Domains', () => {
  it('is for support and super admins', async () => {
    const designer = await staffClient(api, 'designer@linksmyevent.com', 'designer')
    expect((await designer.get('/v1/admin/domains')).status).toBe(403)
    expect((await designer.post(`/v1/admin/domains/${waitingId}/check`)).status).toBe(403)
  })

  it('lists every address with its page and counts', async () => {
    const body = await json(await support.get('/v1/admin/domains'))
    expect(body.counts).toEqual({ active: 0, pending: 2, failed: 0 })
    expect(body.domains).toHaveLength(2)
    expect(body.domains[0]).toMatchObject({
      id: waitingId,
      hostname: 'www.anuandrahul.in',
      status: 'pending',
      error: null,
      checkedAt: null,
      event: { id: eventId, title: expect.any(String), slug: expect.any(String) },
    })
  })

  it('checks again, and writes it down', async () => {
    const res = await support.post(`/v1/admin/domains/${waitingId}/check`)
    expect(res.status).toBe(200)
    expect((await json(res)).domain).toMatchObject({ status: 'active' })
    expect(await api.kv.get('host:www.anuandrahul.in')).toBe(eventId)
    const audit = await api.db.select().from(schema.auditLog).all()
    expect(audit.at(-1)).toMatchObject({ action: 'domain.check', targetType: 'domain', targetId: waitingId })
  })

  it('removes an address everywhere, and writes it down', async () => {
    const res = await support.del(`/v1/admin/domains/${waitingId}`)
    expect(res.status).toBe(200)
    expect(removed).toEqual(['cf_a'])
    expect(await api.kv.get('host:www.anuandrahul.in')).toBeNull()
    expect((await json(await support.get('/v1/admin/domains'))).domains).toHaveLength(1)
    const audit = await api.db.select().from(schema.auditLog).all()
    expect(audit.at(-1)).toMatchObject({ action: 'domain.remove', targetId: waitingId })
    expect((await support.post(`/v1/admin/domains/${waitingId}/check`)).status).toBe(404)
  })

  it('only takes changes from the admin panel', async () => {
    expect((await support.with({}, APP).del(`/v1/admin/domains/x`)).status).toBe(403)
  })
})
