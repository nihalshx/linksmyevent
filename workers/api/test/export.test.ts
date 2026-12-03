import { newId } from '@linksmyevent/content'
import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { EXPORT_ATTEMPTS, handleExportBatch, toCsv, type ExportMessage } from '../src/data/export'
import { cleanExports } from '../src/ops'
import { APP, testApi } from './helpers'

/** Download everything (plan 2026-12-02-admin-support-and-data, Task 6). */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any
const DAY = 24 * 60 * 60 * 1000

let api: Api
let anu: Client
let ravi: Client
let queued: ExportMessage[]
let pageSlug: string

beforeAll(async () => {
  api = await testApi()
  queued = []
  api.env.EXPORTS = {
    send: async (m: ExportMessage) => void queued.push(m),
  } as unknown as Queue<ExportMessage>
  anu = await api.signIn('anu@example.com')
  ravi = await api.signIn('ravi@example.com')

  // A page with two guests, one reply from the page and one photo.
  const created = await json(
    await anu.post('/v1/events', {
      occasion: 'wedding',
      primary: 'Anu',
      secondary: 'Rahul',
      mainDate: '2027-02-14',
    }),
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
  const saved = await anu.put(`/v1/events/${created.event.id}/content`, { content })
  if (saved.status !== 200) throw new Error(`content not saved: ${JSON.stringify(await saved.json())}`)
  pageSlug = created.event.slug
  await anu.post(`/v1/events/${created.event.id}/guests`, {
    name: 'അനിത',
    phone: '+919876543210',
    group: 'Bride’s side',
  })
  await anu.post(`/v1/events/${created.event.id}/guests`, { name: 'Meera, the "cousin"', partySize: 3 })
  const rsvpId = newId('rsv')
  await api.db.insert(schema.rsvps).values({
    id: rsvpId,
    eventId: created.event.id,
    name: '=HYPERLINK("http://x")',
    phone: '+919000000000',
    attending: 'yes',
    guestCount: 2,
    food: 'Veg',
    message: 'See you there,\nwith love',
  })
  await api.db
    .insert(schema.rsvpFunctionAnswers)
    .values({ rsvpId, functionId: 'fn_wedding0001', attending: true, count: 2 })
  await api.db.insert(schema.wishes).values([
    {
      id: 'wsh_export00001',
      eventId: created.event.id,
      name: 'Lakshmi Aunty',
      message: 'God bless, "always"',
      status: 'shown',
      createdAt: new Date('2027-02-15T04:30:00Z'),
    },
    {
      id: 'wsh_export00002',
      eventId: created.event.id,
      name: '+Ravi',
      message: 'Hi',
      status: 'new',
      createdAt: new Date('2027-02-15T05:00:00Z'),
    },
  ])
  const event = (await api.db.select().from(schema.events).all()).find((e) => e.id === created.event.id)!
  const r2Key = `media/${event.workspaceId}/${event.id}/med_photo0001`
  await api.db.insert(schema.media).values({
    id: 'med_photo0001',
    workspaceId: event.workspaceId,
    eventId: event.id,
    r2Key,
    width: 1600,
    height: 1067,
    bytes: 4,
    mime: 'image/webp',
  })
  await api.r2.put(`${r2Key}/1600.webp`, new Uint8Array([1, 2, 3, 4]))
  // Anu also asked our team to build the page (Built for you).
  await api.db.insert(schema.buildRequests).values({
    id: 'bld_export00001',
    workspaceId: event.workspaceId,
    eventId: event.id,
    userId: (await api.db.select().from(schema.users).all()).find((u) => u.email === 'anu@example.com')!.id,
    status: 'with_couple',
    details: {
      occasion: 'wedding',
      primary: 'Anu',
      secondary: 'Rahul',
      date: '2027-02-14',
      functions: 'Wedding, 14 Feb, 10 am, Kochi',
      design: 'choose',
    },
    changes: [{ at: '2027-01-05T06:00:00.000Z', text: 'Please make the names bigger' }],
    createdAt: new Date('2027-01-02T06:00:00Z'),
  })
})
afterAll(() => api.dispose())

const userId = async (email: string) =>
  (await api.db.select().from(schema.users).all()).find((u) => u.email === email)!.id
const exportRow = async (id: string) =>
  (await api.db.select().from(schema.dataExports).all()).find((r) => r.id === id)!
/** Change one export row (dates are stored as ISO strings). */
const setExport = (id: string, column: 'status' | 'created_at' | 'expires_at', value: string) =>
  api.d1.prepare(`UPDATE exports SET ${column} = ? WHERE id = ?`).bind(value, id).run()

/** A queue batch with one message, as Cloudflare hands it to the consumer. */
function batch(body: ExportMessage, attempts = 1) {
  const msg = { id: 'm1', timestamp: new Date(), body, attempts, acked: false, retried: false }
  const message = {
    ...msg,
    ack: () => void (msg.acked = true),
    retry: () => void (msg.retried = true),
  }
  return {
    msg,
    batch: { queue: 'lme-exports-dev', messages: [message] } as unknown as MessageBatch<ExportMessage>,
  }
}

/** Names inside a stored ZIP (central directory). */
function namesIn(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const end = zip.byteLength - 22
  let at = view.getUint32(end + 16, true)
  const names: string[] = []
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const len = view.getUint16(at + 28, true)
    names.push(new TextDecoder().decode(zip.subarray(at + 46, at + 46 + len)))
    at += 46 + len + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return names
}
function fileIn(zip: Uint8Array, name: string) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const end = zip.byteLength - 22
  let at = view.getUint32(end + 16, true)
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const len = view.getUint16(at + 28, true)
    const size = view.getUint32(at + 20, true)
    const local = view.getUint32(at + 42, true)
    if (new TextDecoder().decode(zip.subarray(at + 46, at + 46 + len)) === name) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
      return zip.slice(start, start + size)
    }
    at += 46 + len + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  throw new Error(`${name} is not in the ZIP`)
}

