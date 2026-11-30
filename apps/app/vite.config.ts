import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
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
