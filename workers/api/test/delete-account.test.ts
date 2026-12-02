import { insertDomain, schema } from '@linksmyevent/db'
import { kvKeys } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { handleExportBatch, type ExportMessage } from '../src/data/export'
import { testApi } from './helpers'

/** Delete my account (plan 2026-12-02-admin-support-and-data, Task 7): nothing is left but counts. */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

/** A pretend Cloudflare for SaaS: the hostnames it holds and every call it got. */
const cf = {
  hostnames: new Map<string, string>(),
  calls: [] as { method: string; url: string }[],
  down: false,
}
const cfFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input)
  const method = init?.method ?? 'GET'
  cf.calls.push({ method, url })
  if (cf.down) return Response.json({ success: false, errors: [{ code: 1000 }] }, { status: 500 })
  const id = url.split('/custom_hostnames/')[1] ?? ''
  if (!cf.hostnames.has(id))
    return Response.json({ success: false, errors: [{ code: 1436 }] }, { status: 404 })
  if (method === 'DELETE') cf.hostnames.delete(id)
  return Response.json({ success: true, errors: [], result: { id } })
}) as typeof fetch

let api: Api
const sent: ExportMessage[] = []

const users = () => api.db.select().from(schema.users).all()
const userId = async (email: string) => (await users()).find((u) => u.email === email)!.id
const eventsOf = async (workspaceId: string) =>
  (await api.db.select().from(schema.events).all()).filter((e) => e.workspaceId === workspaceId)

async function newPage(client: Client, primary: string, secondary: string) {
  const created = await json(
    await client.post('/v1/events', { occasion: 'wedding', primary, secondary, mainDate: '2027-02-14' }),
  )
  const content = created.event.content
  content.functions = [
    {
      id: 'fn_wedding0001',
      name: 'Wedding',
      startsAt: '2027-02-14T10:30:00+05:30',
      venueName: 'Bolgatty Palace',
      rsvpEnabled: true,
    },
  ]
  const saved = await client.put(`/v1/events/${created.event.id}/content`, { content })
  if (saved.status !== 200) throw new Error('content not saved')
  const row = (await api.db.select().from(schema.events).all()).find((e) => e.id === created.event.id)!
  return row
}

async function reply(eventId: string, name: string, phone: string) {
  const id = `rsv_${Math.random().toString(36).slice(2, 14)}`
  await api.db.insert(schema.rsvps).values({ id, eventId, name, phone, attending: 'yes', guestCount: 2 })
  await api.db
    .insert(schema.rsvpFunctionAnswers)
    .values({ rsvpId: id, functionId: 'fn_wedding0001', attending: true, count: 2 })
}

async function photo(workspaceId: string, eventId: string, id: string, uploadedBy?: string) {
  const r2Key = `media/${workspaceId}/${eventId}/${id}`
  await api.db.insert(schema.media).values({
    id,
    workspaceId,
    eventId,
    r2Key,
    width: 1600,
    height: 1067,
    bytes: 4,
    mime: 'image/webp',
    uploadedBy,
  })
  for (const size of [400, 800, 1600]) await api.r2.put(`${r2Key}/${size}.webp`, new Uint8Array([size % 7]))
}

/** Every row of every table, as text (the audit log keeps ids on purpose). */
async function everyRow() {
  const tables = await api.d1
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT IN ('audit_log', 'd1_migrations')",
    )
    .all<{ name: string }>()
  const out: Record<string, string> = {}
  for (const { name } of tables.results)
    out[name] = JSON.stringify((await api.d1.prepare(`SELECT * FROM "${name}"`).all()).results)
  return out
}

