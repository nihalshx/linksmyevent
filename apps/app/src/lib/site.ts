/** The marketing website (pricing, help), set per environment at build time. */
export const SITE_URL = (
  (import.meta.env.VITE_SITE_URL as string | undefined) || 'https://linksmyevent.com'
).replace(/\/$/, '')

/** The account's base path ('/account', from Vite's `base`), without the trailing slash. */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** A file from `public/` under the account's base: asset('signin/phones.webp') → '/account/signin/phones.webp'. */
export const asset = (path: string) => `${BASE}/${path.replace(/^\//, '')}`

/** The full address of an account screen, e.g. for sign-in to return to: accountUrl('/guests'). */
export const accountUrl = (path: string) =>
  `${location.origin}${BASE}${path.startsWith('/') ? path : `/${path}`}`
