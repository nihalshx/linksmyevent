/**
 * Loads local dev data into KV: every template bundle, and the published snapshot of the seeded
 * event (packages/db seed: evt_seedpriyarahul). Then open http://priya-rahul.localhost:8788
 *   pnpm --filter @linksmyevent/render dev:data
 */
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { FREE_DESIGN } from '@linksmyevent/content'
import { kvKeys, splitStored, type PublishedSnapshot, type StoredFile } from '@linksmyevent/renderer'
import { buildBundle } from '@linksmyevent/template-kit'

const root = join(import.meta.dirname, '..', '..', '..')
const dirs = [
  // The design team's starter kit: tests and the studio use it; it is never offered to couples.
  join(root, 'packages/template-kit/template'),
  ...(existsSync(join(root, 'templates'))
    ? readdirSync(join(root, 'templates'))
        .map((d) => join(root, 'templates', d))
        .filter((d) => existsSync(join(d, 'template.json')))
    : []),
]

const entries: { key: string; value: string }[] = []
const films: StoredFile[] = []
const versions = new Map<string, string>()
for (const dir of dirs) {
  // Films go to file storage (put below with the sample photos); the bundle keeps only where they are.
  const split = splitStored(buildBundle(dir))
  const bundle = split.bundle
  films.push(...split.stored)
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
const templateId = versions.has(content.look.templateId) ? content.look.templateId : FREE_DESIGN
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

// Sample photos for the seeded page, at the R2 keys the render worker reads.
const photos = join(root, 'packages/template-kit/sample-photos')
// One folder per photo (sizes.json beside them lists their sizes for the server's checker).
const puts = readdirSync(photos, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .flatMap((id) =>
    [400, 800, 1600].map((w) => [
      `lme-media-dev/media/${snapshot.workspaceId}/${snapshot.eventId}/${id}/${w}.webp`,
      join(photos, id, `${w}.webp`),
    ]),
  )
const exec = promisify(execFile)
// Parallel puts share one local store and now and then one is refused (500); try that one again.
const run = async (...args: Parameters<typeof exec>) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await exec(...args)
    } catch (e) {
      if (attempt === 3) throw e
      await new Promise((r) => setTimeout(r, 300 * attempt))
    }
  }
}
for (let i = 0; i < puts.length; i += 6) {
  await Promise.all(
    puts.slice(i, i + 6).map(([key, path]) =>
      run(
        'npx',
        [
          'wrangler',
          'r2',
          'object',
          'put',
          key!,
          '--file',
          path!,
          '--content-type',
          'image/webp',
          '--local',
          '--persist-to',
          join(root, '.wrangler/state'),
        ],
        {
          cwd: join(root, 'workers/render'),
        },
      ),
    ),
  )
}
console.log(`${puts.length} sample photos in local R2`)

// Designs' films, at the keys the render worker reads them from.
if (films.length) {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const tmp = mkdtempSync(join(tmpdir(), 'lme-films-'))
  try {
    for (const [i, film] of films.entries()) {
      const path = join(tmp, `${i}.bin`)
      writeFileSync(path, film.bytes)
      await run(
        'npx',
        [
          'wrangler',
          'r2',
          'object',
          'put',
          `lme-media-dev/${film.key}`,
          '--file',
          path,
          '--content-type',
          film.mime,
          '--local',
          '--persist-to',
          join(root, '.wrangler/state'),
        ],
        { cwd: join(root, 'workers/render') },
      )
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  console.log(`${films.length} design films in local R2`)
}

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