async function everyKv() {
  const out: string[] = []
  let cursor: string | undefined
  do {
    const page = await api.kv.list({ cursor })
    for (const k of page.keys) out.push(`${k.name} => ${(await api.kv.get(k.name)) ?? ''}`)
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  return out
}

async function r2Keys(prefix: string) {
  return (await api.r2.list({ prefix })).objects.map((o) => o.key)
}

beforeAll(async () => {
  api = await testApi({ hostnamesFetch: cfFetch })
  api.env.CF_SAAS_TOKEN = 't'
  api.env.CF_ZONE_ID = 'zone1'
  api.env.EXPORTS = { send: async (m: ExportMessage) => void sent.push(m) } as unknown as Queue<ExportMessage>
})
afterAll(() => api.dispose())

describe('POST /v1/me/delete', () => {
  // Anu (who deletes) and Ravi (another couple, whose page Anu helps with).
  let anu: Client
  let ravi: Client
  let helper: Client
  let anuId: string
  let anuSpace: string
  let raviSpace: string
  let pageA: Awaited<ReturnType<typeof newPage>>
  let pageB: Awaited<ReturnType<typeof newPage>>
  let raviPage: Awaited<ReturnType<typeof newPage>>
  let preparing: string

  beforeAll(async () => {
    anu = await api.signIn('anu@example.com')
    ravi = await api.signIn('ravi@example.com')
    helper = await api.signIn('helper@example.com')
    anuId = await userId('anu@example.com')

    pageA = await newPage(anu, 'Anu', 'Rahul')
    pageB = await newPage(anu, 'Anu', 'Rahul Birthday')
    anuSpace = pageA.workspaceId
    expect((await anu.post(`/v1/events/${pageA.id}/publish`)).status).toBe(200)
    // Own domain, live.
    const dom = await insertDomain(api.db, {
      eventId: pageA.id,
      hostname: 'www.anuandrahul.in',
      cfHostnameId: 'cf_anu',
    })
    await api.d1.prepare("UPDATE domains SET status = 'active' WHERE id = ?").bind(dom.id).run()
    cf.hostnames.set('cf_anu', 'www.anuandrahul.in')
    await api.kv.put(kvKeys.host('www.anuandrahul.in'), pageA.id)
    await api.kv.put(`invite-sends:${anuSpace}:2026-12-02`, '1')

    await anu.post(`/v1/events/${pageA.id}/guests`, { name: 'അനിത', phone: '+919876543210' })
    await reply(pageA.id, 'Kiran Menon', '+919811111111')
    await photo(anuSpace, pageA.id, 'med_anuphoto001')

    // A helper on Anu's page.
    await api.db
      .insert(schema.workspaceMembers)
      .values({
        workspaceId: anuSpace,
        userId: await userId('helper@example.com'),
        role: 'editor',
        invitedBy: anuId,
      })

    // A ready download, and one still being prepared.
    const ready = await json(await anu.post('/v1/me/exports'))
    await handleExportBatch(
      {
        queue: 'q',
        messages: [{ body: { exportId: ready.export.id }, attempts: 1, ack: () => {}, retry: () => {} }],
      } as unknown as MessageBatch<ExportMessage>,
      api.env,
      { sendEmail: async () => {} },
    )
    expect(await r2Keys(`exports/${anuId}/`)).toHaveLength(1)
    preparing = (await json(await anu.post('/v1/me/exports'))).export.id

    await api.db.insert(schema.feedback).values({
      id: 'fbk_anu00000001',
      userId: anuId,
      eventId: pageA.id,
      rating: 5,
      message: 'Lovely, thank you from Anu',
      source: 'more',
    })
    await anu.post('/v1/support', { topic: 'help', message: 'Please help with my page', eventId: pageA.id })

    // Ravi's page, where Anu is a helper and added a guest and a photo.
    raviPage = await newPage(ravi, 'Ravi', 'Meera')
    raviSpace = raviPage.workspaceId
    await api.db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: raviSpace, userId: anuId, role: 'editor' })
    await api.db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: raviSpace, userId: await userId('helper@example.com'), role: 'viewer' })
    await anu.post(`/v1/events/${raviPage.id}/guests`, { name: 'Lakshmi', phone: '+919822222222' })
    await reply(raviPage.id, 'Suresh', '+919833333333')
    await photo(raviSpace, raviPage.id, 'med_raviphoto01', anuId)
    // An invite to Anu's email from yet another page.
    await api.db.insert(schema.invites).values({
      id: 'inv_toanu000001',
      workspaceId: raviSpace,
      eventId: raviPage.id,
      email: 'anu@example.com',
      role: 'viewer',
      tokenHash: 'h'.repeat(64),
      invitedBy: await userId('ravi@example.com'),
      sentAt: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
    })
    api.outbox.length = 0
  })

  it('needs the word "delete"', async () => {
    expect((await anu.post('/v1/me/delete', {})).status).toBe(400)
    expect((await anu.post('/v1/me/delete', { confirm: 'Delete it' })).status).toBe(400)
    expect(await userId('anu@example.com')).toBe(anuId)
  })

  it('stops, changing nothing, when Cloudflare can’t remove the own domain', async () => {
    cf.down = true
    const res = await anu.post('/v1/me/delete', { confirm: 'delete' })
    cf.down = false
    expect(res.status).toBe(502)
    expect((await json(res)).error.message).toBe(
      'We couldn’t finish deleting your account. Please try again.',
    )
    expect(await eventsOf(anuSpace)).toHaveLength(2)
    expect((await anu.get('/v1/me')).status).toBe(200)
  })

  it('deletes everything, leaving only counts', async () => {
    const res = await anu.post('/v1/me/delete', { confirm: 'delete' })
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ ok: true, counts: { pages: 2, guests: 1, replies: 1, photos: 1 } })

    const traces = [
      anuId,
      'anu@example.com',
      anuSpace,
      pageA.id,
      pageB.id,
      pageA.slug,
      pageB.slug,
      'അനിത',
      '+919876543210',
      'Kiran Menon',
      '+919811111111',
      'www.anuandrahul.in',
      'med_anuphoto001',
      'Lovely, thank you from Anu',
      'Please help with my page',
    ]
    for (const [table, rows] of Object.entries(await everyRow()))
      for (const t of traces) expect(rows.includes(t), `${table} still holds ${t}`).toBe(false)

    for (const line of await everyKv())
      for (const t of [pageA.id, pageB.id, pageA.slug, pageB.slug, 'www.anuandrahul.in', anuSpace])
        expect(line.includes(t), `KV still holds ${t}`).toBe(false)

    expect(await r2Keys(`media/${anuSpace}/`)).toEqual([])
    expect(await r2Keys(`exports/${anuId}/`)).toEqual([])
    expect(cf.calls).toContainEqual({
      method: 'DELETE',
      url: expect.stringContaining('/custom_hostnames/cf_anu'),
    })
  })

  it('keeps one row of counts, with no ids', async () => {
    const rows = await api.db.select().from(schema.deletedAccounts).all()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ pages: 2, guests: 1, replies: 1, photos: 1 })
    expect(rows[0]!.id).toMatch(/^del_/)
    expect(rows[0]!.day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(Object.keys(rows[0]!).sort()).toEqual(['day', 'guests', 'id', 'pages', 'photos', 'replies'])
  })

  it('leaves the other couple’s page whole', async () => {
    expect(await eventsOf(raviSpace)).toHaveLength(1)
    const guests = (await json(await ravi.get(`/v1/events/${raviPage.id}/guests`))).guests
    expect(guests.map((g: { name: string }) => g.name)).toEqual(['Lakshmi'])
    const replies = (await api.db.select().from(schema.rsvps).all()).filter((r) => r.eventId === raviPage.id)
    expect(replies.map((r) => r.name)).toEqual(['Suresh'])
    const photo = (await api.db.select().from(schema.media).all()).find((m) => m.id === 'med_raviphoto01')!
    expect(photo.uploadedBy).toBeNull()
    expect(await r2Keys(`media/${raviSpace}/`)).toHaveLength(3)
    const members = (await api.db.select().from(schema.workspaceMembers).all()).filter(
      (m) => m.workspaceId === raviSpace,
    )
    expect(members.map((m) => m.role).sort()).toEqual(['owner', 'viewer'])
    expect((await api.kv.get(kvKeys.slug(raviPage.slug))) === null).toBe(true) // never published
  })

  it('the helper on Anu’s page keeps their own account', async () => {
    const me = await helper.get('/v1/me')
    expect(me.status).toBe(200)
    const pages = (await json(await helper.get('/v1/events'))).events
    expect(pages.map((p: { id: string }) => p.id)).toEqual([raviPage.id])
  })

  it('signs them out, and says goodbye by email', async () => {
    expect((await anu.get('/v1/me')).status).toBe(401)
    expect(api.outbox).toHaveLength(1)
    expect(api.outbox[0]!.to).toBe('anu@example.com')
    expect(api.outbox[0]!.subject).toBe('Your Linksmyevent account is deleted')
  })

  it('a download still in the queue finds nothing to build', async () => {
    await handleExportBatch(
      {
        queue: 'q',
        messages: [{ body: { exportId: preparing }, attempts: 1, ack: () => {}, retry: () => {} }],
      } as unknown as MessageBatch<ExportMessage>,
      api.env,
      { sendEmail: async () => {} },
    )
    expect(await r2Keys(`exports/${anuId}/`)).toEqual([])
  })
})

