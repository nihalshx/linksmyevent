/**
 * Loads local dev data into KV: every template bundle, and the published snapshot of the seeded
 * event (packages/db seed: evt_seedpriyarahul). Then open http://priya-rahul.localhost:8788
 *   pnpm --filter @linksmyevent/render dev:data
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'

const root = join(import.meta.dirname, '..', '..', '..')
const dirs = [
  join(root, 'packages/template-kit/template'),
  ...(existsSync(join(root, 'templates'))
    ? readdirSync(join(root, 'templates'))
        .map((d) => join(root, 'templates', d))
        .filter((d) => existsSync(join(d, 'template.json')))
    : []),
]

const entries: { key: string; value: string }[] = []
const versions = new Map<string, string>()
for (const dir of dirs) {
  const bundle = buildBundle(dir)
  versions.set(bundle.manifest.id, bundle.manifest.version)
  entries.push({
    key: kvKeys.template(bundle.manifest.id, bundle.manifest.version),
    value: JSON.stringify(bundle),
  })
  console.log(`template ${bundle.manifest.id}@${bundle.manifest.version}`)
}

const content = JSON.parse(
  readFileSync(join(root, 'packages/content/samples/wedding-5-functions.json'), 'utf8'),
)
const templateId = versions.has(content.look.templateId) ? content.look.templateId : 'starter'
const snapshot: PublishedSnapshot = {
  eventId: 'evt_seedpriyarahul',
  workspaceId: 'wsp_seedcouple01',
  slug: 'priya-rahul',
  status: 'live',
  content,
  templateId,
  templateVersion: versions.get(templateId)!,
  plan: 'free',
  publishedAt: new Date().toISOString(),
}
entries.push({ key: kvKeys.published(snapshot.eventId), value: JSON.stringify(snapshot) })
entries.push({ key: kvKeys.slug(snapshot.slug), value: snapshot.eventId })
console.log(`event priya-rahul -> ${templateId}`)

const file = join(root, '.wrangler', 'kv-dev.json')
writeFileSync(file, JSON.stringify(entries))
execFileSync(
  'npx',
  [
    'wrangler',
    'kv',
    'bulk',
    'put',
    file,
    '--binding',
    'KV',
    '--local',
    '--persist-to',
    join(root, '.wrangler/state'),
  ],
  { cwd: join(root, 'workers/render'), stdio: 'inherit' },
)
