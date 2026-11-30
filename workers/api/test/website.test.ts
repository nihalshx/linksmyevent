import { defaultSiteSettings, type SiteSettings } from '@linksmyevent/content'
import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ADMIN, testApi } from './helpers'

const json = async (res: Response) => (await res.json()) as any
type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>

/** A signed-in staff member who has passed 2-step login (build roadmap Part 2 tests). */
export async function staffClient(api: Api, email: string, role: 'super_admin' | 'support'): Promise<Client> {
  const client = await api.signIn(email, ADMIN)
  const user = (await api.db.select().from(schema.users).all()).find((u) => u.email === email)!
  await api.db
    .insert(schema.staff)
    .values({ id: `stf_${role.replace('_', '')}0001`, userId: user.id, role, twoFactorEnabled: true })
  const session = (await api.db.select().from(schema.sessions).all())
    .filter((s) => s.userId === user.id)
    .at(-1)!
  await api.kv.put(`staff2fa:${session.id}`, '1')
  return client
}

const withHeadline = (headline: string): SiteSettings => {
  const s = defaultSiteSettings()
  s.home.sections[0]!.words.headline = headline
  return s
}
const headline = (s: SiteSettings) => s.home.sections.find((x) => x.id === 'hero')!.words.headline

describe('website settings (build roadmap Part 2)', () => {
  let api: Api
  let admin: Client
  let support: Client
  beforeAll(async () => {
    api = await testApi()
    admin = await staffClient(api, 'admin@linksmyevent.com', 'super_admin')
    support = await staffClient(api, 'help@linksmyevent.com', 'support')
  })
  afterAll(() => api.dispose())

  it('shows the designed defaults before anything is published', async () => {
    const res = await api.app.request('/v1/public/site', {}, api.env)
    expect(res.status).toBe(200)
    expect(headline((await json(res)).settings)).toBe(headline(defaultSiteSettings()))
  })

  it('lets only a super admin change the website', async () => {
    const res = await support.put('/v1/admin/site/draft', { settings: withHeadline('Nope'), base: null })
    expect(res.status).toBe(403)
    expect((await json(res)).error.code).toBe('not_allowed')
  })

  it('saves a draft, publishes it to KV and the public read, and audits it', async () => {
    expect(
      (await admin.put('/v1/admin/site/draft', { settings: withHeadline('First headline'), base: null }))
        .status,
    ).toBe(200)
    const pub = await admin.post('/v1/admin/site/publish', {})
    expect(pub.status).toBe(200)
    const kv = await api.kv.get<{ version: number; settings: SiteSettings }>('site:published', 'json')
    expect(kv?.version).toBe(1)
    expect(headline(kv!.settings)).toBe('First headline')
    const res = await api.app.request('/v1/public/site', {}, api.env)
    expect(headline((await json(res)).settings)).toBe('First headline')
    const audit = await api.db.select().from(schema.auditLog).all()
    expect(audit.map((a) => a.action)).toContain('site.publish')
  })

  it('refuses a stale save with a plain message', async () => {
    const res = await admin.put('/v1/admin/site/draft', { settings: withHeadline('Old tab'), base: 0 })
    expect(res.status).toBe(409)
    const body = await json(res)
    expect(body.error.code).toBe('stale')
    expect(body.error.message).toMatch(/Someone else changed the website/)
  })

  it('goes back to an earlier version on top of the history', async () => {
    await admin.put('/v1/admin/site/draft', { settings: withHeadline('Second headline'), base: 1 })
    await admin.post('/v1/admin/site/publish', {})
    const back = await admin.post('/v1/admin/site/versions/1/republish', {})
    expect(back.status).toBe(200)
    const res = await api.app.request('/v1/public/site', {}, api.env)
    expect(headline((await json(res)).settings)).toBe('First headline')
    const versions = (await json(await admin.get('/v1/admin/site/versions'))).versions
    expect(versions.map((v: { number: number }) => v.number)).toEqual([3, 2, 1])
    const audit = await api.db.select().from(schema.auditLog).all()
    expect(audit.map((a) => a.action)).toContain('site.go_back')
  })

  it('makes a preview link that holds the draft for a day', async () => {
    await admin.put('/v1/admin/site/draft', { settings: withHeadline('Draft headline'), base: 3 })
    const res = await admin.post('/v1/admin/site/preview', {})
    expect(res.status).toBe(200)
    const { url } = await json(res)
    const token = new URL(url).searchParams.get('preview')!
    expect(token).toMatch(/^[A-Za-z0-9]{24}$/)
    const draft = await api.kv.get<SiteSettings>(`site:preview:${token}`, 'json')
    expect(headline(draft!)).toBe('Draft headline')
    const listed = await api.kv.list({ prefix: 'site:preview:' })
    expect(listed.keys[0]?.expiration).toBeGreaterThan(Date.now() / 1000 + 23 * 3600)
  })

  it('refuses settings that break the rules', async () => {
    const bad = defaultSiteSettings()
    bad.home.sections.find((s) => s.id === 'faq')!.stickers = ['med_rose0001']
    const res = await admin.put('/v1/admin/site/draft', { settings: bad, base: 3 })
    expect(res.status).toBe(400)
    expect((await json(res)).error.code).toBe('invalid')
  })

  it('gives the editor the draft, the published version and the defaults', async () => {
    const body = await json(await admin.get('/v1/admin/site'))
    expect(body.draft.number).toBe(4)
    expect(headline(body.draft.settings)).toBe('Draft headline')
    expect(body.published.number).toBe(3)
    expect(headline(body.defaults)).toBe(headline(defaultSiteSettings()))
  })
})
