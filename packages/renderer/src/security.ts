/**
 * Response headers for event pages (docs/01-architecture.md security checklist and
 * docs/00-verification.md S4). Our templates are our own code, but couples' text is not.
 */
/**
 * Lets template script.js write `import { animate } from '@linksmyevent/motion'`, and a design with scroll-led
 * movement `import { gsap, ScrollTrigger } from '@linksmyevent/motion/scroll'` (loaded only by that design).
 */
export const IMPORT_MAP =
  '{"imports":{"@linksmyevent/motion":"/_lme/motion.js","@linksmyevent/motion/scroll":"/_lme/motion-scroll.js"}}'
/** sha256 of IMPORT_MAP, so the CSP allows exactly this inline import map and nothing else. */
export const IMPORT_MAP_HASH = 'sha256-zBd7BTnGpnj881lkNKCCnufUpxDHDDkwOKjzpzlaTPQ='

export const EVENT_PAGE_CSP = [
  "default-src 'none'",
  // Cloudflare Web Analytics (its beacon is added to every page of the zone): the one outside script the
  // speed rules allow (docs/06-seo-performance.md), so real guests' load times can be watched.
  `script-src 'self' '${IMPORT_MAP_HASH}' https://challenges.cloudflare.com https://static.cloudflareinsights.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  // The page's own song (Part 8), only after the guest taps "Play our song".
  "media-src 'self'",
  "connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com",
  'frame-src https://www.google.com https://www.youtube-nocookie.com https://www.youtube.com https://challenges.cloudflare.com',
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
  // The account's preview (on the website, build roadmap Part 1), and admin's review of an uploaded
  // design (spec 2026-11-29-studio-upload).
  "frame-ancestors 'self' https://linksmyevent.com https://staging.linksmyevent.com http://localhost:5173 https://admin.linksmyevent.com https://admin.staging.linksmyevent.com http://localhost:5174",
].join('; ')

/** `indexable`: the couple turned on "Let Google show my page" and nothing keeps the page hidden. */
export function eventPageHeaders({ indexable = false }: { indexable?: boolean } = {}): Record<
  string,
  string
> {
  return {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': EVENT_PAGE_CSP,
    ...(indexable ? {} : { 'X-Robots-Tag': 'noindex, nofollow' }),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  }
}
