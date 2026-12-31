import { handle } from '@astrojs/cloudflare/handler'
import { isFilm, serveFilm } from './film'
import { hideFromSearch } from './noindex'
import { pageIsReal, routeRequest, toRender, wantsSiteNotFound } from './route'

/**
 * linksmyevent.com serves three things on one host (docs/00-verification.md C3, build roadmap Part 1):
 *   - the static marketing site (served straight from assets, this code never runs for those)
 *   - the couple's account at /account, handed to the account's Worker (APP)
 *   - event pages at linksmyevent.com/<slug>, handed to the render worker (RENDER)
 * In production (PAGE_HOST set) a real page's path forwards to the page's own address, name.linksmyevent.com.
 * This Worker only runs when no static file matched (and for the designs' films, sent in parts: film.ts); `routeRequest` decides what happens. Anything else goes
 * to Astro (`handle`): the home and pricing pages render on request from the website settings in KV
 * (build roadmap Part 2), and unknown paths get the 404 page.
 */
interface Env {
  ASSETS: Fetcher
  RENDER: Fetcher
  APP: Fetcher
  SITE_KV: KVNamespace
  /** Set in production only: the address pages hang off (`linksmyevent.com`). */
  PAGE_HOST?: string
  /** Set on staging only: every answer asks search engines not to list it (worker/noindex.ts). */
  NOINDEX?: string
}

async function answer(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  if (isFilm(url)) return serveFilm(request, env.ASSETS)
  const route = routeRequest(url, env.PAGE_HOST || undefined)
  switch (route.kind) {
    case 'redirect':
      return Response.redirect(route.to, route.status)
    case 'forward':
      return (await pageIsReal(env.RENDER, url, route.page))
        ? Response.redirect(route.to, 301)
        : handle(request, env as never, ctx)
    case 'account':
      return env.APP.fetch(request)
    case 'event': {
      const res = await env.RENDER.fetch(toRender(request))
      return wantsSiteNotFound(request, res) ? handle(request, env as never, ctx) : res
    }
    case 'notFound':
      return handle(request, env as never, ctx)
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const res = await answer(request, env, ctx)
    // A WebSocket answer (101) cannot be copied; nothing here sends one, but leave it alone if it comes.
    return env.NOINDEX === '1' && res.status !== 101 ? hideFromSearch(res) : res
  },
}
