/**
 * Generates the sample photos used by the sample data (soft abstract images, not real people),
 * at the three widths templates ask for. Output: sample-photos/<mediaId>/<width>.webp
 *   pnpm --filter @linksmyevent/template-kit photos
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const out = join(import.meta.dirname, '..', 'sample-photos')
const photos: [id: string, w: number, h: number, colors: [string, string, string]][] = [
  ['med_sample0001', 1600, 2000, ['#3d0f20', '#a8325a', '#f2c48d']],
  ['med_sample0002', 1200, 1200, ['#5a1830', '#e8a0b4', '#fbf1e4']],
  ['med_sample0003', 1600, 1067, ['#1f3b2c', '#c9a227', '#f6e7c1']],
  ['med_sample0004', 1200, 1600, ['#6e2340', '#d9b77a', '#fff4e0']],
  ['med_sample0005', 1600, 1067, ['#14193a', '#c96b4b', '#ffd66b']],
  ['med_sample0006', 1600, 1600, ['#4a2a10', '#e2c07a', '#fbf6e9']],
  ['med_sample0010', 1600, 1600, ['#14193a', '#3f5bd9', '#ffd66b']],
]

function rand(seed: number) {
  let s = seed
  return () => (s = (s * 9301 + 49297) % 233280) / 233280
}

function svg(w: number, h: number, [a, b, c]: [string, string, string], seed: number) {
  const r = rand(seed)
  const lights = Array.from({ length: 26 }, () => {
    const x = r() * w
    const y = r() * h * 0.9
    const size = (0.02 + r() * 0.09) * w
    return `<circle cx="${x}" cy="${y}" r="${size}" fill="${c}" opacity="${0.08 + r() * 0.3}"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
<filter id="blur"><feGaussianBlur stdDeviation="${w * 0.012}"/></filter></defs>
<rect width="100%" height="100%" fill="url(#g)"/><g filter="url(#blur)">${lights}</g>
<path d="M${w * 0.3} ${h} V${h * 0.55} a${w * 0.2} ${w * 0.2} 0 0 1 ${w * 0.4} 0 V${h}" fill="${a}" opacity=".55"/>
</svg>`
}

let seed = 11
for (const [id, w, h, colors] of photos) {
  const dir = join(out, id)
  mkdirSync(dir, { recursive: true })
  const base = sharp(Buffer.from(svg(w, h, colors, (seed += 7))))
  for (const width of [400, 800, 1600]) {
    await base
      .clone()
      .resize({ width: Math.min(width, w) })
      .webp({ quality: 72 })
      .toFile(join(dir, `${width}.webp`))
  }
  console.log(id)
}
