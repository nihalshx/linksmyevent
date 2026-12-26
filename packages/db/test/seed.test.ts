import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { seedSql } from '../scripts/seed-sql'
import { createTestD1 } from '../src/testing'

const repo = join(import.meta.dirname, '..', '..', '..')
const templatesDir = join(repo, 'templates')
/**
 * A design's manifest, and whether its folder holds a check report for this version. The report is written by
 * `pnpm check` and is not kept in git, so a fresh checkout (the build server) has none.
 */
function manifest(dir: string) {
  const m = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8')) as { id: string; version: string }
  const file = join(dir, 'check-report.json')
  const report = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
  return { ...m, checked: report?.template?.id === m.id && report?.template?.version === m.version }
}
/** Every design in templates/. The starter kit is for the design team only, never published (26 Dec 2026). */
const designs = [
  ...(existsSync(templatesDir)
    ? readdirSync(templatesDir)
        .filter((d) => existsSync(join(templatesDir, d, 'template.json')))
        .sort()
        .map((d) => manifest(join(templatesDir, d)))
    : []),
]

describe('seed', () => {
  it('publishes every design in templates/, not the starter kit, also over an older draft row with the same name', async () => {
    const t = await createTestD1()
    try {
      // A database seeded before the design was built: Chapel was listed as a draft with no version.
      await t.d1
        .prepare(
          "INSERT INTO templates (id, slug, name, occasions, tags, tier, status, current_version, created_at) VALUES ('tpl_chapel', 'chapel', 'Chapel', '[]', '[]', 'free', 'draft', NULL, '2026-11-01T00:00:00Z')",
        )
        .run()
      const sql = seedSql({ adminEmail: 'admin@example.com', now: '2026-11-29T00:00:00Z' })
      for (let run = 0; run < 2; run++)
        for (const s of sql.filter((x) => !x.startsWith('--'))) await t.d1.prepare(s).run()
      const rows = (
        await t.d1.prepare('SELECT slug, status, current_version FROM templates ORDER BY slug').all<{
          slug: string
          status: string
          current_version: string | null
        }>()
      ).results
      expect(rows.some((r) => r.slug === 'starter')).toBe(false)
      for (const d of designs)
        expect(rows.find((r) => r.slug === d.id)).toEqual({
          slug: d.id,
          status: 'published',
          current_version: d.version,
        })
    } finally {
      await t.dispose()
    }
  })
  it('stores each design’s check report for its version, so the studio can carry the browser checks', async () => {
    const t = await createTestD1()
    try {
      const sql = seedSql({ adminEmail: 'admin@example.com', now: '2026-11-29T00:00:00Z' }).filter(
        (x) => !x.startsWith('--'),
      )
      for (let run = 0; run < 2; run++) for (const s of sql) await t.d1.prepare(s).run()
      for (const d of designs) {
        const row = await t.d1
          .prepare(
            'SELECT v.check_report AS report FROM template_versions v JOIN templates t ON t.id = v.template_id WHERE t.slug = ? AND v.version = ?',
          )
          .bind(d.id, d.version)
          .first<{ report: string }>()
        // No report in the folder (a fresh checkout): nothing is stored, and the studio runs the checks itself.
        if (!d.checked) {
          expect(row).toBeNull()
          continue
        }
        const report = JSON.parse(row!.report)
        expect(report.passed).toBe(true)
        expect(report.checks.map((c: { id: number }) => c.id)).toEqual(expect.arrayContaining([7, 9, 10]))
      }
    } finally {
      await t.dispose()
    }
  })
  // A design moved to a new version after an earlier seed stored its report: the seed must not stop on the old row
  // (20 Dec 2026: `pnpm dev:data` failed with "UNIQUE constraint failed: template_versions.id").
  it('stores a new version’s report beside the report of an older version', async () => {
    const t = await createTestD1()
    try {
      const sql = seedSql({ adminEmail: 'admin@example.com', now: '2026-11-29T00:00:00Z' }).filter(
        (x) => !x.startsWith('--'),
      )
      for (const s of sql) await t.d1.prepare(s).run()
      // Make every stored report look like the one an earlier seed left for an older version (its id had no
      // version in it then).
      for (const d of designs)
        await t.d1
          .prepare(
            "UPDATE template_versions SET version = '0.0.1', id = ? WHERE template_id = (SELECT id FROM templates WHERE slug = ?)",
          )
          .bind(`tpv_seed${d.id.replace(/-/g, '')}`.slice(0, 24), d.id)
          .run()
      for (const s of sql) await t.d1.prepare(s).run()
      for (const d of designs.filter((x) => x.checked)) {
        const rows = await t.d1
          .prepare(
            'SELECT v.version FROM template_versions v JOIN templates t ON t.id = v.template_id WHERE t.slug = ? ORDER BY v.version',
          )
          .bind(d.id)
          .all<{ version: string }>()
        expect(rows.results.map((r) => r.version)).toEqual(['0.0.1', d.version].sort())
      }
    } finally {
      await t.dispose()
    }
  })

  it('keeps the free or premium choice made in admin', async () => {
    const t = await createTestD1()
    try {
      const sql = seedSql({ adminEmail: 'admin@example.com', now: '2026-11-29T00:00:00Z' }).filter(
        (x) => !x.startsWith('--'),
      )
      for (const s of sql) await t.d1.prepare(s).run()
      const slug = designs[0]!.id
      await t.d1.prepare("UPDATE templates SET tier = 'premium' WHERE slug = ?").bind(slug).run()
      for (const s of sql) await t.d1.prepare(s).run()
      const row = await t.d1
        .prepare('SELECT tier FROM templates WHERE slug = ?')
        .bind(slug)
        .first<{ tier: string }>()
      expect(row?.tier).toBe('premium')
    } finally {
      await t.dispose()
    }
  })
  it('gives the sample couple a page in a design that exists', async () => {
    const t = await createTestD1()
    try {
      for (const s of seedSql({ adminEmail: 'admin@example.com', now: '2026-11-29T00:00:00Z' }).filter(
        (x) => !x.startsWith('--'),
      ))
        await t.d1.prepare(s).run()
      const row = await t.d1
        .prepare("SELECT draft_content FROM events WHERE slug = 'priya-rahul'")
        .first<{ draft_content: string }>()
      const look = JSON.parse(row!.draft_content).look
      expect(designs.map((d) => d.id)).toContain(look.templateId)
    } finally {
      await t.dispose()
    }
  })
})
