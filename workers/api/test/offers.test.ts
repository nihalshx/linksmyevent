import type { Offer } from '@linksmyevent/content'
import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

const json = async (res: Response) => (await res.json()) as any
type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<typeof staffClient>>
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString()
const draft = (over: Partial<Offer> = {}) => ({
  name: 'Wedding season offer',
  barLine: '30% off Plus and Pro for a year',
  popupTitle: 'Wedding season offer',
  popupWords: 'Every design, every function and unlimited replies.',
  popupMediaId: null,
  plusPct: 30,
  proPct: 30,
  startsAt: hours(-1),
  endsAt: hours(48),
  endedAt: null,
  show: { bar: true, popup: true, plans: true },
  ...over,
})

describe('offers (build roadmap Part 2)', () => {
  let api: Api
  let admin: Client
  let liveId = ''
  const publicOffers = async () => json(await api.app.request('/v1/public/offers', {}, api.env))
  beforeAll(async () => {
    api = await testApi()
    admin = await staffClient(api, 'admin@linksmyevent.com', 'super_admin')
  })
  afterAll(() => api.dispose())

  it('makes an offer live for everyone, and writes it to KV', async () => {
    const res = await admin.post('/v1/admin/offers', draft())
    expect(res.status).toBe(200)
    liveId = (await json(res)).offer.id
    expect(liveId).toMatch(/^ofr_/)
    expect((await publicOffers()).live?.id).toBe(liveId)
    const kv = await api.kv.get<Offer[]>('site:offers', 'json')
    expect(kv?.map((o) => o.id)).toEqual([liveId])
    expect((await api.db.select().from(schema.auditLog).all()).map((a) => a.action)).toContain('offer.save')
  })

  it('refuses a percent over 90', async () => {
    const res = await admin.post('/v1/admin/offers', draft({ plusPct: 95 }))
    expect(res.status).toBe(400)
    expect((await json(res)).error.code).toBe('invalid')
  })

  it('shows a scheduled offer as next, not live', async () => {
    const res = await admin.post(
      '/v1/admin/offers',
      draft({ name: 'New year offer', startsAt: hours(24), endsAt: hours(72) }),
    )
    const nextId = (await json(res)).offer.id
    const pub = await publicOffers()
    expect(pub.live?.id).toBe(liveId)
    expect(pub.next?.id).toBe(nextId)
  })

  it('ends an offer at once', async () => {
    expect((await admin.post(`/v1/admin/offers/${liveId}/end`, {})).status).toBe(200)
    expect((await publicOffers()).live).toBeNull()
    const kv = await api.kv.get<Offer[]>('site:offers', 'json')
    expect(kv?.map((o) => o.id)).not.toContain(liveId)
  })

  it('edits an offer and refuses to delete one that has started', async () => {
    const changed = await admin.put(`/v1/admin/offers/${liveId}`, draft({ plusPct: 25 }))
    expect(changed.status).toBe(200)
    const del = await admin.del(`/v1/admin/offers/${liveId}`)
    expect(del.status).toBe(409)
    const list = (await json(await admin.get('/v1/admin/offers'))).offers
    expect(list.find((o: Offer) => o.id === liveId)?.plusPct).toBe(25)
  })
})
