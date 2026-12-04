import { defineConfig } from 'vitest/config'

// These tests start a real local database for each file. On a busy machine (CI runners, several suites at
// once) a test can need more than the default 5 seconds, which failed deploys for no real reason.
export default defineConfig({
  test: { testTimeout: 30_000, hookTimeout: 60_000 },
})
