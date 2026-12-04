/**
 * Makes the small copy of each design cover (public/designs/<id>.webp → <id>-300.webp, 300 px wide) for the
 * small phones on the home page. Run after adding or changing a cover: pnpm --filter @linksmyevent/site covers
 */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const dir = new URL('../public/designs/', import.meta.url).pathname
for (const f of readdirSync(dir).filter(
  (f) => /^[\w-]+\.webp$/.test(f) && !/-(300|page|countdown|functions|rsvp)\.webp$/.test(f),
)) {
  const out = join(dir, f.replace(/\.webp$/, '-300.webp'))
  const info = await sharp(join(dir, f)).resize({ width: 300 }).webp({ quality: 78, effort: 6 }).toFile(out)
  console.log(`${f} → ${out.split('/').pop()} (${Math.round(info.size / 1024)} KB)`)
}
