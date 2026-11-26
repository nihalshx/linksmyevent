import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The admin panel talks to the API through its own host (/api/*), like in production where the
// admin Worker forwards /api/* with the Cloudflare Access token (worker/index.ts).
const API = process.env.VITE_API_PROXY ?? 'http://localhost:8787'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true,
    proxy: { '/api': { target: API, rewrite: (p) => p.replace(/^\/api/, '') } },
  },
  preview: {
    port: 5174,
    proxy: { '/api': { target: API, rewrite: (p) => p.replace(/^\/api/, '') } },
  },
  build: { target: 'es2020', chunkSizeWarningLimit: 400 },
})
