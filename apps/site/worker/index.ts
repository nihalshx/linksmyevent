import { handle } from '@astrojs/cloudflare/handler'
import { routeRequest, toRender } from './route'

/**
 * linksmyevent.com serves three things on one host (docs/00-verification.md C3, build roadmap Part 1):
 *   - the static marketing site (served straight from assets, this code never runs for those)
 *   - the couple's account at /account, handed to the account's Worker (APP)
 *   - event pages at linksmyevent.com/<slug>, handed to the render worker (RENDER)
 * It also answers the old app addresses (app.linksmyevent.com) with redirects to /account.
 * This Worker only runs when no static file matched; `routeRequest` decides what happens. Anything else goes
 * to Astro (`handle`): the home and pricing pages render on request from the website settings in KV
 * (build roadmap Part 2), and unknown paths get the 404 page.
 */
interface Env {
  ASSETS: Fetcher
  RENDER: Fetcher
  APP: Fetcher
  SITE_KV: KVNamespace
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const route = routeRequest(url)
    switch (route.kind) {
      case 'redirect':
        return Response.redirect(route.to, route.status)
      case 'account':
        return env.APP.fetch(request)
      case 'event':
        return env.RENDER.fetch(toRender(request))
      case 'notFound':
        return handle(request, env as never, ctx)
    }
  },
}
