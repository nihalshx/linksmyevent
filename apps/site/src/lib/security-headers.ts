/**
 * The site-wide headers from public/_headers (`/*`). That file covers prebuilt files only, so pages rendered
 * on request (home and pricing, build roadmap Part 2) get them from src/middleware.ts. A test keeps both equal.
 */
export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
}
