import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { seedSql } from '../scripts/seed-sql'
import { createTestD1 } from '../src/testing'

const templatesDir = join(import.meta.dirname, '..', '..', '..', 'templates')
const designs = readdirSync(templatesDir)
  .sort()
  .map(
    (d) =>
      JSON.parse(readFileSync(join(templatesDir, d, 'template.json'), 'utf8')) as {
        id: string
        version: string
      },
  )

describe('seed', () => {
  it('publishes every design in templates/, also over an older draft row with the same name', async () => {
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
})
