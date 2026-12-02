import type { APIRoute } from 'astro'
import { env } from 'cloudflare:workers'
import { loadArticles } from '../lib/blog'
import type { SiteKv } from '../lib/settings'

/** The published "Ideas" articles, for Google (build roadmap Part 7). Listed in robots.txt next to the main sitemap. */
export const prerender = false

const escape = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`)

export const GET: APIRoute = async ({ site }) => {
  const articles = await loadArticles(env.SITE_KV as SiteKv | undefined)
  const urls = articles
    .map(
      (a) =>
        `<url><loc>${escape(new URL(`/ideas/${a.slug}`, site).href)}</loc><lastmod>${escape(a.updatedAt.slice(0, 10))}</lastmod></url>`,
    )
    .join('')
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } },
  )
}
