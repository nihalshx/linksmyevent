/**
 * Makes the small copies of the design pictures in public/designs/ for phones (pnpm covers). Run after adding
 * or changing a cover or a page picture:
 *   <id>.webp → <id>-450.webp, -300.webp  450 and 300 px wide, for phones and the small phones on the home page
 *   <id>-page.webp → <id>-page-200.webp  200 px wide, for the page beside the phone on a design card (114 px)
 */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const dir = new URL('../public/designs/', import.meta.url).pathname
const files = readdirSync(dir)
const jobs = [
  ...files
    .filter((f) => /^[\w-]+\.webp$/.test(f) && !/-(300|450|page|page-200)\.webp$/.test(f))
    .flatMap((f) => [
      [f, '-450', 450],
      [f, '-300', 300],
    ]),
  ...files.filter((f) => /-page\.webp$/.test(f)).map((f) => [f, '-200', 200]),
]
for (const [f, suffix, width] of jobs) {
  const out = join(dir, f.replace(/\.webp$/, `${suffix}.webp`))
  const info = await sharp(join(dir, f)).resize({ width }).webp({ quality: 78, effort: 6 }).toFile(out)
  console.log(`${f} → ${out.split('/').pop()} (${Math.round(info.size / 1024)} KB)`)
}
