// Builds the scripts every event page loads, into public/_lme/ (served as static assets). Run by wrangler.
//   motion.js  the animation presets (templates import it through the page's import map)
//   motion-scroll.js  scroll and path movement for the designs that ask for it; imports ./motion.js too
//   page.js    Linksmyevent's page script; imports ./motion.js (the same module), so there is one engine
//   icon.svg   the browser-tab icon of every event page (the website's own icon)
import { copyFileSync } from 'node:fs'
import { build } from 'esbuild'

const out = (f) => new URL(`../public/_lme/${f}`, import.meta.url).pathname
const common = { bundle: true, format: 'esm', target: 'es2020', minify: true, legalComments: 'none' }
// page.js loads the presets by a plain relative URL, so it works even on a page without the import map.
const motionNextToMe = {
  name: 'motion-next-to-me',
  setup(b) {
    b.onResolve({ filter: /^@linksmyevent\/motion$/ }, () => ({ path: './motion.js', external: true }))
  },
}

await build({
  ...common,
  entryPoints: [new URL('../../../packages/motion/src/index.ts', import.meta.url).pathname],
  outfile: out('motion.js'),
})
// One engine: the scroll plugins join the copy of GSAP that motion.js already holds.
await build({
  ...common,
  entryPoints: [new URL('../../../packages/motion/src/scroll.ts', import.meta.url).pathname],
  outfile: out('motion-scroll.js'),
  plugins: [
    {
      name: 'engine-next-to-me',
      setup(b) {
        b.onResolve({ filter: /^\.\/index$/ }, () => ({ path: './motion.js', external: true }))
      },
    },
  ],
})
await build({
  ...common,
  entryPoints: [new URL('../runtime/page.ts', import.meta.url).pathname],
  outfile: out('page.js'),
  plugins: [motionNextToMe],
})
// icon.svg: the same logo mark the website uses
copyFileSync(new URL('../../../apps/site/public/favicon.svg', import.meta.url).pathname, out('icon.svg'))
