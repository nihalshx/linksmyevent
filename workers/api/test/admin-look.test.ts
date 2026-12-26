import { schema } from '@linksmyevent/db'
import { kvKeys, type TemplateBundle } from '@linksmyevent/renderer'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { staffClient, testApi } from './helpers'

/** The studio's look drafts, checks and review (plan 2026-12-02-studio-editor-and-team, Task 4). */

type Api = Awaited<ReturnType<typeof testApi>>
type Staff = Awaited<ReturnType<typeof staffClient>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let designer: Staff
let lead: Staff
let support: Staff

const LOOK = '/v1/admin/templates/midnight-lace/look'
const good = {
  v: 1,
  parts: { names: { ink: '#231815', bg: '#FFF1E6', size: 64 }, footer: { align: 'center' } },
}
const hard = { v: 1, parts: { names: { ink: '#F4F4F4' } } }

/** The designer's browser checks for the live version, as an upload stores them. */
async function storeBaseReport() {
  await api.d1.prepare("DELETE FROM template_versions WHERE template_id = 'tpl_midnight-lace'").run()
  await api.db.insert(schema.templateVersions).values({
    id: 'tpv_starterbase01',
    templateId: 'tpl_midnight-lace',
    version: '1.0.0',
    r2Key: 'kv:tpl:midnight-lace@1.0.0',
    manifest: {},
    checkReport: {
      passed: true,
      checks: [
        { id: 7, name: 'Lighthouse mobile', status: 'pass', messages: [] },
        { id: 9, name: 'Works with reduced motion', status: 'pass', messages: [] },
        { id: 10, name: 'No sideways scroll on phones', status: 'pass', messages: [] },
      ],
    },
  })
}

beforeAll(async () => {
  api = await testApi()
  designer = await staffClient(api, 'designer@linksmyevent.com', 'designer')
  lead = await staffClient(api, 'lead@linksmyevent.com', 'lead_reviewer')
  support = await staffClient(api, 'support@linksmyevent.com', 'support')
  await storeBaseReport()
})
afterAll(() => api.dispose())

describe('opening the editor', () => {
  it('gives the live version, its parts, the approved fonts and no draft', async () => {
    const res = await designer.get(LOOK)
    expect(res.status).toBe(200)
    const body = await json(res)
    expect(body.design).toMatchObject({ slug: 'midnight-lace', name: 'Midnight Lace', version: '1.0.0' })
    expect(body.parts.map((p: { id: string }) => p.id)).toContain('names')
    expect(body.fonts.map((f: { id: string }) => f.id)).toContain('pinyon-script')
    expect(body.animations).toBe(false)
    expect(body.look).toEqual({ v: 1, parts: {} })
    expect(body.dropped).toEqual([])
  })

  it('is for the design team only', async () => {
    expect((await support.get(LOOK)).status).toBe(403)
  })
})

describe('Save and check', () => {
  it('runs the checks and carries the browser ones from the live version', async () => {
    const res = await designer.put(LOOK, { look: good })
    expect(res.status).toBe(200)
    const { report } = await json(res)
    expect(report.checks.filter((c: { status: string }) => c.status === 'fail')).toEqual([])
    expect(report.passed).toBe(true)
    expect(report.checks).toHaveLength(10)
    const carried = report.checks.filter((c: { id: number }) => [7, 9, 10].includes(c.id))
    expect(carried.map((c: { messages: string[] }) => c.messages)).toEqual([
      ['From version 1.0.0'],
      ['From version 1.0.0'],
      ['From version 1.0.0'],
    ])
    const audit = await api.db.select().from(schema.auditLog).all()
    expect(audit.at(-1)).toMatchObject({ action: 'template.look_save', targetId: 'midnight-lace' })
  })

  it('says plainly when words are hard to read, and won’t send it', async () => {
    const { report } = await json(await designer.put(LOOK, { look: hard }))
    expect(report.passed).toBe(false)
    const contrast = report.checks.find((c: { id: number }) => c.id === 8)
    expect(contrast.messages.join(' ')).toContain('Names: the words are hard to read on this background')
    const res = await designer.post(`${LOOK}/submit`)
    expect(res.status).toBe(409)
  })

  it('refuses a part the design doesn’t have, and anything that isn’t a look', async () => {
    const res = await designer.put(LOOK, { look: { v: 1, parts: { nowhere: { ink: '#000000' } } } })
    expect(res.status).toBe(400)
    expect((await json(res)).error.message).toBe('This design has no part called “nowhere”.')
    expect((await designer.put(LOOK, { look: { v: 1, parts: { names: { ink: 'red;}' } } } })).status).toBe(
      400,
    )
  })

  it('refuses animations until they are switched on', async () => {
    const anim = { v: 1, parts: { names: { anim: { preset: 'float', delay: 0.4, strength: 'normal' } } } }
    const off = await designer.put(LOOK, { look: anim })
    expect(off.status).toBe(400)
    expect((await json(off)).error.message).toBe('Animations aren’t switched on yet.')
    await api.db.insert(schema.featureFlags).values({ key: 'studio_animations', enabled: true })
    expect((await designer.put(LOOK, { look: anim })).status).toBe(200)
    expect((await json(await designer.get(LOOK))).animations).toBe(true)
    await api.d1.prepare("DELETE FROM feature_flags WHERE key = 'studio_animations'").run()
  })

  it('fails the browser checks when the live version has no stored report', async () => {
    await api.d1.prepare("DELETE FROM template_versions WHERE template_id = 'tpl_midnight-lace'").run()
    const { report } = await json(await designer.put(LOOK, { look: good }))
    expect(report.passed).toBe(false)
    const carried = report.checks.find((c: { id: number }) => c.id === 7)
    expect(carried).toMatchObject({ status: 'fail', messages: ['Not on file for version 1.0.0'] })
    expect((await designer.post(`${LOOK}/submit`)).status).toBe(409)
    await storeBaseReport()
  })
})

