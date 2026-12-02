import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/**
 * The Part 6 check (plan 2026-12-02-sharing-and-team, Task 9): a viewer can't write on any API route,
 * and an editor can't use the owner's routes. Walks every write route the app has, so a new route
 * that forgets its role check fails here.
 */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any
const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

let api: Api
let owner: Client
let viewer: Client
let editor: Client
let eventId: string

async function helper(email: string, role: 'editor' | 'viewer') {
  await owner.post(`/v1/events/${eventId}/helpers`, { email, role })
  const mail = api.outbox.filter((m) => m.to === email && m.text.includes('/account/join?t=')).at(-1)!
  const token = mail.text.match(/\/account\/join\?t=([A-Za-z0-9_-]+)/)![1]
  const client = await api.signIn(email)
  expect((await client.post('/v1/invites/accept', { token })).status).toBe(200)
  return client
}

/** Everything a write could change, to compare before and after. */
async function state() {
  const [events, guests, members, media, invites, domains] = await Promise.all([
    api.db.select().from(schema.events).all(),
    api.db.select().from(schema.guests).all(),
    api.db.select().from(schema.workspaceMembers).all(),
    api.db.select().from(schema.media).all(),
    api.db.select().from(schema.invites).all(),
    api.db.select().from(schema.domains).all(),
  ])
  const e = events.find((x) => x.id === eventId)!
  return {
    draft: JSON.stringify(e.draftContent),
    status: e.status,
    slug: e.slug,
    password: e.passwordHash,
    guests: guests.length,
    members: members.map((m) => `${m.userId}:${m.role}`).sort(),
    media: media.length,
    invites: invites.length,
    domains: domains.length,
  }
}

function writeRoutes() {
  const seen = new Set<string>()
  return api.app.routes
    .filter((r) => WRITES.has(r.method) && r.path.startsWith('/v1/events/:id'))
    .filter((r) => {
      const key = `${r.method} ${r.path}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

function call(client: Client, method: string, path: string) {
  const url = path.replace(':id', eventId).replace(/:[A-Za-z]+(\{[^}]*\})?/g, 'x_test')
  if (method === 'POST') return client.post(url, {})
  if (method === 'PUT') return client.put(url, {})
  if (method === 'PATCH') return client.patch(url, {})
  return client.del(url)
}

beforeAll(async () => {
  api = await testApi()
  owner = await api.signIn('anu@example.com')
  const res = await owner.post('/v1/events', {
    occasion: 'wedding',
    primary: 'Anu',
    secondary: 'Rahul',
    mainDate: '2027-02-14',
  })
  eventId = (await json(res)).event.id
  await owner.post(`/v1/events/${eventId}/guests`, { name: 'Lakshmi', phone: '+919900000001' })
  viewer = await helper('amma@example.com', 'viewer')
  editor = await helper('ravi@example.com', 'editor')
})
afterAll(() => api.dispose())

describe('a viewer can’t write anywhere', () => {
  it('finds the write routes (so the walk is real)', () => {
    const names = writeRoutes().map((r) => `${r.method} ${r.path}`)
    expect(names.length).toBeGreaterThan(15)
    for (const expected of [
      'PUT /v1/events/:id/content',
      'POST /v1/events/:id/guests',
      'DELETE /v1/events/:id/domain',
      'POST /v1/events/:id/helpers',
      'PUT /v1/events/:id/password',
    ])
      expect(names).toContain(expected)
    expect(names.some((n) => n.includes('/media'))).toBe(true)
  })

  it('every write route refuses a viewer and changes nothing', async () => {
    const before = await state()
    const allowed: string[] = []
    for (const r of writeRoutes()) {
      const res = await call(viewer, r.method, r.path)
      if (res.status !== 403 && res.status !== 404) allowed.push(`${r.method} ${r.path} → ${res.status}`)
    }
    expect(allowed).toEqual([])
    expect(await state()).toEqual(before)
  })
})

describe('an editor can’t use the owner’s routes', () => {
  it('password, own domain and helpers are the owner’s', async () => {
    const before = await state()
    const ownerOnly = writeRoutes().filter(
      (r) => r.path.includes('/password') || r.path.includes('/domain') || r.path.includes('/helpers'),
    )
    expect(ownerOnly.length).toBeGreaterThanOrEqual(7)
    const allowed: string[] = []
    for (const r of ownerOnly) {
      const res = await call(editor, r.method, r.path)
      if (res.status !== 403 && res.status !== 404) allowed.push(`${r.method} ${r.path} → ${res.status}`)
    }
    expect(allowed).toEqual([])
    expect(await state()).toEqual(before)
  })
})
