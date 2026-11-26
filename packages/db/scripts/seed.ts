/**
 * Prints seed SQL for local and staging databases. Safe to run twice (INSERT OR IGNORE).
 *   pnpm --filter @linksmyevent/db seed:local
 * SEED_ADMIN_EMAIL sets the first super admin (default admin@linksmyevent.com).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const now = new Date().toISOString()
const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@linksmyevent.com'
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

const launchSet: [id: string, name: string, occasions: string[], tier: 'free' | 'premium', tags: string[]][] =
  [
    ['royal', 'Royal', ['wedding', 'engagement'], 'premium', ['north-indian', 'petals', 'maroon']],
    ['kerala-kasavu', 'Kerala Kasavu', ['wedding', 'engagement'], 'premium', ['south-indian', 'gold']],
    ['chapel', 'Chapel', ['wedding', 'engagement', 'anniversary'], 'free', ['christian', 'minimal']],
    ['temple', 'Temple', ['wedding', 'engagement'], 'premium', ['traditional', 'marigold']],
    ['garden', 'Garden', ['wedding', 'engagement', 'baby_shower'], 'free', ['floral', 'daytime']],
    ['starry', 'Starry', ['birthday'], 'free', ['kids', 'night']],
    ['blossom', 'Blossom', ['baby_shower', 'birthday'], 'free', ['pink', 'floral']],
    ['silver', 'Silver', ['anniversary'], 'premium', ['silver', 'elegant']],
    ['festive', 'Festive', ['festive'], 'free', ['diwali', 'christmas', 'onam', 'eid']],
    [
      'minimal',
      'Minimal',
      ['wedding', 'engagement', 'birthday', 'baby_shower', 'anniversary', 'festive', 'other'],
      'free',
      ['clean'],
    ],
  ]

const sql: string[] = [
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
  ...launchSet.map(([id, name, occasions, tier, tags]) =>
    insert('templates', {
      id: `tpl_${id.replace(/-/g, '')}`.slice(0, 20),
      slug: id,
      name,
      occasions: JSON.stringify(occasions),
      tags: JSON.stringify(tags),
      tier,
      // Only templates that exist in templates/ and pass the checker are published.
      status: id === 'royal' || id === 'starter' ? 'published' : 'draft',
      current_version: id === 'royal' || id === 'starter' ? '1.0.0' : null,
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

console.log(sql.join('\n'))
