/** Cloudflare Turnstile for the email-code request (protects against code spam). */
export const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || ''
export { loadTurnstile, TURNSTILE_FAILED, turnstileErrors } from '@linksmyevent/ui'
