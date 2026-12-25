import { defineConfig } from 'vitest/config'

// Each design's test file opens a real browser and plays its opening. With a dozen designs, running every file
// at once starved them on the build machine and timing checks failed (26 Dec 2026). Two at a time is steady.
// A check that waits for the page (expect.poll) gets 10 s instead of Vitest's 1 s: on a starved machine a step
// the design makes after 0.45 s was seen to land after 1.1 to 2.6 s.
export default defineConfig({
  test: {
    maxWorkers: 2,
    minWorkers: 1,
    expect: { poll: { timeout: 10_000 } },
  },
})
