import { schema } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { testApi } from './helpers'

/**
 * Easy link change (5 Dec 2026): a page that has been live keeps its old link working. The old name keeps its
 * KV key (the page server forwards it), nobody else can take it, and the couple can switch back to it.
 */

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let anu: Client
let meera: Client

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
  expect((await client.put(`/v1/events/${created.event.id}/content`, { content })).status).toBe(200)
  return created.event as { id: string; slug: string }
}
const move = (client: Client, id: string, slug: string) => client.put(`/v1/events/${id}/slug`, { slug })
const oldNames = async (eventId: string) =>
  (await api.db.select().from(schema.oldLinks).all())
    .filter((r) => r.eventId === eventId)
    .map((r) => r.slug)
    .sort()

beforeAll(async () => {
  api = await testApi()
  anu = await api.signIn('anu@example.com')
  meera = await api.signIn('meera@example.com')
})
afterAll(() => api.dispose())

describe('a live page changing its link', () => {
  let page: { id: string; slug: string }

  beforeAll(async () => {
    page = await newPage(anu, 'Anu', 'Ravi')
    await move(anu, page.id, 'anu-ravi')
    expect((await anu.post(`/v1/events/${page.id}/publish`)).status).toBe(200)
  })

  it('keeps the old link pointing at the page and moves the page to the new one', async () => {
    const res = await move(anu, page.id, 'anu-weds-ravi')
    expect(res.status).toBe(200)
    expect(await api.kv.get(kvKeys.slug('anu-ravi'))).toBe(page.id)
    expect(await api.kv.get(kvKeys.slug('anu-weds-ravi'))).toBe(page.id)
    const snap = await api.kv.get<PublishedSnapshot>(kvKeys.published(page.id), 'json')
    expect(snap?.slug).toBe('anu-weds-ravi')
    expect(await oldNames(page.id)).toEqual(['anu-ravi'])
  })

  it('nobody else can take the old name, and the check says so', async () => {
    const other = await newPage(meera, 'Meera', 'Sam')
    const res = await move(meera, other.id, 'anu-ravi')
    expect(res.status).toBe(409)
    expect((await json(res)).error.code).toBe('slug_taken')
    const check = await json(await meera.get(`/v1/slugs/anu-ravi?eventId=${other.id}`))
    expect(check.available).toBe(false)
  })

  it('the couple can switch back to their old name; the newer one then forwards', async () => {
    const check = await json(await anu.get(`/v1/slugs/anu-ravi?eventId=${page.id}`))
    expect(check).toMatchObject({ available: true, message: 'That link is yours.' })
    expect((await move(anu, page.id, 'anu-ravi')).status).toBe(200)
    expect(await oldNames(page.id)).toEqual(['anu-weds-ravi'])
    expect(await api.kv.get(kvKeys.slug('anu-ravi'))).toBe(page.id)
    expect(await api.kv.get(kvKeys.slug('anu-weds-ravi'))).toBe(page.id)
    const snap = await api.kv.get<PublishedSnapshot>(kvKeys.published(page.id), 'json')
    expect(snap?.slug).toBe('anu-ravi')
  })

  it('keeps three old names at most; the oldest is let go, with its key', async () => {
    for (const s of ['anu-ravi-1', 'anu-ravi-2', 'anu-ravi-3'])
      expect((await move(anu, page.id, s)).status).toBe(200)
    expect(await oldNames(page.id)).toEqual(['anu-ravi', 'anu-ravi-1', 'anu-ravi-2'])
    expect(await api.kv.get(kvKeys.slug('anu-weds-ravi'))).toBeNull()
    const other = await newPage(meera, 'Meera', 'Sam 2')
    expect((await move(meera, other.id, 'anu-weds-ravi')).status).toBe(200)
  })

  it('an unpublished page keeps its old names, so they work again when it is back', async () => {
    expect((await anu.post(`/v1/events/${page.id}/unpublish`)).status).toBe(200)
    expect(await api.kv.get(kvKeys.slug('anu-ravi'))).toBe(page.id)
    expect(await api.kv.get(kvKeys.published(page.id))).toBeNull()
    expect((await anu.post(`/v1/events/${page.id}/publish`)).status).toBe(200)
  })

  it('deleting the account lets the old names go', async () => {
    expect((await anu.post('/v1/me/delete', { confirm: 'delete' })).status).toBe(200)
    for (const s of ['anu-ravi', 'anu-ravi-1', 'anu-ravi-2', 'anu-ravi-3'])
      expect(await api.kv.get(kvKeys.slug(s))).toBeNull()
    expect(await oldNames(page.id)).toEqual([])
  })
})

describe('a page that was never live', () => {
  it('changes its link without keeping the old one', async () => {
    const page = await newPage(meera, 'Meera', 'Arjun')
    expect((await move(meera, page.id, 'meera-arjun')).status).toBe(200)
    expect((await move(meera, page.id, 'meera-weds-arjun')).status).toBe(200)
    expect(await oldNames(page.id)).toEqual([])
    expect(await api.kv.get(kvKeys.slug('meera-arjun'))).toBeNull()
  })
})
