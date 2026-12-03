import { join } from 'node:path'
import { schema } from '@linksmyevent/db'
import { createTestD1 } from '@linksmyevent/db/testing'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildBundle } from '../src/bundle'
import type { CheckReport } from '../src/check/types'
import { uploadProblem, uploadSql } from '../src/upload'

const starter = buildBundle(join(import.meta.dirname, '..', 'template'))
const passed: CheckReport = {
  template: { id: 'x', version: '1' },
  passed: true,
  checks: [],
  generatedAt: '2026-11-27T00:00:00Z',
}
const as = (id: string, version: string) => ({
  ...starter,
  manifest: { ...starter.manifest, id, name: id, version },
})

let t: Awaited<ReturnType<typeof createTestD1>>
const run = async (sql: string) => {
  for (const s of sql
    .split(/;\n/)
    .map((x) => x.trim())
    .filter(Boolean))
    await t.d1.prepare(s).run()
}
beforeAll(async () => {
  t = await createTestD1()
  await t.db.insert(schema.templates).values({
    id: 'tpl_royal',
    slug: 'royal',
    name: 'Royal',
    occasions: ['wedding'],
    status: 'published',
    currentVersion: '1.0.0',
  })
})
afterAll(() => t.dispose())

describe('design upload (task 1.25)', () => {
  it('needs the checker to pass, and never replaces a live version', () => {
    expect(uploadProblem(as('garden', '0.1.0'), undefined, { ...passed, passed: false })).toMatch(
      /didn't pass the checker/,
    )
    expect(
      uploadProblem(as('royal', '1.0.0'), { status: 'published', current_version: '1.0.0' }, passed),
    ).toMatch(/is live on couples' pages and can't be replaced/)
    expect(
      uploadProblem(as('royal', '1.1.0'), { status: 'published', current_version: '1.0.0' }, passed),
    ).toBeNull()
    expect(
      uploadProblem(as('garden', '0.1.0'), { status: 'in_review', current_version: '0.1.0' }, passed),
    ).toBeNull()
  })

  it('refuses a design whose SVG picture carries script', () => {
    const withSvg = (svg: string) => ({
      ...as('garden', '0.1.0'),
      assets: { 'assets/flower.svg': { mime: 'image/svg+xml', base64: btoa(svg) } },
    })
    const bad = [
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><SCRIPT href="x.js"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><path d="M0 0"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"><path d="M0 0"/></a></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><iframe src="x"/></foreignObject></svg>',
    ]
    for (const svg of bad)
      expect(uploadProblem(withSvg(svg), undefined, passed)).toMatch(
        /assets\/flower\.svg has script in it\. Export the picture again as a plain SVG/,
      )
    const plain = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h10" stroke="#C2410C"/></svg>'
    expect(uploadProblem(withSvg(plain), undefined, passed)).toBeNull()
  })

  it('won’t put a version over 1 MB on a design that is Free in admin', () => {
    const heavy = { ...passed, weightKb: 1500 }
    const live = { status: 'published', current_version: '1.0.0' }
    expect(uploadProblem(as('royal', '1.1.0'), { ...live, tier: 'free' }, heavy)).toBe(
      'royal 1.1.0 weighs about 1.5 MB, but royal is Free in admin and free designs must stay under 1 MB. Make the pictures smaller, or make it Premium in admin first.',
    )
    expect(uploadProblem(as('royal', '1.1.0'), { ...live, tier: 'premium' }, heavy)).toBeNull()
    expect(
      uploadProblem(as('royal', '1.1.0'), { ...live, tier: 'free' }, { ...passed, weightKb: 900 }),
    ).toBeNull()
  })

  it('puts a new design up for review', async () => {
    await run(uploadSql(as('garden', '0.1.0'), passed))
    const garden = (await t.db.select().from(schema.templates).all()).find((r) => r.slug === 'garden')!
    expect(garden).toMatchObject({ status: 'in_review', currentVersion: '0.1.0', name: 'garden' })
    const versions = await t.db.select().from(schema.templateVersions).all()
    expect(versions).toMatchObject([
      { templateId: garden.id, version: '0.1.0', r2Key: 'kv:tpl:garden@0.1.0' },
    ])
    // uploading the same version again (fixing it before review) doesn't add a second row
    await run(uploadSql(as('garden', '0.1.0'), passed))
    expect(await t.db.select().from(schema.templateVersions).all()).toHaveLength(1)
  })

  it('keeps a live design live at its version while a new one waits', async () => {
    await run(uploadSql(as('royal', '1.1.0'), passed))
    const royal = (await t.db.select().from(schema.templates).all()).find((r) => r.slug === 'royal')!
    expect(royal).toMatchObject({ status: 'published', currentVersion: '1.0.0' })
    expect(
      (await t.db.select().from(schema.templateVersions).all()).some(
        (v) => v.templateId === 'tpl_royal' && v.version === '1.1.0',
      ),
    ).toBe(true)
  })

  it('keeps the free or premium choice made in admin when a new version is uploaded', async () => {
    await t.d1.prepare("UPDATE templates SET tier = 'premium' WHERE slug = 'garden'").run()
    await run(uploadSql(as('garden', '0.2.0'), passed)) // the starter's template.json says free
    const garden = (await t.db.select().from(schema.templates).all()).find((r) => r.slug === 'garden')!
    expect(garden.tier).toBe('premium')
  })

  it('writes names with quotes safely', async () => {
    const tricky = {
      ...as('kasavu', '1.0.0'),
      manifest: { ...as('kasavu', '1.0.0').manifest, name: "Amma's Kasavu" },
    }
    await run(uploadSql(tricky, passed))
    expect((await t.db.select().from(schema.templates).all()).find((r) => r.slug === 'kasavu')!.name).toBe(
      "Amma's Kasavu",
    )
  })
})
