import { createApi } from '@linksmyevent/ui'

/** Same-origin: the admin host forwards /api/* to the API (vite.config.ts in dev, worker/index.ts live). */
export const api = createApi('/api')
export { ApiError } from '@linksmyevent/ui'

export const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || ''

/**
 * Where this admin runs, so its words name the right website: admin.staging.linksmyevent.com shows
 * staging.linksmyevent.com, admin.linksmyevent.com the real one (on a computer in development, the real names).
 */
const here = typeof location === 'undefined' ? '' : location.hostname
export const ADMIN_HOST = here.startsWith('admin.') ? here : 'admin.linksmyevent.com'
export const SITE_HOST = ADMIN_HOST.slice('admin.'.length)
