import { createReadStream, existsSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Locally, Vite serves the account only under /account/; send /account (no slash, as in links) there.
// On the website the site's Worker forwards both forms.
const accountWithoutSlash: Plugin = {
  name: 'account-without-slash',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/account' || req.url?.startsWith('/account?')) {
        res.statusCode = 302
        res.setHeader('Location', req.url.replace('/account', '/account/'))
        res.end()
        return
      }
      next()
    })
  },
}

// On the website the designs' films stand beside the account (apps/site/public/designs/films); locally, read them there.
const designFilms: Plugin = {
  name: 'design-films',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const name = /^\/designs\/films\/([a-z0-9-]+\.mp4)(?:\?|$)/.exec(req.url ?? '')?.[1]
      const file = new URL(`../site/public/designs/films/${name}`, import.meta.url)
      if (!name || !existsSync(file)) return next()
      res.setHeader('Content-Type', 'video/mp4')
      createReadStream(file).pipe(res)
    })
  },
}

export default defineConfig({
  plugins: [react(), accountWithoutSlash, designFilms],
  // The account lives on the website at /account (build roadmap Part 1); the site's Worker forwards it.
  base: '/account/',
  server: {
    port: 5173,
    strictPort: true,
    // The scripts of the designs in a preview: on the website the page server answers this address too.
    proxy: { '/_lme': 'http://localhost:8788' },
  },
  build: {
    target: 'es2020',
    outDir: 'dist/account',
    emptyOutDir: true,
    // First screen JS under 200 KB gzip (docs/06-seo-performance.md); screens load on demand.
    chunkSizeWarningLimit: 400,
  },
})
