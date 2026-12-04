import cloudflare from '@astrojs/cloudflare'
import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'
import { readFileSync } from 'node:fs'

// One sitemap entry per design page, read from the designs list so a new design is never forgotten.
const DESIGN_PAGES = [
  ...readFileSync(new URL('./src/content/templates.ts', import.meta.url), 'utf8').matchAll(
    /^ {4}slug: '([a-z0-9-]+)'/gm,
  ),
].map((m) => `/templates/${m[1]}`)
if (DESIGN_PAGES.length === 0) throw new Error('No design pages found for the sitemap')

// The occasion and city pages render on request too (they wear admin's logo and top line), so they are listed
// here from content/landing.ts. A page missing from the sitemap is a page Google may not find.
const landing = readFileSync(new URL('./src/content/landing.ts', import.meta.url), 'utf8')
const OCCASION_PATHS = [...landing.matchAll(/^ {4}path: '(\/[a-z0-9-]+)'/gm)].map((m) => m[1])
const CITY_PATHS = [...landing.matchAll(/^ {4}slug: '([a-z0-9-]+)'/gm)].map((m) => `/wedding-website/${m[1]}`)
if (OCCASION_PATHS.length === 0 || CITY_PATHS.length === 0)
  throw new Error('No occasion or city pages found for the sitemap')

export default defineConfig({
  site: 'https://linksmyevent.com',
  trailingSlash: 'never',
  build: {
    // pricing.html is served at /pricing (clean URLs, as in docs/06-seo-performance.md)
    format: 'file',
    // one small CSS file per page, inlined: no render-blocking request
    inlineStylesheets: 'always',
  },
  compressHTML: true,
  // Every page except the 404 renders on request from the website settings in KV (build roadmap Part 2), so
  // each one wears admin's logo, top line and offer. Prerendering runs in Node (our build scripts use it).
  // Images are pre-made WebP files; no image service (and no Cloudflare Images binding) is needed.
  adapter: cloudflare({ prerenderEnvironment: 'node', imageService: 'passthrough' }),
  // No Astro sessions: they would add a KV store we don't use.
  session: false,
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/404'),
      // Pages rendered on request are not found by the sitemap on its own.
      // Pages rendered on request: home, pricing and the designs pages (one per design in templates.ts).
      // Reviews stays out (noindex until it has reviews); /ideas and its articles are in sitemap-ideas.xml.
      customPages: [
        '/',
        '/pricing',
        '/templates',
        ...DESIGN_PAGES,
        '/our-story',
        '/contact',
        ...OCCASION_PATHS,
        ...CITY_PATHS,
        '/invitation-guide',
        '/vs/printed-cards',
        '/privacy',
        '/terms',
        '/refunds',
      ].map((path) => `https://linksmyevent.com${path === '/' ? '/' : path}`),
    }),
  ],
})
