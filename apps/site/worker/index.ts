import { routeRequest } from './route'

/**
 * linksmyevent.com serves three things on one host (docs/00-verification.md C3, build roadmap Part 1):
 *   - the static marketing site (served straight from assets, this code never runs for those)
 *   - the couple's account at /account, handed to the account's Worker (APP)
 *   - event pages at linksmyevent.com/<slug>, handed to the render worker (RENDER)
 * It also answers the old app addresses (app.linksmyevent.com) with redirects to /account.
 * This Worker only runs when no static file matched; `routeRequest` decides what happens.
 */
interface Env {
  ASSETS: Fetcher
  RENDER: Fetcher
  APP: Fetcher
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const route = routeRequest(url)
    switch (route.kind) {
      case 'redirect':
        return Response.redirect(route.to, route.status)
      case 'account':
        return env.APP.fetch(request)
      case 'event':
        return env.RENDER.fetch(request)
      case 'notFound': {
        const notFound = await env.ASSETS.fetch(new URL('/404', url))
        return new Response(notFound.body, { status: 404, headers: notFound.headers })
      }
    }
  },
}
