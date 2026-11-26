import { Hono } from 'hono'
import { secureHeaders } from 'hono/secure-headers'
import type { Env } from './env'
import { apiError } from './errors'

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function createApp() {
  const app = new Hono<{ Bindings: Env }>()

  app.use('*', secureHeaders())

  // Signed-in writes must come from the couple app. The session cookie is shared with every
  // *.linksmyevent.com event page, so we never trust a write from anywhere else.
  // Public routes (/v1/public/*) are protected by Turnstile + rate limits instead.
  app.use('/v1/*', async (c, next) => {
    if (WRITE_METHODS.has(c.req.method) && !c.req.path.startsWith('/v1/public/')) {
      const origin = c.req.header('origin')
      if (origin !== c.env.APP_ORIGIN) {
        return apiError(c, 403, 'bad_origin', 'This request is not allowed from here.')
      }
    }
    await next()
  })

  app.get('/v1/health', (c) => c.json({ ok: true, service: 'api', env: c.env.ENVIRONMENT }))

  app.notFound((c) => apiError(c, 404, 'not_found', 'We could not find that.'))
  app.onError((err, c) => {
    console.error('unhandled_error', err instanceof Error ? err.message : 'unknown')
    return apiError(c, 500, 'server_error', 'Something went wrong on our side. Please try again.')
  })

  return app
}
