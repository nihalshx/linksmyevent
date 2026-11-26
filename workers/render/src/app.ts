import { Hono } from 'hono'
import type { Env } from './env'
import { resolveEvent } from './resolve'

export function createApp() {
  const app = new Hono<{ Bindings: Env }>()

  app.get('/__health', (c) => c.json({ ok: true, service: 'render', env: c.env.ENVIRONMENT }))

  app.get('*', (c) => {
    const lookup = resolveEvent(new URL(c.req.url), c.env.ROOT_DOMAIN)
    // Event pages are never indexed (docs/06-seo-performance.md).
    c.header('X-Robots-Tag', 'noindex, nofollow')
    if (lookup.kind === 'none') return c.text('Not found', 404)
    // Task 1.6 replaces this with the real KV lookup + LiquidJS render.
    return c.text(lookup.kind === 'slug' ? `event:${lookup.slug}` : `host:${lookup.host}`)
  })

  return app
}
