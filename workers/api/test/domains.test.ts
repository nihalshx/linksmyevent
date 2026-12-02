import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/** Own domain API (plan 2026-12-02-sharing-and-team, Task 4). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

/** A pretend Cloudflare: hostnames it holds, and what it answers next. */
const cf = {
  hostnames: new Map<string, { hostname: string; status: string; ssl: string }>(),
  calls: [] as { method: string; url: string }[],
  createError: null as null | { status: number; code: number },
  next: 1,
}
const cfFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input)
  const method = init?.method ?? 'GET'
  cf.calls.push({ method, url })
  const id = url.split('/custom_hostnames')[1]?.replace('/', '') ?? ''
  const ok = (h: { hostname: string; status: string; ssl: string }, cid: string) =>
    Response.json({
      success: true,
      errors: [],
      result: { id: cid, hostname: h.hostname, status: h.status, ssl: { status: h.ssl } },
    })
  const gone = () => Response.json({ success: false, errors: [{ code: 1436 }] }, { status: 404 })
  if (method === 'POST') {
    if (cf.createError)
      return Response.json(
        { success: false, errors: [{ code: cf.createError.code }] },
        { status: cf.createError.status },
      )
    const cid = `cf_${cf.next++}`
    const h = { hostname: JSON.parse(String(init?.body)).hostname, status: 'pending', ssl: 'initializing' }
    cf.hostnames.set(cid, h)
    return ok(h, cid)
  }
  const h = cf.hostnames.get(id)
  if (!h) return gone()
  if (method === 'DELETE') {
    cf.hostnames.delete(id)
    return Response.json({ success: true, errors: [], result: { id } })
  }
  return ok(h, id)
}) as typeof fetch
const goLive = (hostname: string) => {
  for (const h of cf.hostnames.values())
    if (h.hostname === hostname) Object.assign(h, { status: 'active', ssl: 'active' })
}

let api: Api
let owner: Client
let eventId: string
let workspaceId: string

