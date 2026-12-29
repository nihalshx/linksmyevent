/**
 * `pnpm --filter @linksmyevent/template-kit staging-sync` (run by the Deploy workflow, on staging only): staging
 * shows what the project holds, without anyone uploading by hand (owner, 29 Dec 2026: "publish everything as
 * premium, don't worry about that").
 *
 *  - Every design in templates/ that staging has never seen is checked, uploaded and published, at the tier its
 *    template.json names. A design staging already knows is left alone: a new version of a live design still goes
 *    through admin → Designs, so live pages change only when someone decides it.
 *  - Every song in library/songs/ (an MP3 and its name in songs.json) that is not in the song library is added.
 *
 * Production is never touched: there, designs are uploaded and published by a person (docs/07-launch.md).
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { d1Query, d1Run, kvPut, r2Put, sqlValue } from '@linksmyevent/db/cli'
import { upload } from './upload'

const root = join(import.meta.dirname, '..', '..', '..')
const target = process.argv[2]
if (target !== 'staging') {
  console.log(`staging-sync does nothing for "${target ?? ''}": designs and songs go to production by hand.`)
  process.exit(0)
}

/** The API rewrites the website's list of designs (site:designs) on its next 10-minute tick when this is set. */
const STALE_KEY = 'site:designs:stale'

let published = 0
for (const id of readdirSync(join(root, 'templates')).sort()) {
  const dir = join(root, 'templates', id)
  if (!existsSync(join(dir, 'template.json'))) continue
  const manifest = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8')) as {
    id: string
    version: string
  }
  const [known] = d1Query<{ status: string }>(
    'staging',
    `SELECT status FROM templates WHERE slug = ${sqlValue(manifest.id)}`,
  )
  if (known) continue
  await upload(dir, ['--env', 'staging', '--no-lighthouse'])
  d1Run(
    'staging',
    `UPDATE templates SET status = 'published', current_version = ${sqlValue(manifest.version)} WHERE slug = ${sqlValue(manifest.id)};`,
  )
  console.log(`Published ${manifest.id} ${manifest.version} on staging.`)
  published++
}
if (published) kvPut('staging', STALE_KEY, new Date().toISOString())

const songsDir = join(root, 'library', 'songs')
const songs = existsSync(join(songsDir, 'songs.json'))
  ? (JSON.parse(readFileSync(join(songsDir, 'songs.json'), 'utf8')) as {
      file: string
      name: string
      seconds: number
    }[])
  : []
for (const song of songs) {
  const bytes = readFileSync(join(songsDir, song.file))
  // The same file always gets the same id, so a second run adds nothing.
  const id = `med_${createHash('sha256').update(bytes).digest('hex').slice(0, 21)}`
  const [have] = d1Query<{ id: string }>('staging', `SELECT id FROM site_media WHERE id = ${sqlValue(id)}`)
  if (have) continue
  r2Put('staging', `site/${id}/song.mp3`, bytes, 'audio/mpeg')
  d1Run(
    'staging',
    `INSERT INTO site_media (id, kind, name, r2_key, bytes, width, height, seconds, created_by, created_at)
VALUES (${sqlValue(id)}, 'song', ${sqlValue(song.name)}, ${sqlValue(`site/${id}`)}, ${bytes.length}, 0, 0, ${Math.round(song.seconds)}, 'deploy', ${sqlValue(new Date().toISOString())});`,
  )
  console.log(`Added the song "${song.name}" to staging's library.`)
}
