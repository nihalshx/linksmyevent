/** The marketing website (pricing, help), set per environment at build time. */
export const SITE_URL = (
  (import.meta.env.VITE_SITE_URL as string | undefined) || 'https://linksmyevent.com'
).replace(/\/$/, '')