describe('a download being built while the account is deleted', () => {
  it('removes its own ZIP when the account is gone by the time it finishes', async () => {
    const meera = await api.signIn('meera@example.com')
    const meeraId = await userId('meera@example.com')
    const started = await json(await meera.post('/v1/me/exports'))
    // The account is deleted while the job is writing the ZIP.
    const media = api.env.MEDIA
    const racing = new Proxy(media, {
      get(target, prop, receiver) {
        if (prop === 'createMultipartUpload')
          return async (...args: Parameters<R2Bucket['createMultipartUpload']>) => {
            const upload = await target.createMultipartUpload(...args)
            await meera.post('/v1/me/delete', { confirm: 'delete' })
            return upload
          }
        const value = Reflect.get(target, prop, receiver)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
    await handleExportBatch(
      {
        queue: 'q',
        messages: [{ body: { exportId: started.export.id }, attempts: 1, ack: () => {}, retry: () => {} }],
      } as unknown as MessageBatch<ExportMessage>,
      { ...api.env, MEDIA: racing },
      { sendEmail: async () => {} },
    )
    expect(await userId('meera@example.com').catch(() => null)).toBeNull()
    expect(await r2Keys(`exports/${meeraId}/`)).toEqual([])
  })
})

describe('staff accounts', () => {
  it('are removed by the super admin, not from the account', async () => {
    const sam = await api.signIn('sam@example.com')
    await api.db.insert(schema.staff).values({
      id: 'stf_sam000000001',
      userId: await userId('sam@example.com'),
      role: 'support',
      twoFactorEnabled: true,
    })
    const res = await sam.post('/v1/me/delete', { confirm: 'delete' })
    expect(res.status).toBe(409)
    expect((await json(res)).error.message).toBe(
      'Staff accounts are removed by the super admin. Please ask them.',
    )
  })
})
