import { defaultSiteSettings, type SiteSettings } from '@linksmyevent/content'
import { addSiteMedia, schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

const json = async (res: Response) => (await res.json()) as any
type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>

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
    const draft = await api.kv.get<{ settings: SiteSettings }>(`site:preview:${token}`, 'json')
    expect(headline(draft!.settings)).toBe('Draft headline')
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

  // Personal data (DPDP): couples without written permission and unverified reviews never leave admin.
  it('keeps couples without permission and unverified reviews out of the public read', async () => {
    const s = defaultSiteSettings()
    s.couples = [
      {
        id: 'c1',
        names: 'Anu & Rahul',
        city: 'Kochi',
        kind: 'page',
        mediaId: null,
        pageUrl: null,
        permission: true,
      },
      {
        id: 'c2',
        names: 'Not Yet',
        city: 'Chennai',
        kind: 'page',
        mediaId: null,
        pageUrl: null,
        permission: false,
      },
    ]
    s.reviews = [
      { id: 'r1', names: 'Real One', stars: 5, quote: 'Lovely.', pageUrl: null, verified: true },
      { id: 'r2', names: 'Unchecked', stars: 5, quote: 'Hmm.', pageUrl: null, verified: false },
    ]
    const current = (await json(await admin.get('/v1/admin/site'))).draft.number
    await admin.put('/v1/admin/site/draft', { settings: s, base: current })
    await admin.post('/v1/admin/site/publish', {})
    const body = await json(await api.app.request('/v1/public/site', {}, api.env))
    expect(body.settings.couples.map((c: { names: string }) => c.names)).toEqual(['Anu & Rahul'])
    expect(body.settings.reviews.map((r: { names: string }) => r.names)).toEqual(['Real One'])
  })

  it('publishes and previews the names of the pictures it uses, for captions and alt text', async () => {
    await addSiteMedia(api.db, {
      id: 'med_haldi01',
      kind: 'photo',
      name: 'Haldi at home',
      r2Key: 'site/med_haldi01',
      bytes: 1000,
      width: 1600,
      height: 1200,
      seconds: null,
      createdBy: 'stf_test',
    })
    const s = withHeadline('With a photo')
    s.home.sections.find((x) => x.id === 'photos')!.photos = ['med_haldi01']
    const state = await json(await admin.get('/v1/admin/site'))
    const base = state.draft?.number ?? state.published?.number ?? null
    expect((await admin.put('/v1/admin/site/draft', { settings: s, base })).status).toBe(200)
    const { url } = await json(await admin.post('/v1/admin/site/preview', {}))
    const token = new URL(url).searchParams.get('preview')!
    const preview = await api.kv.get<{ settings: SiteSettings; media: Record<string, { name: string }> }>(
      `site:preview:${token}`,
      'json',
    )
    expect(headline(preview!.settings)).toBe('With a photo')
    expect(preview!.media.med_haldi01).toEqual({
      name: 'Haldi at home',
      kind: 'photo',
      width: 1600,
      height: 1200,
    })
    expect((await admin.post('/v1/admin/site/publish', {})).status).toBe(200)
    const kv = await api.kv.get<{ media: Record<string, { name: string }> }>('site:published', 'json')
    expect(kv!.media.med_haldi01!.name).toBe('Haldi at home')
  })
})
