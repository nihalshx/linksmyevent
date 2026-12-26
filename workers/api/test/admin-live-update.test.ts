import { schema } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { stepAt, totpCode } from '../src/admin/totp'
import { ADMIN, testApi } from './helpers'

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

/**
 * A design fix reaches pages that are already live (docs/03-template-spec.md, Publishing): live pages keep the
 * version they went live with until a lead presses "Update live pages" for the version now published.
 */
describe('updating live pages to a fixed design version', () => {
  let api: Api
  let lead: Client
  let designer: Client
  let couple: Client
  let live: string
  let draft: string
  let other: string

  const snapshot = async (id: string) =>
    api.kv.get<PublishedSnapshot>(kvKeys.published(id), 'json') as Promise<PublishedSnapshot | null>
  const row = async (client: Client) =>
    (await json(await client.get('/v1/admin/templates'))).templates.find(
      (t: { slug: string }) => t.slug === 'midnight-lace',
    )

  async function staff(email: string, role: 'designer' | 'lead_reviewer', id: string) {
    const client = await api.signIn(email, ADMIN)
    const me = (await api.db.select().from(schema.users).all()).find((u) => u.email === email)!
    await api.db.insert(schema.staff).values({ id, userId: me.id, role })
    const { secret } = await json(await client.post('/v1/admin/2fa/setup'))
    await client.post('/v1/admin/2fa/enable', { code: await totpCode(secret, stepAt()) })
    return client
  }
  async function page(primary: string, templateId: string, publish: boolean) {
    const { event } = await json(
      await couple.post('/v1/events', {
        occasion: 'wedding',
        primary,
        secondary: 'Rahul',
        mainDate: '2027-02-14',
      }),
    )
    const content = structuredClone(event.content)
    content.look.templateId = templateId
    content.functions = [
      {
        id: 'fn_wedding0001',
        name: 'Wedding',
        startsAt: '2027-02-14T10:30:00+05:30',
        venueName: 'Hall',
        rsvpEnabled: true,
      },
    ]
    await couple.put(`/v1/events/${event.id}/content`, { content })
    if (publish) {
      const res = await couple.post(`/v1/events/${event.id}/publish`)
      expect(res.status, await res.clone().text()).toBe(200)
    }
    return event.id as string
  }

  beforeAll(async () => {
    api = await testApi()
    couple = await api.signIn('priya@example.com')
    live = await page('Priya', 'midnight-lace', true)
    draft = await page('Meera', 'midnight-lace', false)
    other = await page('Asha', 'deluxe', true)
    lead = await staff('lead@linksmyevent.com', 'lead_reviewer', 'stf_lead0000001')
    designer = await staff('designer@linksmyevent.com', 'designer', 'stf_desg0000001')
    // A fix version of Midnight Lace is uploaded and published; the live page still shows 1.0.0.
    const bundle = JSON.parse((await api.kv.get(kvKeys.template('midnight-lace', '1.0.0')))!)
    await api.kv.put(
      kvKeys.template('midnight-lace', '1.0.1'),
      JSON.stringify({ ...bundle, manifest: { ...bundle.manifest, version: '1.0.1' } }),
    )
    expect((await lead.post('/v1/admin/templates/midnight-lace/publish', { version: '1.0.1' })).status).toBe(
      200,
    )
  })
  afterAll(() => api.dispose())

  it('counts the live pages still on an older version', async () => {
    expect((await snapshot(live))!.templateVersion).toBe('1.0.0')
    expect((await row(lead)).olderLivePages).toBe(1)
  })

  it('lets only someone who publishes designs move them', async () => {
    expect((await designer.post('/v1/admin/templates/midnight-lace/update-live-pages')).status).toBe(403)
    expect((await snapshot(live))!.templateVersion).toBe('1.0.0')
  })

  it('moves the live pages to the published version, words and photos untouched', async () => {
    const before = (await snapshot(live))!
    const res = await lead.post('/v1/admin/templates/midnight-lace/update-live-pages')
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ moved: 1, left: 0, version: '1.0.1' })
    const after = (await snapshot(live))!
    expect(after).toEqual({ ...before, templateVersion: '1.0.1' })
    // Other designs, and pages that are not live, stay as they were.
    expect((await snapshot(other))!.templateVersion).toBe('1.0.0')
    expect(await snapshot(draft)).toBeNull()
    expect((await row(lead)).olderLivePages).toBe(0)
  })

  it('records the change in the page history and the audit log', async () => {
    const { versions } = await json(await couple.get(`/v1/events/${live}/versions`))
    expect(versions[0].summary).toBe('Design updated to Midnight Lace 1.0.1 by Linksmyevent (a fix)')
    const entries = await api.db.select().from(schema.auditLog).all()
    const entry = entries.find((e) => e.action === 'template.update_live_pages')!
    expect([entry.staffId, entry.targetId, entry.details]).toEqual([
      'stf_lead0000001',
      'midnight-lace',
      { version: '1.0.1', moved: 1 },
    ])
  })

  it('does nothing the second time', async () => {
    expect(await json(await lead.post('/v1/admin/templates/midnight-lace/update-live-pages'))).toEqual({
      moved: 0,
      left: 0,
      version: '1.0.1',
    })
  })

  it('refuses a design that is not published', async () => {
    expect((await lead.post('/v1/admin/templates/midnight-lace/retire')).status).toBe(200)
    expect((await lead.post('/v1/admin/templates/midnight-lace/update-live-pages')).status).toBe(409)
  })
})
