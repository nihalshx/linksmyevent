import { defineConfig } from 'vitest/config'

// Each design's test file opens a real browser and plays its opening. With a dozen designs, running every file
// at once starved them on the build machine and timing checks failed (26 Dec 2026). Two at a time is steady.
export default defineConfig({
  test: {
    maxWorkers: 2,
    minWorkers: 1,
  },
})
