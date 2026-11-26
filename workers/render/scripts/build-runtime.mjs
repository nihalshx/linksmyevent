// Bundles runtime/page.ts into public/_lme/page.js (served as a static asset). Run by wrangler.
import { build } from 'esbuild'

await build({
  entryPoints: [new URL('../runtime/page.ts', import.meta.url).pathname],
  outfile: new URL('../public/_lme/page.js', import.meta.url).pathname,
  bundle: true,
  format: 'esm',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
})
