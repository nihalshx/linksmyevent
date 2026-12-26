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
      ' ON CONFLICT(slug) DO UPDATE SET name = excluded.name, occasions = excluded.occasions, tags = excluded.tags, status = excluded.status, current_version = excluded.current_version;',
    )

type Manifest = {
  id: string
  name: string
  version: string
  occasions: string[]
  tier: 'free' | 'premium'
  tags: string[]
  palettes: { id: string }[]
}
const repo = join(import.meta.dirname, '..', '..', '..')
const templatesDir = join(repo, 'templates')
/** A design folder's manifest, with its own check report when it has one (written by pnpm check). */
const manifest = (dir: string) => {
  const m = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8')) as Manifest
  const file = join(dir, 'check-report.json')
  const report = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as CheckReport) : null
  return {
    ...m,
    report: report?.template?.id === m.id && report.template.version === m.version ? report : null,
  }
}
type CheckReport = { template?: { id?: string; version?: string }; passed?: boolean }
/** The launch set: every design in templates/ (each passes the checker). */
/** One id for each design version, so a new version's report sits beside the older one's (never over it). */
const seedVersionId = (id: string, version: string) =>
  `tpv_seed${id.replace(/-/g, '')}`.slice(0, 18) + version.replace(/\D/g, '').slice(0, 6)

const launchSet: (Manifest & { report: CheckReport | null })[] = [
  ...(existsSync(templatesDir)
    ? readdirSync(templatesDir)
        .filter((d) => existsSync(join(templatesDir, d, 'template.json')))
        .sort()
        .map((d) => manifest(join(templatesDir, d)))
    : []),
]
const templateId = (slug: string) => `tpl_${slug.replace(/-/g, '')}`.slice(0, 20)

/** The sample wedding, in its own design if that is in the launch set, else in the free one. */
function sampleCouplePage() {
  const content = JSON.parse(wedding)
  const free = launchSet.find((d) => d.tier === 'free')
  if (free && !launchSet.some((d) => d.id === content.look.templateId))
    content.look = { ...content.look, templateId: free.id, palette: free.palettes[0]!.id }
  return content
}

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
    // Payments stay hidden until the owner turns this on (plan 2026-12-03-payments).
    insert('feature_flags', { key: 'payments_on', enabled: false, rules: '{}' }),
    ...launchSet.map(({ id, name, version, occasions, tier, tags }) =>
      upsertTemplate({
        id: templateId(id),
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
    // Each version's check report (the studio carries checks 7, 9 and 10 from it, build roadmap Part 8).
    ...launchSet.flatMap(({ id, version, report }) =>
      report
        ? [
            `INSERT INTO template_versions (id, template_id, version, r2_key, manifest, check_report, created_at) SELECT ${q(seedVersionId(id, version))}, t.id, ${q(version)}, ${q(`kv:tpl:${id}@${version}`)}, '{}', ${q(JSON.stringify(report))}, ${q(now)} FROM templates t WHERE t.slug = ${q(id)} ON CONFLICT(template_id, version) DO UPDATE SET check_report = excluded.check_report;`,
          ]
        : [],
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
      draft_content: JSON.stringify(sampleCouplePage()),
      published_at: now,
      main_date: JSON.parse(wedding).mainDate,
      created_at: now,
      updated_at: now,
    }),
  ]
}
