import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { copyFaceModels } from './scripts/copy-face-models.mjs'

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

// The face models for the photo album's face search are served by the account itself (public/face-models/).
const faceModels: Plugin = {
  name: 'face-models',
  buildStart() {
    copyFaceModels()
  },
}

export default defineConfig({
  plugins: [react(), accountWithoutSlash, faceModels],
  // The account lives on the website at /account (build roadmap Part 1); the site's Worker forwards it.
  base: '/account/',
  server: { port: 5173, strictPort: true },
  build: {
    target: 'es2020',
    outDir: 'dist/account',
    emptyOutDir: true,
    // First screen JS under 200 KB gzip (docs/06-seo-performance.md); screens load on demand.
    chunkSizeWarningLimit: 400,
  },
})
