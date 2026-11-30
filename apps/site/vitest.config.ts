/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config'

// Astro's Vite setup, so tests can render .astro components (src/lib/settings.test.ts).
export default getViteConfig({ test: {} })
