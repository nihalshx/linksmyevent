/**
 * Gives a design's sample page ("Try it live", the website's pictures and films) the couple photos from the
 * owner's own kit for that design, instead of the shared sample couple (owner, 29 Dec 2026). The photos in the
 * kits are of people who don't exist. Writes public/_demo/m/<id>/{400,800,1600}.webp and lists them in
 * src/demo-photos.json. Run with the kit's folder of photos and which photo goes where:
 *   node workers/render/scripts/demo-photos.mjs kingfisher-courtyard /path/to/photos \
 *     cover=couple story=walk album=steps,dusk_couple,hands,mandap,walk
 */
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../../..', import.meta.url).pathname
const sharp = createRequire(join(root, 'apps/site/'))('sharp')
const [design, folder, ...places] = process.argv.slice(2)
if (!design || !folder || !places.length) {
  console.error(
    'use: node demo-photos.mjs <design id> <folder> cover=<name> story=<name> album=<name>,<name>…',
  )
  process.exit(1)
}
const want = Object.fromEntries(places.map((p) => p.split('=')))
const out = join(root, 'workers/render/public/_demo/m')
const listFile = join(root, 'workers/render/src/demo-photos.json')
const list = JSON.parse(readFileSync(listFile, 'utf8'))
const fileOf = (name) =>
  ['png', 'webp', 'jpg', 'jpeg'].map((e) => join(folder, `${name}.${e}`)).find(existsSync)

const made = new Map()
let n = 0
async function photo(name, alt) {
  if (made.has(name)) return { ...made.get(name), alt }
  const file = fileOf(name)
  if (!file) throw new Error(`no photo called ${name} in ${folder}`)
  const id = `med_${design.replace(/[^a-z0-9]/g, '').slice(0, 30)}${String(++n).padStart(2, '0')}`
  const image = sharp(file).rotate()
  const meta = await image.metadata()
  const w = Math.min(1600, meta.width)
  const h = Math.round((meta.height * w) / meta.width)
  mkdirSync(join(out, id), { recursive: true })
  for (const size of [400, 800, 1600])
    await image
      .clone()
      .resize({ width: Math.min(size, meta.width) })
      .webp({ quality: 80 })
      .toFile(join(out, id, `${size}.webp`))
  made.set(name, { id, w, h })
  return { id, w, h, alt }
}

const entry = {}
if (want.cover) entry.cover = await photo(want.cover, 'The couple')
if (want.story) entry.story = await photo(want.story, 'The couple together')
if (want.album) {
  entry.album = []
  for (const name of want.album.split(',')) entry.album.push(await photo(name, 'A photo of the couple'))
}
list[design] = entry
writeFileSync(listFile, `${JSON.stringify(Object.fromEntries(Object.entries(list).sort()), null, 2)}\n`)
execFileSync('pnpm', ['exec', 'prettier', '--write', listFile], { cwd: root, stdio: 'inherit' })
console.log(`${design}: ${made.size} photos`)
