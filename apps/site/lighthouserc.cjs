/** Lighthouse CI budgets (docs/06-seo-performance.md). Mobile, simulated slow 4G. */
const SHARED = {
  'categories:performance': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
  'categories:seo': ['error', { minScore: 1 }],
  'categories:accessibility': ['error', { minScore: 0.95 }],
  'categories:best-practices': ['error', { minScore: 1 }],
  'largest-contentful-paint': ['error', { maxNumericValue: 2500, aggregationMethod: 'median-run' }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
  'total-byte-weight': ['error', { maxNumericValue: 512000 }],
}

/**
 * Pages whose first screen shows a design: its film (packages/ui/src/films.ts) starts once the page itself has loaded,
 * so it has a limit of its own on top of the page's 500 KB. Every speed and load time limit above still counts.
 */
const PAGE = SHARED['total-byte-weight'][1].maxNumericValue
const FILM = 768_000
const FILM_PAGES = '^http://localhost:4321/(templates(/[a-z-]+)?)?$'

module.exports = {
  ci: {
    collect: {
      // The built site compressed as Cloudflare sends it (astro preview alone sends it uncompressed).
      startServerCommand: 'node scripts/preview-compressed.mjs',
      startServerReadyPattern: 'Compressed preview at',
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
      // /ideas and /reviews stay out of Google until admin publishes something for them (noindex), which
      // Lighthouse's crawlable audit marks down. Every other SEO audit still has to pass on them.
      assertMatrix: [
        {
          matchingUrlPattern: '^(?!.*:4321/(templates(/[a-z-]+)?)?$)(?!.*/(ideas|reviews)$).*$',
          assertions: SHARED,
        },
        {
          matchingUrlPattern: FILM_PAGES,
          assertions: {
            ...SHARED,
            'total-byte-weight': ['error', { maxNumericValue: PAGE + FILM }],
            'resource-summary:media:size': ['error', { maxNumericValue: FILM }],
          },
        },
        {
          matchingUrlPattern: '/(ideas|reviews)$',
          assertions: {
            ...SHARED,
            'categories:seo': 'off',
            'is-crawlable': 'off',
            'document-title': 'error',
            'meta-description': 'error',
            'http-status-code': 'error',
            'link-text': 'error',
            'crawlable-anchors': 'error',
            'robots-txt': 'error',
            hreflang: 'error',
            canonical: 'error',
          },
        },
      ],
    },
    upload: { target: 'temporary-public-storage' },
  },
}
