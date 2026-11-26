import type { MediaRef } from '@linksmyevent/content'
import {
  eventPageHeaders,
  icsFile,
  kvKeys,
  renderEventPage,
  type PublishedSnapshot,
  type TemplateBundle,
} from '@linksmyevent/renderer'
import { Hono, type Context } from 'hono'
import type { Env } from './env'
import { notFoundHtml, takenDownHtml } from './pages'
import { resolveEvent } from './resolve'

type C = Context<{ Bindings: Env }>

const ONE_YEAR = 'public, max-age=31536000, immutable'
const bundles = new Map<string, TemplateBundle>()

async function loadBundle(env: Env, id: string, version: string): Promise<TemplateBundle | null> {
  const key = kvKeys.template(id, version)
  const hit = bundles.get(key)
  if (hit) return hit
  const bundle = await env.KV.get<TemplateBundle>(key, { type: 'json', cacheTtl: 3600 })
  if (bundle) bundles.set(key, bundle)
  return bundle
}

async function loadSnapshot(env: Env, eventId: string) {
  return env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), { type: 'json', cacheTtl: 60 })
}

async function snapshotFor(c: C): Promise<{ snapshot: PublishedSnapshot | null; pageUrl: string }> {
  const url = new URL(c.req.url)
  const lookup = resolveEvent(url, c.env.ROOT_DOMAIN)
  if (lookup.kind === 'none') return { snapshot: null, pageUrl: '' }
  const key = lookup.kind === 'slug' ? kvKeys.slug(lookup.slug) : kvKeys.host(lookup.host)
  const eventId = await c.env.KV.get(key, { cacheTtl: 60 })
  const snapshot = eventId ? await loadSnapshot(c.env, eventId) : null
  const port = url.port ? `:${url.port}` : ''
  const pageUrl =
    lookup.kind === 'slug' ? `${url.protocol}//${lookup.slug}.${c.env.ROOT_DOMAIN}${port}/` : `${url.origin}/`
  return { snapshot, pageUrl }
}

const html = (body: string, status: number, extra: Record<string, string> = {}) =>
  new Response(body, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', ...extra },
  })

export function createApp() {
  const app = new Hono<{ Bindings: Env }>()

  app.get('/__health', (c) => c.json({ ok: true, service: 'render', env: c.env.ENVIRONMENT }))

  // Template files: /_t/<id>@<version>/script.js or /_t/<id>@<version>/assets/...
  app.get('/_t/:tpl/*', async (c) => {
    const [id, version] = c.req.param('tpl').split('@')
    if (!id || !version) return c.notFound()
    const bundle = await loadBundle(c.env, id, version)
    const path = c.req.path.split('/').slice(3).join('/')
    if (!bundle || !path) return c.notFound()
    if (path === 'script.js' && bundle.files['script.js']) {
      return c.body(bundle.files['script.js'], 200, {
        'Content-Type': 'text/javascript',
        'Cache-Control': ONE_YEAR,
      })
    }
    const asset = bundle.assets[path]
    if (!asset) return c.notFound()
    const bytes = Uint8Array.from(atob(asset.base64), (ch) => ch.charCodeAt(0))
    return c.body(bytes, 200, { 'Content-Type': asset.mime, 'Cache-Control': ONE_YEAR })
  })

  // Photos: /_m/<eventId>/<mediaId>/<width>.webp, only for media in a published page.
  app.get('/_m/:eventId/:mediaId/:file', async (c) => {
    const { eventId, mediaId, file } = c.req.param()
    const width = file.match(/^(400|800|1600)\.webp$/)?.[1]
    if (!width) return c.notFound()
    const snapshot = await loadSnapshot(c.env, eventId)
    if (!snapshot || snapshot.status === 'taken_down') return c.notFound()
    const object = await c.env.MEDIA.get(`media/${snapshot.workspaceId}/${eventId}/${mediaId}/${width}.webp`)
    if (!object) return c.notFound()
    return new Response(object.body, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': ONE_YEAR } })
  })

  // Add to calendar: /_ics/<eventId>/<functionId>.ics
  app.get('/_ics/:eventId/:file', async (c) => {
    const { eventId, file } = c.req.param()
    const snapshot = await loadSnapshot(c.env, eventId)
    const fn = snapshot?.content.functions.find((f) => `${f.id}.ics` === file)
    if (!snapshot || !fn || snapshot.status === 'taken_down') return c.notFound()
    const pageUrl = `https://${snapshot.slug}.${c.env.ROOT_DOMAIN}/`
    const name = fn.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'event'
    return c.body(icsFile(snapshot.content, fn, pageUrl), 200, {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}.ics"`,
      'Cache-Control': 'public, max-age=300',
    })
  })

  // The event page itself.
  app.get('*', async (c) => {
    const { snapshot, pageUrl } = await snapshotFor(c)
    if (!snapshot) return html(notFoundHtml, 404, { 'Cache-Control': 'public, max-age=60' })
    if (snapshot.status === 'taken_down')
      return html(takenDownHtml, 410, { 'Cache-Control': 'public, max-age=60' })

    // Edge cache keyed by publish time: a new publish never serves an old page.
    const cacheKey = new Request(
      `https://render.cache/${snapshot.eventId}/${encodeURIComponent(snapshot.publishedAt)}/${encodeURIComponent(pageUrl)}`,
    )
    const cache = typeof caches !== 'undefined' ? caches.default : null
    const cached = await cache?.match(cacheKey)
    if (cached) return cached

    const bundle = await loadBundle(c.env, snapshot.templateId, snapshot.templateVersion)
    if (!bundle) {
      console.error('template_missing', `${snapshot.templateId}@${snapshot.templateVersion}`)
      return html(notFoundHtml, 503)
    }

    const origin = new URL(pageUrl).origin
    const mediaPath = (ref: MediaRef, w: number) => `/_m/${snapshot.eventId}/${ref.id}/${w}.webp`
    const cover = snapshot.content.cover.photo
    const ogImageUrl = cover
      ? c.env.IMAGE_RESIZING === 'on'
        ? `${origin}/cdn-cgi/image/width=1200,height=630,fit=cover,format=jpeg${mediaPath(cover, 1600)}`
        : `${origin}${mediaPath(cover, 1600)}`
      : bundle.assets['assets/og.png']
        ? `${origin}/_t/${snapshot.templateId}@${snapshot.templateVersion}/assets/og.png`
        : undefined

    const body = renderEventPage({
      bundle,
      content: snapshot.content,
      runtime: {
        eventId: snapshot.eventId,
        pageUrl,
        rsvpUrl: '/_rsvp',
        turnstileSiteKey: c.env.TURNSTILE_SITE_KEY || undefined,
        mapsEmbedKey: c.env.MAPS_EMBED_KEY || undefined,
        showBadge: snapshot.plan === 'free',
        now: new Date(),
        assetBase: `/_t/${snapshot.templateId}@${snapshot.templateVersion}`,
        runtimeBase: '/_lme',
        icsBase: `/_ics/${snapshot.eventId}`,
        reportUrl: `https://${c.env.ROOT_DOMAIN}/report?e=${snapshot.eventId}`,
        mediaUrl: mediaPath,
        ogImageUrl,
      },
    })

    const response = new Response(body, {
      headers: { ...eventPageHeaders(), 'Cache-Control': 'public, max-age=60, s-maxage=86400' },
    })
    if (cache) c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()))
    return response
  })

  return app
}
