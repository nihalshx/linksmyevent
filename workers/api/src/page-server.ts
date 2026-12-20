import type { Context } from 'hono'
import type { AppEnv } from './app'

/**
 * True only for a request that came through the page server's service binding: it calls this API as
 * `api.internal`, a host name no request from the internet can carry (those arrive on this API's own
 * address). The page server has already checked the page password, so nothing else may reach these routes.
 */
export const fromPageServer = (c: Context<AppEnv>) => new URL(c.req.url).hostname === 'api.internal'