describe('the preview', () => {
  it('is the real page with the draft look and the chosen part outlined', async () => {
    const res = await designer.post(`${LOOK}/preview`, { look: good, highlight: 'names' })
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const html = await res.text()
    expect(html).toContain('<style id="lme-look">')
    expect(html).toContain(
      '[data-part="names"]{--bg:#FFF1E6 !important;background-color:#FFF1E6 !important;--ink:#231815 !important',
    )
    expect(html).toContain('[data-part="names"]{outline:')
  })
})

describe('Send for review', () => {
  it('saves the next version in review, with the look inside', async () => {
    expect((await designer.put(LOOK, { look: good })).status).toBe(200)
    const res = await designer.post(`${LOOK}/submit`)
    expect(res.status).toBe(200)
    expect((await json(res)).design).toMatchObject({ id: 'midnight-lace', version: '1.0.1' })
    const bundle = await api.kv.get<TemplateBundle>(kvKeys.template('midnight-lace', '1.0.1'), 'json')
    expect(bundle!.manifest.version).toBe('1.0.1')
    expect(JSON.parse(bundle!.files['look.json']!)).toEqual(good)
    const t = (await api.db.select().from(schema.templates).all()).find((x) => x.slug === 'midnight-lace')!
    expect(t.currentVersion).toBe('1.0.0')
    const v = (await api.db.select().from(schema.templateVersions).all()).find((x) => x.version === '1.0.1')!
    expect(v.checkReport).toMatchObject({ passed: true })
    expect((await json(await designer.get(LOOK))).look).toEqual(good)
    // Designs lists it as waiting for review, ready to publish.
    const { templates } = await json(await designer.get('/v1/admin/templates'))
    expect(templates.find((x: { slug: string }) => x.slug === 'midnight-lace')).toMatchObject({
      pendingVersion: '1.0.1',
      pendingReady: true,
    })
  })

  it('only a lead reviewer (or super admin) publishes it', async () => {
    const no = await designer.post('/v1/admin/templates/midnight-lace/publish', { version: '1.0.1' })
    expect(no.status).toBe(403)
    expect((await json(no)).error.message).toBe('Your role can’t do this. Ask a super admin.')
    const yes = await lead.post('/v1/admin/templates/midnight-lace/publish', { version: '1.0.1' })
    expect(yes.status).toBe(200)
  })

  it('refuses a draft made on an older live version, and opening again carries it over', async () => {
    await designer.put(LOOK, { look: good })
    // A new version goes live without the footer part.
    const base = (await api.kv.get<TemplateBundle>(kvKeys.template('midnight-lace', '1.0.1'), 'json'))!
    const next = {
      ...base,
      manifest: {
        ...base.manifest,
        version: '1.0.5',
        parts: base.manifest.parts.filter((p) => p.id !== 'footer'),
      },
    }
    await api.kv.put(kvKeys.template('midnight-lace', '1.0.5'), JSON.stringify(next))
    await api.d1.prepare("UPDATE templates SET current_version = '1.0.5' WHERE slug = 'midnight-lace'").run()
    const res = await designer.post(`${LOOK}/submit`)
    expect(res.status).toBe(409)
    expect((await json(res)).error.message).toBe(
      'The design changed since this look was made. Open the editor again to carry your changes over.',
    )
    const opened = await json(await designer.get(LOOK))
    expect(opened.design.version).toBe('1.0.5')
    expect(opened.dropped).toEqual(['footer'])
    expect(opened.look.parts.footer).toBeUndefined()
  })
})
