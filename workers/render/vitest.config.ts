import { defineConfig } from 'vitest/config'

// These tests start a real local database for each file (createTestD1). On a busy CI runner that set-up can
// take longer than the default 10 seconds, which failed a run for no real reason (20 Dec 2026). Same limits
// as workers/api.
export default defineConfig({
  test: { testTimeout: 30_000, hookTimeout: 60_000 },
})
