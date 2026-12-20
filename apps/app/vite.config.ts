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

export default defineConfig({
  plugins: [react(), accountWithoutSlash],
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
