import cloudflare from '@astrojs/cloudflare'
import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'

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
  // The home and pricing pages render on request from the website settings in KV (build roadmap Part 2);
  // every other page is still built ahead of time. Prerendering runs in Node (our build scripts use it).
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
        '/templates/celeste',
        '/templates/simple',
        '/our-story',
        '/contact',
      ].map((path) => `https://linksmyevent.com${path === '/' ? '/' : path}`),
    }),
  ],
})
