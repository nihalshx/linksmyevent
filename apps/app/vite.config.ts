import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  build: {
    target: 'es2020',
    // First screen JS under 200 KB gzip (docs/06-seo-performance.md); screens load on demand.
    chunkSizeWarningLimit: 400,
  },
})
