/**
 * admin.linksmyevent.com (task 1.20). Cloudflare Access sits in front of this host, so every request
 * that reaches us carries Access's signed token (Cf-Access-Jwt-Assertion). Static files come from
 * dist/; /api/* is forwarded to the API over a service binding with the token, and the API checks
 * it before any staff route runs (workers/api/src/admin/access.ts).
 */
interface Env {
  ASSETS: Fetcher
  API: Fetcher
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const target = new URL(url.pathname.slice(4) || '/', 'https://api.internal')
      target.search = url.search
      return env.API.fetch(new Request(target, request))
    }
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
