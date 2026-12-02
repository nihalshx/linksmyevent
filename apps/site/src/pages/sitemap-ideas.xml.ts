import type { APIRoute } from 'astro'
import { env } from 'cloudflare:workers'
import { ideasSitemap, loadArticles } from '../lib/blog'
import type { SiteKv } from '../lib/settings'

/** The "Ideas" pages for Google (build roadmap Part 7), listed in robots.txt next to the main sitemap. */
export const prerender = false

export const GET: APIRoute = async ({ site }) =>
  new Response(ideasSitemap(await loadArticles(env.SITE_KV as SiteKv | undefined), site!), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  })