async function newPage(client: Client, primary: string) {
  const body = await json(
    await client.post('/v1/events', {
      occasion: 'wedding',
      primary,
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
  )
  return body.event.id as string
}

async function member(email: string, role: 'editor' | 'viewer') {
  const client = await api.signIn(email)
  const user = (await api.db.select().from(schema.users).all()).find((u) => u.email === email)!
  await api.db.insert(schema.workspaceMembers).values({ workspaceId, userId: user.id, role })
  return client
}

const domain = (id = eventId) => `/v1/events/${id}/domain`

beforeAll(async () => {
  api = await testApi({ hostnamesFetch: cfFetch })
  owner = await api.signIn('anu@example.com')
  eventId = await newPage(owner, 'Anu')
  workspaceId = (await api.db.select().from(schema.events).all()).find((e) => e.id === eventId)!.workspaceId
})
afterAll(() => api.dispose())
beforeEach(async () => {
  api.env.CF_SAAS_TOKEN = 't'
  api.env.CF_ZONE_ID = 'zone1'
  api.env.DOMAIN_TARGET = 'pages.linksmyevent.com'
  cf.createError = null
  api.outbox.length = 0
  await api.db.update(schema.workspaces).set({ planId: 'plus' })
  await api.db.update(schema.featureFlags).set({ enabled: true })
})

describe('own domain', () => {
  it('is for Plus and Pro', async () => {
    await api.db.update(schema.workspaces).set({ planId: 'free' })
    await api.db.update(schema.featureFlags).set({ enabled: false })
    const res = await owner.put(domain(), { hostname: 'www.anuandrahul.in' })
    expect(res.status).toBe(403)
    expect((await json(res)).error).toEqual({
      code: 'plan',
      message: 'Your own domain comes with Plus and Pro.',
    })
    expect(await json(await owner.get(domain()))).toEqual({
      domain: null,
      allowed: false,
      target: 'pages.linksmyevent.com',
    })
  })

  it('says when own domains are not switched on yet', async () => {
    delete api.env.CF_SAAS_TOKEN
    const res = await owner.put(domain(), { hostname: 'www.anuandrahul.in' })
    expect(res.status).toBe(503)
    expect((await json(res)).error).toEqual({
      code: 'not_ready',
      message: 'Own domains aren’t switched on yet. Please try again later.',
    })
  })

  it('explains a bad address', async () => {
    const res = await owner.put(domain(), { hostname: 'www.linksmyevent.com' })
    expect(res.status).toBe(400)
    expect((await json(res)).error).toMatchObject({
      code: 'invalid',
      message: 'That’s our address. Type one you own.',
    })
  })

  it('adds the address with Cloudflare and waits for the record', async () => {
    const res = await owner.put(domain(), { hostname: 'AnuAndRahul.in' })
    expect(res.status).toBe(201)
    const body = await json(res)
    expect(body.domain).toEqual({
      hostname: 'www.anuandrahul.in',
      recordName: 'www',
      target: 'pages.linksmyevent.com',
      status: 'pending',
      error: null,
      checkedAt: expect.any(String),
    })
    expect(cf.calls.at(-1)).toEqual({
      method: 'POST',
      url: 'https://api.cloudflare.com/client/v4/zones/zone1/custom_hostnames',
    })
    expect(await json(await owner.get(domain()))).toMatchObject({
      allowed: true,
      domain: { status: 'pending' },
    })
  })

  it('has one already: a second address must wait until the first is removed', async () => {
    const res = await owner.put(domain(), { hostname: 'www.another.in' })
    expect(res.status).toBe(409)
    expect((await json(res)).error).toEqual({
      code: 'has_domain',
      message: 'Remove your current address first.',
    })
  })

  it('taken: another page cannot use the same address', async () => {
    const other = await api.signIn('meera@example.com')
    const otherPage = await newPage(other, 'Meera')
    await api.db.update(schema.workspaces).set({ planId: 'plus' })
    const calls = cf.calls.length
    const res = await other.put(domain(otherPage), { hostname: 'www.anuandrahul.in' })
    expect(res.status).toBe(409)
    expect((await json(res)).error).toEqual({
      code: 'taken',
      message: 'This address is already used by another page.',
    })
    expect(cf.calls.length).toBe(calls)

    cf.createError = { status: 409, code: 1406 }
    const dup = await other.put(domain(otherPage), { hostname: 'www.elsewhere.in' })
    expect(dup.status).toBe(409)
    expect((await json(dup)).error.code).toBe('taken')
  })

  it('checking while the record is missing keeps waiting', async () => {
    const body = await json(await owner.post(`${domain()}/check`))
    expect(body.domain.status).toBe('pending')
    expect(await api.kv.get('host:www.anuandrahul.in')).toBeNull()
    expect(api.outbox).toHaveLength(0)
  })

  it('one email: when live, the address routes to the page and the owner hears once', async () => {
    goLive('www.anuandrahul.in')
    const first = await json(await owner.post(`${domain()}/check`))
    expect(first.domain).toMatchObject({ status: 'active', error: null })
    expect(await api.kv.get('host:www.anuandrahul.in')).toBe(eventId)
    await owner.post(`${domain()}/check`)
    expect(api.outbox).toHaveLength(1)
    expect(api.outbox[0]).toMatchObject({
      to: 'anu@example.com',
      subject: 'Your own address is live: www.anuandrahul.in',
    })
    expect(api.outbox[0]!.text).toContain('https://www.anuandrahul.in/')
  })

  it('helpers can see it; only the owner can change it', async () => {
    const editor = await member('ravi@example.com', 'editor')
    const viewer = await member('amma@example.com', 'viewer')
    expect((await viewer.get(domain())).status).toBe(200)
    expect((await editor.put(domain(), { hostname: 'www.x.in' })).status).toBe(404)
    expect((await editor.post(`${domain()}/check`)).status).toBe(404)
    expect((await editor.del(domain())).status).toBe(404)
    expect((await viewer.del(domain())).status).toBe(404)
  })

  it('another couple cannot see or touch it', async () => {
    const stranger = await api.signIn('stranger@example.com')
    expect((await stranger.get(domain())).status).toBe(404)
    expect((await stranger.del(domain())).status).toBe(404)
  })

  it('removing takes it off Cloudflare, routing and the list', async () => {
    const res = await owner.del(domain())
    expect(res.status).toBe(200)
    expect(cf.hostnames.size).toBe(0)
    expect(await api.kv.get('host:www.anuandrahul.in')).toBeNull()
    expect((await json(await owner.get(domain()))).domain).toBeNull()
  })

  it('removing still works when Cloudflare already let it go', async () => {
    await owner.put(domain(), { hostname: 'www.anuandrahul.in' })
    cf.hostnames.clear()
    expect((await owner.del(domain())).status).toBe(200)
    expect((await json(await owner.get(domain()))).domain).toBeNull()
  })
})

describe('limits that hold even with the beta switch (final review)', () => {
  it('one own address per account', async () => {
    await owner.put(domain(), { hostname: 'www.anuandrahul.in' })
    const second = await newPage(owner, 'Anu')
    const res = await owner.put(domain(second), { hostname: 'www.engagement.in' })
    expect(res.status).toBe(409)
    expect((await json(res)).error).toEqual({
      code: 'one_per_account',
      message: 'You already use an own address on another page. Remove it there first.',
    })
    await owner.del(domain())
  })

  it('stops adding addresses when the zone is full, so Cloudflare never bills past the free ones', async () => {
    api.env.DOMAIN_CAP = '1'
    try {
      const other = await api.signIn('full-one@example.com')
      const first = await newPage(other, 'Devi')
      await api.db.update(schema.workspaces).set({ planId: 'plus' })
      expect((await other.put(domain(first), { hostname: 'www.devi.in' })).status).toBe(201)
      const late = await api.signIn('full-two@example.com')
      const page = await newPage(late, 'Uma')
      await api.db.update(schema.workspaces).set({ planId: 'plus' })
      const calls = cf.calls.length
      const res = await late.put(domain(page), { hostname: 'www.uma.in' })
      expect(res.status).toBe(503)
      expect((await json(res)).error).toEqual({
        code: 'full',
        message: 'We can’t add more own addresses right now. Write to hello@linksmyevent.com and we’ll help.',
      })
      expect(cf.calls.length).toBe(calls)
      await other.del(domain(first))
    } finally {
      delete api.env.DOMAIN_CAP
    }
  })
})
