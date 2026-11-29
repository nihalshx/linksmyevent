/**
 * The seed's SQL (printed by seed.ts). Every design in templates/ is written as published at its
 * manifest version, also over an older row with the same slug, so a local or staging database always
 * offers exactly the launch set.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const samples = join(import.meta.dirname, '..', '..', 'content', 'samples')
const wedding = readFileSync(join(samples, 'wedding-5-functions.json'), 'utf8')

const q = (v: string | number | boolean | null): string =>
  v === null
    ? 'NULL'
    : typeof v === 'number'
      ? String(v)
      : typeof v === 'boolean'
        ? v
          ? '1'
          : '0'
        : `'${v.replace(/'/g, "''")}'`
const insert = (table: string, row: Record<string, string | number | boolean | null>) =>
  `INSERT OR IGNORE INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.values(row).map(q).join(', ')});`
/** Designs: insert, or bring an existing row with the same slug up to date (status, version, details). */
const upsertTemplate = (row: Record<string, string | number | boolean | null>) =>
  insert('templates', row)
    .replace('INSERT OR IGNORE', 'INSERT')
    .replace(
      /;$/,
      ' ON CONFLICT(slug) DO UPDATE SET name = excluded.name, occasions = excluded.occasions, tags = excluded.tags, tier = excluded.tier, status = excluded.status, current_version = excluded.current_version;',
    )

/** The launch set: every design in templates/ (each passes the template checker before it is committed). */
const templatesDir = join(import.meta.dirname, '..', '..', '..', 'templates')
const launchSet = readdirSync(templatesDir)
  .filter((d) => existsSync(join(templatesDir, d, 'template.json')))
  .sort()
  .map(
    (d) =>
      JSON.parse(readFileSync(join(templatesDir, d, 'template.json'), 'utf8')) as {
        id: string
        name: string
        version: string
        occasions: string[]
        tier: 'free' | 'premium'
        tags: string[]
      },
  )

/** Every seed statement, in order. */
export function seedSql({ adminEmail, now }: { adminEmail: string; now: string }): string[] {
  return [
    '-- Linksmyevent seed data',
    insert('users', {
      id: 'usr_seedadmin001',
      email: adminEmail,
      name: 'Linksmyevent Admin',
      email_verified: true,
      created_at: now,
      updated_at: now,
    }),
    insert('staff', {
      id: 'stf_seedadmin001',
      user_id: 'usr_seedadmin001',
      role: 'super_admin',
      two_factor_enabled: false,
      created_at: now,
    }),
    insert('feature_flags', { key: 'beta_unlimited', enabled: true, rules: '{}' }),
    ...launchSet.map(({ id, name, version, occasions, tier, tags }) =>
      upsertTemplate({
        id: `tpl_${id.replace(/-/g, '')}`.slice(0, 20),
        slug: id,
        name,
        occasions: JSON.stringify(occasions),
        tags: JSON.stringify(tags),
        tier,
        status: 'published',
        current_version: version,
        created_by: 'stf_seedadmin001',
        created_at: now,
      }),
    ),
    // A sample couple with a live page, for the renderer and app in dev: http://priya-rahul.localhost:8788
    insert('users', {
      id: 'usr_seedcouple01',
      email: 'priya@example.com',
      name: 'Priya Menon',
      email_verified: true,
      created_at: now,
      updated_at: now,
    }),
    insert('workspaces', {
      id: 'wsp_seedcouple01',
      name: 'Priya’s events',
      kind: 'personal',
      owner_user_id: 'usr_seedcouple01',
      plan_id: 'free',
      created_at: now,
    }),
    insert('workspace_members', {
      workspace_id: 'wsp_seedcouple01',
      user_id: 'usr_seedcouple01',
      role: 'owner',
      created_at: now,
    }),
    insert('events', {
      id: 'evt_seedpriyarahul',
      workspace_id: 'wsp_seedcouple01',
      slug: 'priya-rahul',
      occasion: 'wedding',
      title: JSON.parse(wedding).title,
      status: 'live',
      draft_content: JSON.stringify(JSON.parse(wedding)),
      published_at: now,
      main_date: JSON.parse(wedding).mainDate,
      created_at: now,
      updated_at: now,
    }),
  ]
}
