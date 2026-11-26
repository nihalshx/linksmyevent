/** Marketing JS budget: 60 KB gzip per page (docs/06-seo-performance.md). Checked after build. */
module.exports = [
  {
    name: 'Home animations (GSAP, loaded after the page is visible)',
    path: 'dist/_astro/home-motion.*.js',
    limit: '60 KB',
    gzip: true,
  },
  {
    name: 'Any other page script',
    path: ['dist/_astro/*.js', '!dist/_astro/home-motion.*.js'],
    limit: '20 KB',
    gzip: true,
  },
]
