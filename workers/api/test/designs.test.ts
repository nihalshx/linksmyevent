import { join } from 'node:path'
import { schema } from '@linksmyevent/db'
import { kvKeys } from '@linksmyevent/renderer'
import { readDirFiles } from '@linksmyevent/template-kit'
import { zipSync } from 'fflate'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { stepAt, totpCode } from '../src/admin/totp'
import { signPreview } from '../src/signed'
import { ADMIN, testApi } from './helpers'

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any
const root = join(import.meta.dirname, '..', '..', '..')
// Midnight Lace's files, without any check-report.json an earlier `pnpm check` left in the folder.
const { 'check-report.json': _stale, ...simple } = readDirFiles(join(root, 'packages/template-kit/template'))
const enc = new TextEncoder()
const MISSING_REPORT = 'Run pnpm check before zipping, so the report is inside.'

/** The designer's own `pnpm check` report: the three browser checks, passed unless told otherwise. */
function designerReport(id: string, version: string, status: Record<number, string> = {}) {
  const check = (n: number, name: string) => ({ id: n, name, status: status[n] ?? 'pass', messages: [] })
  return {
    template: { id, version },
    passed: !Object.values(status).includes('fail'),
    checks: [
      check(7, 'Lighthouse mobile (performance 95, accessibility 100)'),
      check(9, 'Works with reduced motion'),
      check(10, 'No sideways scroll on phones'),
    ],
    generatedAt: '2026-11-29T10:00:00.000Z',
  }
}

/** Midnight Lace's files as a new design, zipped like a designer would. */
function designZip(
  opts: {
    id?: string
    version?: string
    report?: unknown
    folder?: string
    drop?: string[]
    extra?: Record<string, string>
  } = {},
) {
  const id = opts.id ?? 'garden'
  const version = opts.version ?? '0.1.0'
  const manifest = JSON.parse(new TextDecoder().decode(simple['template.json']!))
  const files: Record<string, Uint8Array> = {
    ...simple,
    'template.json': enc.encode(JSON.stringify({ ...manifest, id, version, name: 'Garden' })),
  }
  for (const d of opts.drop ?? []) delete files[d]
  const report = opts.report === undefined ? designerReport(id, version) : opts.report
  if (report) files['check-report.json'] = enc.encode(JSON.stringify(report))
  for (const [p, body] of Object.entries(opts.extra ?? {})) files[p] = enc.encode(body)
  const prefix = opts.folder ? `${opts.folder}/` : ''
  return zipSync(Object.fromEntries(Object.entries(files).map(([p, b]) => [prefix + p, b])))
}

let api: Api
let designer: Client
let lead: Client
let moderator: Client

/** A staff member signed in to admin with 2-step login done. */
async function staff(email: string, role: 'designer' | 'lead_reviewer' | 'moderator', id: string) {
  const client = await api.signIn(email, ADMIN)
  const me = (await api.db.select().from(schema.users).all()).find((u) => u.email === email)!
  await api.db.insert(schema.staff).values({ id, userId: me.id, role })
  const { secret } = await json(await client.post('/v1/admin/2fa/setup'))
  await client.post('/v1/admin/2fa/enable', { code: await totpCode(secret, stepAt()) })
  return client
}

const upload = (client: Client, zip: Uint8Array, name = 'garden.zip') => {
  const form = new FormData()
  form.set('file', new File([zip], name, { type: 'application/zip' }))
  return client.form('/v1/admin/designs/upload', form)
}

beforeAll(async () => {
  api = await testApi()
  designer = await staff('designer@linksmyevent.com', 'designer', 'stf_designer001')
  // Publishing and design details are for lead reviewers (build roadmap Part 8, board StudioTeam).
  lead = await staff('lead@linksmyevent.com', 'lead_reviewer', 'stf_leadrevw001')
  moderator = await staff('moderator@linksmyevent.com', 'moderator', 'stf_moderat001')
})
afterAll(() => api.dispose())