let exportId: string
let freshId: string

describe('asking for a download', () => {
  it('queues one job and answers that it is being prepared', async () => {
    const res = await anu.post('/v1/me/exports')
    expect(res.status).toBe(202)
    const body = await json(res)
    expect(body.export.status).toBe('preparing')
    expect(body.export.id).toMatch(/^exp_/)
    exportId = body.export.id
    expect(queued).toEqual([{ exportId }])
  })

  it('asking again while it is being prepared gives the same one', async () => {
    const res = await anu.post('/v1/me/exports')
    expect(res.status).toBe(202)
    expect((await json(res)).export.id).toBe(exportId)
    expect(queued).toHaveLength(1)
  })

  it('shows the latest one, with its status', async () => {
    const body = await json(await anu.get('/v1/me/exports'))
    expect(body.export).toMatchObject({ id: exportId, status: 'preparing' })
    expect((await json(await ravi.get('/v1/me/exports'))).export).toBeNull()
  })
})

describe('preparing it in the background', () => {
  it('builds the ZIP with every page, guest, reply and photo, then emails a link', async () => {
    const { msg, batch: b } = batch({ exportId })
    const before = api.outbox.length
    await handleExportBatch(b, api.env, { sendEmail: async (_e, m) => void api.outbox.push(m) })
    expect(msg.acked).toBe(true)

    const row = await exportRow(exportId)
    expect(row.status).toBe('ready')
    expect(row.expiresAt!.getTime() - row.readyAt!.getTime()).toBe(7 * DAY)
    expect(row.r2Key).toBe(`exports/${await userId('anu@example.com')}/${exportId}.zip`)

    const zip = new Uint8Array(await (await api.r2.get(row.r2Key!))!.arrayBuffer())
    const base = `pages/${pageSlug}`
    expect(namesIn(zip)).toEqual([
      'README.txt',
      'built-for-you.json',
      `${base}/page.json`,
      `${base}/guests.csv`,
      `${base}/replies.csv`,
      `${base}/wishes.csv`,
      `${base}/photos/001.webp`,
    ])
    const built = JSON.parse(new TextDecoder().decode(fileIn(zip, 'built-for-you.json')))
    expect(built).toEqual([
      {
        askedOn: '2027-01-02T06:00:00.000Z',
        status: 'with_couple',
        page: pageSlug,
        whatYouSent: expect.objectContaining({ primary: 'Anu', functions: 'Wedding, 14 Feb, 10 am, Kochi' }),
        changesYouAskedFor: [{ at: '2027-01-05T06:00:00.000Z', text: 'Please make the names bigger' }],
      },
    ])
    expect(new TextDecoder().decode(fileIn(zip, 'README.txt'))).toContain('built-for-you.json')
    const page = JSON.parse(new TextDecoder().decode(fileIn(zip, `${base}/page.json`)))
    expect(page).toMatchObject({ status: 'draft', link: expect.stringContaining(pageSlug) })
    expect(page.content.functions[0].name).toBe('Wedding')

    const raw = new TextDecoder('utf-8', { fatal: false, ignoreBOM: true })
    const guests = raw.decode(fileIn(zip, `${base}/guests.csv`))
    expect(guests.startsWith('\uFEFF')).toBe(true)
    const lines = guests.slice(1).split('\r\n')
    expect(lines[0]).toBe('Name,Phone,Group,People invited,Notes,Reply')
    expect(lines).toContain('അനിത,+919876543210,Bride’s side,1,,Waiting')
    expect(lines).toContain('"Meera, the ""cousin""",,,3,,Waiting')

    const replies = raw.decode(fileIn(zip, `${base}/replies.csv`)).slice(1)
    expect(replies.split('\r\n')[0]).toBe('Name,Phone,Coming,People coming,Food,Message,Answers,Date')
    // A name that looks like a spreadsheet formula is kept as plain text.
    expect(replies).toContain(
      `"'=HYPERLINK(""http://x"")",+919000000000,Yes,2,Veg,"See you there,\nwith love",Wedding: coming (2),`,
    )
    const wishes = raw.decode(fileIn(zip, `${base}/wishes.csv`))
    expect(wishes.startsWith('\uFEFF')).toBe(true)
    expect(wishes.slice(1).split('\r\n')).toEqual([
      'Name,Wish,Shown,Date',
      "'+Ravi,Hi,No,2027-02-15 10:30",
      'Lakshmi Aunty,"God bless, ""always""",Yes,2027-02-15 10:00',
      '',
    ])
    expect([...fileIn(zip, `${base}/photos/001.webp`)]).toEqual([1, 2, 3, 4])

    const mail = api.outbox.slice(before)
    expect(mail).toHaveLength(1)
    expect(mail[0]!.to).toBe('anu@example.com')
    expect(mail[0]!.text).toContain(`${APP}/account/more/data`)
  })

  it('only takes pages the person owns, never pages they help with', async () => {
    const page = (await api.db.select().from(schema.events).all()).find((e) => e.slug === pageSlug)!
    await api.db
      .insert(schema.workspaceMembers)
      .values({ workspaceId: page.workspaceId, userId: await userId('ravi@example.com'), role: 'editor' })
    const own = await json(await ravi.post('/v1/me/exports'))
    await handleExportBatch(batch({ exportId: own.export.id }).batch, api.env, { sendEmail: async () => {} })
    const row = await exportRow(own.export.id)
    const zip = new Uint8Array(await (await api.r2.get(row.r2Key!))!.arrayBuffer())
    expect(namesIn(zip)).toEqual(['README.txt'])
  })

  it('tries three times, then says it failed and emails once', async () => {
    await api.d1
      .prepare("UPDATE exports SET status = 'ready' WHERE user_id = ?")
      .bind(await userId('ravi@example.com'))
      .run()
    const failing = await json(await ravi.post('/v1/me/exports'))
    const broken = {
      ...api.env,
      MEDIA: {
        ...api.env.MEDIA,
        createMultipartUpload: async () => {
          throw new Error('R2 is down')
        },
        put: async () => {
          throw new Error('R2 is down')
        },
      } as unknown as R2Bucket,
    }
    const mails: string[] = []
    const send = { sendEmail: async (_e: unknown, m: { subject: string }) => void mails.push(m.subject) }
    for (let attempt = 1; attempt < EXPORT_ATTEMPTS; attempt++) {
      const { msg, batch: b } = batch({ exportId: failing.export.id }, attempt)
      await handleExportBatch(b, broken, send)
      expect(msg.retried).toBe(true)
    }
    expect(mails).toEqual([])
    const { msg, batch: last } = batch({ exportId: failing.export.id }, EXPORT_ATTEMPTS)
    await handleExportBatch(last, broken, send)
    expect(msg.acked).toBe(true)
    expect((await json(await ravi.get('/v1/me/exports'))).export.status).toBe('failed')
    expect(mails).toEqual(['We couldn’t prepare your download'])
  })

  it('a job that never finished does not block a new one after an hour', async () => {
    const stuck = await json(await ravi.post('/v1/me/exports'))
    expect(stuck.export.status).toBe('preparing')
    await setExport(stuck.export.id, 'created_at', new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
    expect((await json(await ravi.get('/v1/me/exports'))).export.status).toBe('failed')
    const fresh = await json(await ravi.post('/v1/me/exports'))
    expect(fresh.export.id).not.toBe(stuck.export.id)
    freshId = fresh.export.id
  })

  it('allows three a day (a failed or stuck one doesn’t count)', async () => {
    const ready = (id: string) => setExport(id, 'status', 'ready')
    // Ravi has one built and one preparing; the failed and the stuck ones are ours to fix.
    await ready(freshId)
    const third = await ravi.post('/v1/me/exports')
    expect(third.status).toBe(202)
    await ready((await json(third)).export.id)
    const res = await ravi.post('/v1/me/exports')
    expect(res.status).toBe(429)
    expect((await json(res)).error.message).toBe(
      'You can prepare 3 downloads a day. Please try again tomorrow.',
    )
  })
})

describe('downloading it', () => {
  it('gives the owner the ZIP', async () => {
    const res = await anu.get(`/v1/me/exports/${exportId}/download`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/zip')
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="linksmyevent-data.zip"')
    expect(res.headers.get('cache-control')).toContain('no-store')
    const zip = new Uint8Array(await res.arrayBuffer())
    expect(namesIn(zip)[0]).toBe('README.txt')
  })

  it('is not found for anyone else', async () => {
    const res = await ravi.get(`/v1/me/exports/${exportId}/download`)
    expect(res.status).toBe(404)
  })

  it('has expired after 7 days', async () => {
    await setExport(exportId, 'expires_at', new Date(Date.now() - 1000).toISOString())
    const res = await anu.get(`/v1/me/exports/${exportId}/download`)
    expect(res.status).toBe(410)
    expect((await json(res)).error.message).toBe('This download has expired. Prepare a new one.')
    expect((await json(await anu.get('/v1/me/exports'))).export.status).toBe('expired')
  })
})

describe('the nightly clean-up', () => {
  it('removes expired ZIPs and keeps the rest', async () => {
    const rows = await api.db.select().from(schema.dataExports).all()
    const expired = rows.find((r) => r.id === exportId)!
    const kept = rows.find((r) => r.status === 'ready' && r.id !== exportId && r.r2Key)!
    expect(await api.r2.head(expired.r2Key!)).not.toBeNull()
    const removed = await cleanExports(api.env)
    expect(removed).toBe(1)
    expect(await api.r2.head(expired.r2Key!)).toBeNull()
    expect(await api.r2.head(kept.r2Key!)).not.toBeNull()
    const after = await exportRow(exportId)
    expect(after.r2Key).toBeNull()
  })
})

describe('spreadsheet files', () => {
  it('are RFC 4180 with a UTF-8 mark, so Excel reads Malayalam and Tamil', () => {
    const csv = toCsv([
      ['Name', 'Message'],
      ['அனிதா', 'Hi, "there"\nok'],
      ['@SUM(1)', '-2+3'],
      ['+91 98765 43210', '-'],
    ])
    expect(csv).toBe(
      '\uFEFFName,Message\r\nஅனிதா,"Hi, ""there""\nok"\r\n\'@SUM(1),\'-2+3\r\n+91 98765 43210,-\r\n',
    )
  })
})
