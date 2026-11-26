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
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/404'),
    }),
  ],
})
