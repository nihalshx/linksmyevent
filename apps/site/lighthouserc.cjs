/** Lighthouse CI budgets (docs/06-seo-performance.md). Mobile, simulated slow 4G. */
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'pnpm exec astro preview --port 4321',
      startServerReadyPattern: 'localhost:4321',
      url: [
        'http://localhost:4321/',
        'http://localhost:4321/templates',
        'http://localhost:4321/templates/celeste',
        'http://localhost:4321/pricing',
        'http://localhost:4321/wedding-website',
        'http://localhost:4321/wedding-website/kochi',
        'http://localhost:4321/vs/printed-cards',
        'http://localhost:4321/ideas',
        'http://localhost:4321/reviews',
        'http://localhost:4321/our-story',
        'http://localhost:4321/invitation-guide',
      ],
      numberOfRuns: 3,
      settings: { chromeFlags: '--headless=new --no-sandbox' },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
        'categories:seo': ['error', { minScore: 1 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 1 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2500, aggregationMethod: 'median-run' }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'total-byte-weight': ['error', { maxNumericValue: 512000 }],
      },
    },
    upload: { target: 'temporary-public-storage' },
  },
}