describe('design uploads in admin', () => {
  it('checks a design and keeps it for review, with the browser checks from the designer', async () => {
    const res = await upload(designer, designZip())
    expect(res.status).toBe(200)
    const body = await json(res)
    expect(body.design).toEqual({ id: 'garden', name: 'Garden', version: '0.1.0', status: 'in_review' })
    expect(body.report.passed).toBe(true)
    expect(body.report.checks.map((c: { id: number }) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    const fromDesigner = body.report.checks.filter((c: { from?: string }) => c.from === 'designer')
    expect(fromDesigner.map((c: { id: number }) => c.id)).toEqual([7, 9, 10])
    expect(await api.kv.get(kvKeys.template('garden', '0.1.0'))).toBeTruthy()
    const row = (await api.db.select().from(schema.templates).all()).find((t) => t.slug === 'garden')!
    expect(row).toMatchObject({ name: 'Garden', status: 'in_review', currentVersion: '0.1.0' })
    const logged = (await api.db.select().from(schema.auditLog).all()).filter(
      (a) => a.action === 'template.upload',
    )
    expect(logged.at(-1)).toMatchObject({ targetId: 'garden', details: { version: '0.1.0' } })
  })

  it('accepts a zip with the design in one folder', async () => {
    const res = await upload(designer, designZip({ id: 'meadow', folder: 'meadow' }))
    expect(res.status).toBe(200)
  })

  it('asks for the designer’s own check report', async () => {
    const res = await upload(designer, designZip({ id: 'nore', report: null }))
    expect(res.status).toBe(422)
    expect(await json(res)).toMatchObject({ error: { code: 'report_missing', message: MISSING_REPORT } })
  })

  it('refuses a report for another version', async () => {
    const res = await upload(designer, designZip({ id: 'older', report: designerReport('older', '0.0.9') }))
    expect(res.status).toBe(422)
    expect((await json(res)).error.code).toBe('report_mismatch')
  })

  it('refuses a failed browser check, and saves nothing', async () => {
    const res = await upload(
      designer,
      designZip({ id: 'slow', report: designerReport('slow', '0.1.0', { 7: 'fail' }) }),
    )
    expect(res.status).toBe(422)
    const body = await json(res)
    expect(body.error.code).toBe('checks_failed')
    expect(body.report.checks.find((c: { id: number }) => c.id === 7)).toMatchObject({
      status: 'fail',
      from: 'designer',
    })
    expect(await api.kv.get(kvKeys.template('slow', '0.1.0'))).toBeNull()
  })

  it('lists every problem when a check fails, and saves nothing', async () => {
    const res = await upload(designer, designZip({ id: 'broken', drop: ['sections/faq.liquid'] }))
    expect(res.status).toBe(422)
    const body = await json(res)
    expect(body.report.checks.find((c: { id: number }) => c.id === 1).messages).toContain(
      'Missing sections/faq.liquid',
    )
    expect(await api.kv.get(kvKeys.template('broken', '0.1.0'))).toBeNull()
  })

  it('never replaces a live version', async () => {
    expect((await lead.post('/v1/admin/templates/garden/publish', { version: '0.1.0' })).status).toBe(200)
    const res = await upload(designer, designZip())
    expect(res.status).toBe(409)
    expect((await json(res)).error.message).toContain("is live on couples' pages")
  })

  it('lets only designers and super admins upload', async () => {
    expect((await upload(moderator, designZip({ id: 'nope' }))).status).toBe(403)
  })

  it('refuses files outside the design folder', async () => {
    const res = await upload(designer, designZip({ id: 'sneaky', extra: { '../evil.txt': 'x' } }))
    expect(res.status).toBe(400)
    expect((await json(res)).error.code).toBe('bad_zip')
  })

  it('makes a private preview link for any version, valid for an hour', async () => {
    await upload(designer, designZip({ id: 'garden', version: '0.2.0' }))
    const res = await designer.post('/v1/admin/designs/garden/preview-link', { version: '0.2.0' })
    expect(res.status).toBe(200)
    const link = await json(res)
    expect(link.palettes).toEqual([
      { id: 'light', name: 'Light' },
      { id: 'night', name: 'Night' },
    ])
    const url = new URL(link.url)
    expect(url.origin + url.pathname).toBe('http://localhost:8788/_demo/garden')
    expect(url.searchParams.get('version')).toBe('0.2.0')
    const ask = (q: string) =>
      api.app.request(`http://localhost:8787/v1/public/designs/garden?${q}`, {}, api.env)
    const ok = await ask(url.searchParams.toString())
    expect(ok.status).toBe(200)
    expect((await json(ok)).design).toMatchObject({ id: 'garden', version: '0.2.0' })
    url.searchParams.set('sig', '0'.repeat(64))
    expect((await ask(url.searchParams.toString())).status).toBe(404)
    const past = Math.floor(Date.now() / 1000) - 10
    const old = await signPreview(api.env.BETTER_AUTH_SECRET, 'garden', '0.2.0', past)
    expect((await ask(`version=0.2.0&exp=${past}&sig=${old}`)).status).toBe(404)
    // Without a link, only the published version is described.
    expect((await json(await ask(''))).design.version).toBe('0.1.0')
  })

  it('corrects a design’s name and occasions, and logs it', async () => {
    const res = await lead.patch('/v1/admin/templates/garden', {
      name: 'Garden party',
      occasions: ['birthday', 'other'],
    })
    expect(res.status).toBe(200)
    const row = (await api.db.select().from(schema.templates).all()).find((t) => t.slug === 'garden')!
    expect(row).toMatchObject({ name: 'Garden party', occasions: ['birthday', 'other'] })
    const logged = (await api.db.select().from(schema.auditLog).all()).filter(
      (a) => a.action === 'template.details',
    )
    expect(logged).toHaveLength(1)
    expect((await lead.patch('/v1/admin/templates/garden', { occasions: ['party'] })).status).toBe(400)
  })
})
