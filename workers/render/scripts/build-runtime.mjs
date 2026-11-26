// Builds the scripts every event page loads, into public/_lme/ (served as static assets). Run by wrangler.
//   motion.js  the animation presets (templates import it through the page's import map)
//   page.js    Linksmyevent's page script; imports motion.js the same way, so there is one engine
import { build } from 'esbuild'

const out = (f) => new URL(`../public/_lme/${f}`, import.meta.url).pathname
const common = { bundle: true, format: 'esm', target: 'es2020', minify: true, legalComments: 'none' }

await build({
  ...common,
  entryPoints: [new URL('../../../packages/motion/src/index.ts', import.meta.url).pathname],
  outfile: out('motion.js'),
})
await build({
  ...common,
  entryPoints: [new URL('../runtime/page.ts', import.meta.url).pathname],
  outfile: out('page.js'),
  external: ['@linksmyevent/motion'],
})
