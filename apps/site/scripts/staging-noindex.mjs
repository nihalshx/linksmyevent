// Staging only (run by deploy:staging, after the build): the website's ready-made files are sent without
// the Worker, so the Worker's "do not list me" header (worker/noindex.ts) never reaches them. This adds
// the same header to the built _headers file. Production's build is never touched.
import { readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../dist/client/_headers', import.meta.url)
const text = readFileSync(file, 'utf8')
if (text.includes('X-Robots-Tag')) process.exit(0)
if (!/^\/\*\n/m.test(text))
  throw new Error('dist/client/_headers has no "/*" rule to add the staging header to')
writeFileSync(file, text.replace(/^\/\*\n/m, '/*\n  X-Robots-Tag: noindex, nofollow\n'))
console.log('staging: every ready-made file now says noindex')
