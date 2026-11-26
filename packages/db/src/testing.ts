/**
 * A real D1 database in memory (Miniflare runs the same SQLite engine as Cloudflare),
 * with every migration applied. For tests only.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Miniflare } from 'miniflare'
import { createDb } from './index'

const MIGRATIONS = join(import.meta.dirname, '..', 'migrations')

export function migrationStatements(): string[] {
  return readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .flatMap((f) => readFileSync(join(MIGRATIONS, f), 'utf8').split('--> statement-breakpoint'))
    .map((s) => s.trim())
    .filter(Boolean)
}

export async function createTestD1() {
  const mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response(null) } }',
    d1Databases: { DB: 'test' },
    kvNamespaces: ['KV'],
  })
  const d1 = await mf.getD1Database('DB')
  for (const statement of migrationStatements()) await d1.prepare(statement).run()
  const kv = await mf.getKVNamespace('KV')
  return {
    d1: d1 as unknown as D1Database,
    kv: kv as unknown as KVNamespace,
    db: createDb(d1 as unknown as D1Database),
    dispose: () => mf.dispose(),
  }
}
