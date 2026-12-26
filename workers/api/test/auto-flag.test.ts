import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

describe('scam word check on publish (task 1.23)', () => {
  let api: Api
  let couple: Client
  let eventId: string
  let content: any

  const publishWith = async (story: string | null) => {
    const next = structuredClone(content)
    if (story === null) delete next.story
    else next.story = { text: story }
    expect((await couple.put(`/v1/events/${eventId}/content`, { content: next })).status).toBe(200)
    return couple.post(`/v1/events/${eventId}/publish`)
  }
  const autoReports = async () =>
    (await api.db.select().from(schema.reports).all()).filter((r) => r.source === 'auto')

  beforeAll(async () => {
    api = await testApi()
    couple = await api.signIn('priya@example.com')
    const { event } = await json(
      await couple.post('/v1/events', {
        occasion: 'wedding',
        primary: 'Priya',
        secondary: 'Rahul',
        mainDate: '2027-02-14',
      }),
    )
    eventId = event.id
    content = structuredClone(event.content)
    content.functions = [
      {
        id: 'fn_wedding0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:30:00+05:30',
        venueName: 'Hall',
        rsvpEnabled: true,
      },
    ]
  })
  afterAll(() => api.dispose())

  it('leaves a normal page alone', async () => {
    expect((await publishWith('We met at college in Kochi.')).status).toBe(200)
    expect(await autoReports()).toEqual([])
  })

  it('publishes as usual, tells the couple nothing, and sends the page to the moderators', async () => {
    const clean = await json(await publishWith('We met at college in Kochi.'))
    const res = await publishWith('Complete your KYC to get the gift.')
    expect(res.status).toBe(200)
    const body = await json(res)
    // the same answer shape as any publish: no hint of the check
    expect(Object.keys(body)).toEqual(Object.keys(clean))
    // (the answer carries the couple's own page text, so look at everything else)
    const { content: _own, ...rest } = body.event
    expect(Object.keys(body.event)).toEqual(Object.keys(clean.event))
    // (nor at ids: their random letters can spell "kyc")
    const said = JSON.stringify(rest).replace(/\b[a-z]{3}_[\w-]{10,}/g, '')
    expect(said).not.toMatch(/flag|kyc|report|scam/i)
    expect(await autoReports()).toMatchObject([
      { eventId, reason: 'scam', status: 'open', details: 'Words found: KYC (Story)', reporterIpHash: null },
    ])
  })

  it('keeps one open flag per page and updates its words', async () => {
    await publishWith('Complete your KYC to get the gift.')
    expect(await autoReports()).toHaveLength(1)
    await publishWith('Share the OTP and KYC.')
    const [r] = await autoReports()
    expect(await autoReports()).toHaveLength(1)
    expect(r!.details).toBe('Words found: KYC (Story); OTP (Story)')
  })

  it('stays quiet after the team dismissed it, until new words appear', async () => {
    await api.db.update(schema.reports).set({ status: 'dismissed' })
    await publishWith('Share the OTP and KYC.')
    expect(await autoReports()).toHaveLength(1)
    await publishWith('Share the OTP and KYC. Get a loan today.')
    const all = await autoReports()
    expect(all).toHaveLength(2)
    expect(all.find((r) => r.status === 'open')!.details).toBe(
      'Words found: loan (Story); KYC (Story); OTP (Story)',
    )
  })

  it('shows in the admin reports inbox as automatic', async () => {
    const admin = await api.signIn('admin@linksmyevent.com', 'http://localhost:5174')
    const me = (await api.db.select().from(schema.users).all()).find(
      (u) => u.email === 'admin@linksmyevent.com',
    )!
    await api.db.insert(schema.staff).values({ id: 'stf_admin00001', userId: me.id, role: 'moderator' })
    const { totpCode, stepAt } = await import('../src/admin/totp')
    const { secret } = await json(await admin.post('/v1/admin/2fa/setup'))
    await admin.post('/v1/admin/2fa/enable', { code: await totpCode(secret, stepAt()) })
    const { reports } = await json(await admin.get('/v1/admin/reports'))
    expect(reports).toMatchObject([{ source: 'auto', reason: 'scam', eventId }])
  })

  it('still takes a page down when the email can’t be sent, and says so', async () => {
    const t = await testApi({ failEmail: (m) => m.subject.includes('taken down') })
    const c = await t.signIn('meera@example.com')
    const { event } = await json(
      await c.post('/v1/events', { occasion: 'engagement', primary: 'Meera', mainDate: '2027-03-01' }),
    )
    const admin = await t.signIn('admin@linksmyevent.com', 'http://localhost:5174')
    const me = (await t.db.select().from(schema.users).all()).find(
      (u) => u.email === 'admin@linksmyevent.com',
    )!
    await t.db.insert(schema.staff).values({ id: 'stf_admin00002', userId: me.id, role: 'super_admin' })
    const { totpCode, stepAt } = await import('../src/admin/totp')
    const { secret } = await json(await admin.post('/v1/admin/2fa/setup'))
    await admin.post('/v1/admin/2fa/enable', { code: await totpCode(secret, stepAt()) })
    const res = await admin.post(`/v1/admin/events/${event.id}/take-down`, { reason: 'Test', rule: 'scam' })
    expect(await json(res)).toEqual({ ok: true, emailed: false })
    expect((await t.db.select().from(schema.events).all())[0]!.status).toBe('taken_down')
    await t.dispose()
  })
})
