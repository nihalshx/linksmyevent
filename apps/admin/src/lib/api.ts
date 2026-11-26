import { createApi } from '@linksmyevent/ui'

/** Same-origin: the admin host forwards /api/* to the API (vite.config.ts in dev, worker/index.ts live). */
export const api = createApi('/api')
export { ApiError } from '@linksmyevent/ui'

export const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || ''
