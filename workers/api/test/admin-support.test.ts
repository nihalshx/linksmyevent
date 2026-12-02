import { createDb, createSupportMessage, schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

/** The admin support inbox (plan 2026-12-02-admin-support-and-data, Task 4). */

type Api = Awaited<ReturnType<typeof testApi>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let support: Awaited<ReturnType<typeof staffClient>>
let firstId: string

beforeAll(async () => {
  api = await testApi()
  const db = createDb(api.env.DB)
  firstId = (
    await createSupportMessage(db, {
      name: 'Lakshmi N.',
      email: 'lakshmi@example.com',
      topic: 'help',
      message: 'The map for haldi opens the wrong place\nWe pasted it from WhatsApp.',
      source: 'website',
    })
  ).id
  await createSupportMessage(db, {
    name: 'Ravi K.',
    email: 'ravi@example.com',
    topic: 'help',
    message: 'How do I add my brother as a helper?',
    source: 'website',
  })
  support = await staffClient(api, 'support@linksmyevent.com', 'support')
})
afterAll(() => api.dispose())

describe('admin support inbox', () => {
  it('is for support and the super admin', async () => {
    const designer = await staffClient(api, 'designer@linksmyevent.com', 'designer')
    expect((await designer.get('/v1/admin/support')).status).toBe(403)
    expect((await designer.post(`/v1/admin/support/${firstId}/reply`, { body: 'Hi' })).status).toBe(403)
  })

  it('lists open messages with counts', async () => {
    const body = await json(await support.get('/v1/admin/support?status=open'))
    expect(body.counts).toEqual({ open: 2, waiting: 0, done: 0 })
    expect(body.messages).toHaveLength(2)
    expect(body.messages[0]).toMatchObject({ name: expect.any(String), status: 'open' })
  })

  it('shows one message with its person and thread', async () => {
    const { message } = await json(await support.get(`/v1/admin/support/${firstId}`))
    expect(message).toMatchObject({ name: 'Lakshmi N.', email: 'lakshmi@example.com', replies: [] })
  })

  it('a reply goes out by email, waits for them, and is in the thread', async () => {
    api.outbox.length = 0
    const res = await support.post(`/v1/admin/support/${firstId}/reply`, {
      body: 'Hi Lakshmi, search your address in Google Maps, tap Share, then paste that link.',
    })
    expect(res.status).toBe(200)
    expect(api.outbox).toHaveLength(1)
    expect(api.outbox[0]).toMatchObject({
      to: 'lakshmi@example.com',
      subject: 'Re: The map for haldi opens the wrong place',
      replyTo: 'hello@linksmyevent.com',
    })
    expect(api.outbox[0]!.text).toContain('tap Share')
    const { message } = await json(await support.get(`/v1/admin/support/${firstId}`))
    expect(message.status).toBe('waiting')
    expect(message.replies).toHaveLength(1)
    expect(message.replies[0]).toMatchObject({ staffId: expect.stringMatching(/^stf_/) })
  })

  it('refuses an empty reply, and marks a message done', async () => {
    expect((await support.post(`/v1/admin/support/${firstId}/reply`, { body: '  ' })).status).toBe(400)
    expect((await support.post(`/v1/admin/support/${firstId}/status`, { status: 'done' })).status).toBe(200)
    const body = await json(await support.get('/v1/admin/support?status=done'))
    expect(body.counts).toEqual({ open: 1, waiting: 0, done: 1 })
  })

  it('writes every action down, without the message words', async () => {
    const audit = await api.db.select().from(schema.auditLog).all()
    const actions = audit.map((a) => a.action)
    expect(actions).toContain('support.reply')
    expect(actions).toContain('support.status')
    expect(JSON.stringify(audit)).not.toContain('tap Share')
    expect(JSON.stringify(audit)).not.toContain('lakshmi@example.com')
  })
})
