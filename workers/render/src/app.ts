import {
  DEFAULT_PHOTO_SPOTS,
  fitToSpots,
  musicOf,
  photoAlbumOf,
  planLimits,
  type MediaRef,
} from '@linksmyevent/content'
import {
  checkPagePassword,
  checkPassCookie,
  eventPageHeaders,
  icsFile,
  kvKeys,
  makePassCookie,
  passCookieName,
  renderEventPage,
  isPaused,
  renderPasswordPage,
  renderPausedPage,
  searchable,
  type PublishedSnapshot,
  type RenderRuntime,
  type TemplateBundle,
  renderAlbumPage,
  type AlbumData,
} from '@linksmyevent/renderer'
import { scrubText } from '@linksmyevent/monitoring'
import * as Sentry from '@sentry/cloudflare'
import { Hono, type Context } from 'hono'
import { getCookie } from 'hono/cookie'
import type { Env } from './env'
import { sampleFor, sampleNamed, shiftDates } from './demo'
import { checkPages } from './health'
import {
  errorHtml,
  notFoundHtml,
  REPORT_CHOICES,
  REPORT_PAGE_CSP,
  reportDoneHtml,
  reportFormHtml,
  takenDownHtml,
} from './pages'
import { songRange } from './song'
import { belongsToAnotherWorker, handsApexOn, resolveEvent } from './resolve'
import { countVisit } from './visits'

type C = Context<{ Bindings: Env }>

const ONE_YEAR = 'public, max-age=31536000, immutable'
const bundles = new Map<string, TemplateBundle>()

async function loadBundle(env: Env, id: string, version: string): Promise<TemplateBundle | null> {
  return bundleByKey(env, kvKeys.template(id, version))
}

export async function bundleByKey(env: Env, key: string): Promise<TemplateBundle | null> {
  const hit = bundles.get(key)
  if (hit) return hit
  const bundle = await env.KV.get<TemplateBundle>(key, { type: 'json', cacheTtl: 3600 })
  if (bundle) bundles.set(key, bundle)
  return bundle
}

async function loadSnapshot(env: Env, eventId: string) {
  // KV's shortest read cache (30 s): a publish reaches every guest within about a minute.
  return env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), { type: 'json', cacheTtl: 30 })
}

/** The page's public address (EVENT_URL), or <slug>.<ROOT_DOMAIN> on the request's scheme and port. */
function eventPageUrl(c: C, slug: string) {
  if (c.env.EVENT_URL) return c.env.EVENT_URL.replace('{slug}', slug)
  const url = new URL(c.req.url)
  return `${url.protocol}//${slug}.${c.env.ROOT_DOMAIN}${url.port ? `:${url.port}` : ''}/`
}

async function snapshotFor(
  c: C,
): Promise<{ snapshot: PublishedSnapshot | null; pageUrl: string; askedSlug?: string }> {
  const url = new URL(c.req.url)
  const lookup = resolveEvent(url, c.env.ROOT_DOMAIN)
  if (lookup.kind === 'none') return { snapshot: null, pageUrl: '' }
  const key = lookup.kind === 'slug' ? kvKeys.slug(lookup.slug) : kvKeys.host(lookup.host)
  const eventId = await c.env.KV.get(key, { cacheTtl: 30 })
  const snapshot = eventId ? await loadSnapshot(c.env, eventId) : null
  const pageUrl = lookup.kind === 'slug' ? eventPageUrl(c, lookup.slug) : `${url.origin}/`
  return { snapshot, pageUrl, askedSlug: lookup.kind === 'slug' ? lookup.slug : undefined }
}

const html = (body: string, status: number, extra: Record<string, string> = {}) =>
  new Response(body, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', ...extra },
  })

/** A guest who typed the page password keeps a cookie for 180 days (until the password changes). */
/** What a boxed-in sample may still do: run its script, open links and the calendar file, send its (pretend) form. */
const DEMO_SANDBOX =
  'sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation allow-downloads allow-modals'

const PASS_SECONDS = 180 * 24 * 3600

/** What a paused page answers to a reply or a wish (Free's 30 days are over). */
const PAUSED = { error: { code: 'paused', message: 'This invitation is paused.' } }

/** True when the page has no password, or this guest's cookie matches the current one. */
async function passOk(c: C, snapshot: PublishedSnapshot) {
  if (!snapshot.passwordHash) return true
  const value = getCookie(c, passCookieName(snapshot.eventId)) ?? ''
  return checkPassCookie(snapshot.passwordHash, snapshot.eventId, value)
}

/** The password page (board GuestPassword): never cached, never in search engines. */
function passwordResponse(
  bundle: TemplateBundle,
  snapshot: PublishedSnapshot,
  status: number,
  shown: { error?: boolean; noCookie?: boolean; limited?: boolean } = {},
) {
  const body = renderPasswordPage({
    bundle,
    content: snapshot.content,
    runtime: {
      eventId: snapshot.eventId,
      pageUrl: '',
      rsvpUrl: '',
      showBadge: false,
      now: new Date(),
      assetBase: '',
      runtimeBase: '',
      icsBase: '',
      reportUrl: '',
      mediaUrl: () => '',
      hidden: true,
    },
    ...shown,
  })
  return new Response(body, { status, headers: { ...eventPageHeaders(), 'Cache-Control': 'no-store' } })
}

/** How errors are reported (Sentry; tests pass their own). */
export type Capture = (error: Error, tags: Record<string, string>, context?: Record<string, unknown>) => void

const sentryCapture: Capture = (error, tags, context) =>
  Sentry.withScope((scope) => {
    scope.setTags(tags)
    if (context) scope.setContext('page', context)
    Sentry.captureException(error)
  })

export function createApp({ capture = sentryCapture }: { capture?: Capture } = {}) {
  const app = new Hono<{ Bindings: Env }>()

  // app., api., admin., www., staging. … belong to other Workers' Custom Domains, which run after
  // routes: hand the request on unchanged (resolve.ts).
  app.use('*', async (c, next) => {
    const here = new URL(c.req.url)
    if (belongsToAnotherWorker(here, c.env.ROOT_DOMAIN)) return fetch(c.req.raw)
    const opts = { zoneRoute: c.env.ZONE_ROUTE === 'true', viaSite: c.req.header('x-lme-site') === '1' }
    if (handsApexOn(here, c.env.ROOT_DOMAIN, opts)) return fetch(c.req.raw)
    await next()
  })

  // Hono catches errors before Sentry's wrapper sees them: report here, show guests a calm page.
  app.onError((err, c) => {
    capture(err instanceof Error ? err : new Error(String(err)), { where: 'render' })
    console.error('render_error', c.req.path)
    return html(errorHtml, 500, { 'Cache-Control': 'no-store' })
  })

  // Shallow: the worker answers. Deep (?deep=1): a sample page is built from a real design, for an
  // outside uptime monitor (task 1.24, docs/00-verification.md "Uptime").
  app.get('/__health', async (c) => {
    if (c.req.query('deep') === undefined)
      return c.json({ ok: true, service: 'render', env: c.env.ENVIRONMENT })
    const check = await checkPages(c.env, (key) => bundleByKey(c.env, key))
    return c.json({ service: 'render', ...check }, check.ok ? 200 : 503, { 'Cache-Control': 'no-store' })
  })

  // ---- The website's "Try it live" sample pages (spec 2026-11-29-design-pages) ----
  // linksmyevent.com/_demo/<design> (the site's Worker hands /_demo here). The published version of the
  // design, with a sample couple whose dates run about two months ahead; replies are never sent.
  type Design = { id: string; name: string; version: string; occasions: string[] }
  // With admin's private link (?version&exp&sig), the API confirms it and names a version in review.
  async function publishedDesign(env: Env, id: string, link?: URLSearchParams): Promise<Design | null> {
    if (!/^[a-z0-9-]{1,40}$/.test(id) || !env.API) return null
    const query = new URLSearchParams()
    for (const k of ['version', 'exp', 'sig']) {
      const v = link?.get(k)
      if (v) query.set(k, v)
    }
    const res = await env.API.fetch(
      `https://api.internal/v1/public/designs/${id}${query.size ? `?${query}` : ''}`,
    )
    if (!res.ok) return null
    return ((await res.json()) as { design: Design }).design
  }
  function demoContent(
    design: Design,
    bundle: TemplateBundle,
    palette: string | undefined,
    now: Date,
    sample?: string,
  ) {
    const content = shiftDates((sample && sampleNamed(sample)) || sampleFor(design.occasions), now)
    const palettes = bundle.manifest.palettes.map((p) => p.id)
    const pick = palette && palettes.includes(palette) ? palette : palettes[0]!
    return { ...content, look: { ...content.look, templateId: design.id, palette: pick } }
  }

  app.get('/_demo/:id', async (c) => {
    const link = new URL(c.req.url).searchParams
    const design = await publishedDesign(c.env, c.req.param('id'), link)
    const bundle = design && (await loadBundle(c.env, design.id, design.version))
    if (!design || !bundle) return html(notFoundHtml, 404, { 'Cache-Control': 'public, max-age=60' })
    const now = new Date()
    const origin = new URL(c.req.url).origin
    const body = renderEventPage({
      bundle,
      content: demoContent(design, bundle, c.req.query('palette'), now, c.req.query('sample')),
      runtime: {
        eventId: 'evt_sample',
        pageUrl: `${origin}/_demo/${design.id}`,
        rsvpUrl: '#',
        showBadge: true,
        now,
        assetBase: `/_t/${design.id}@${design.version}`,
        runtimeBase: '/_lme',
        icsBase: `/_demo/${design.id}/ics`,
        reportUrl: '#',
        mediaUrl: (ref: MediaRef, w: number) => `/_demo/m/${ref.id}/${w}.webp`,
        demo: true,
      },
    })
    // A version in review (admin's private link) is never kept in any cache.
    const cache = link.has('version') ? 'no-store' : 'public, max-age=3600'
    const headers = eventPageHeaders()
    return new Response(body, {
      headers: {
        ...headers,
        // A sample is a design team upload shown on the address the website and the account share. Its
        // script runs boxed in: it is a stranger to that address (no cookies, no reading the account).
        'Content-Security-Policy': `${headers['Content-Security-Policy']}; ${DEMO_SANDBOX}`,
        'Cache-Control': cache,
      },
    })
  })

  app.get('/_demo/:id/ics/:file', async (c) => {
    const design = await publishedDesign(c.env, c.req.param('id'))
    const bundle = design && (await loadBundle(c.env, design.id, design.version))
    if (!design || !bundle) return c.notFound()
    const content = demoContent(design, bundle, undefined, new Date())
    const fn = content.functions.find((f) => `${f.id}.ics` === c.req.param('file'))
    if (!fn) return c.notFound()
    const name = fn.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'event'
    return c.body(icsFile(content, fn, `${new URL(c.req.url).origin}/_demo/${design.id}`), 200, {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}.ics"`,
      'Cache-Control': 'public, max-age=3600',
    })
  })

  // Errors from guests' phones (page.js sends at most 3 per page view). Text is scrubbed of emails
  // and phone numbers before it goes to Sentry; each network can send 20 a minute.
  app.post('/_err', async (c) => {
    const ip = c.req.header('cf-connecting-ip') ?? 'unknown'
    if (c.env.ERRORS_LIMITER && !(await c.env.ERRORS_LIMITER.limit({ key: ip })).success)
      return c.body(null, 204)
    const text = (await c.req.text()).slice(0, 8000)
    let data: { m?: unknown; s?: unknown; t?: unknown }
    try {
      data = JSON.parse(text) as typeof data
    } catch {
      return c.body(null, 400)
    }
    const message = scrubText(String(data.m ?? 'Unknown error')).slice(0, 300)
    const stack = scrubText(String(data.s ?? '')).slice(0, 4000)
    const error = new Error(message)
    error.name = 'EventPageError'
    error.stack =
      stack.startsWith(message) || !stack
        ? `${error.name}: ${message}`
        : `${error.name}: ${message}\n${stack}`
    capture(error, { service: 'page', template: String(data.t ?? 'unknown').slice(0, 60) }, { stack })
    return c.body(null, 204)
  })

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
        'X-Content-Type-Options': 'nosniff',
        'Access-Control-Allow-Origin': '*',
      })
    }
    const asset = bundle.assets[path]
    if (!asset) return c.notFound()
    const bytes = Uint8Array.from(atob(asset.base64), (ch) => ch.charCodeAt(0))
    // A design's files are a designer's upload. Opened on their own (an SVG in a tab) they must never run
    // script on this host, which the website and the account share: sandbox them and forbid everything.
    return c.body(bytes, 200, {
      'Content-Type': asset.mime,
      'Cache-Control': ONE_YEAR,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      // Public files: a boxed-in sample page (a stranger to this address) loads its fonts from here.
      'Access-Control-Allow-Origin': '*',
    })
  })

  // Photos: /_m/<eventId>/<mediaId>/<width>.webp, only for media in a published page.
  app.get('/_m/:eventId/:mediaId/:file', async (c) => {
    const { eventId, mediaId, file } = c.req.param()
    const width = file.match(/^(400|800|1600)\.webp$/)?.[1]
    if (!width) return c.notFound()
    const snapshot = await loadSnapshot(c.env, eventId)
    if (!snapshot || snapshot.status === 'taken_down' || isPaused(snapshot)) return c.notFound()
    if (!(await passOk(c, snapshot))) return c.notFound()
    const object = await c.env.MEDIA.get(`media/${snapshot.workspaceId}/${eventId}/${mediaId}/${width}.webp`)
    if (!object) return c.notFound()
    return new Response(object.body, {
      headers: {
        'Content-Type': object.httpMetadata?.contentType ?? 'image/webp',
        // A password page's photos are kept by the guest's own phone only.
        'Cache-Control': snapshot.passwordHash ? 'private, max-age=86400' : ONE_YEAR,
      },
    })
  })

  // "Play our song" (build roadmap Part 8): the page's song, from this host, in parts when a phone asks.
  app.get('/_a/:eventId/song.mp3', async (c) => {
    const eventId = c.req.param('eventId')
    if (!/^evt_[A-Za-z0-9_-]+$/.test(eventId)) return c.notFound()
    const snapshot = await loadSnapshot(c.env, eventId)
    if (!snapshot || snapshot.status === 'taken_down' || isPaused(snapshot)) return c.notFound()
    if (!(await passOk(c, snapshot))) return c.notFound()
    const { on, song } = musicOf(snapshot.content)
    if (!on || !song) return c.notFound()
    const key =
      song.kind === 'own' && song.id.startsWith('sng_')
        ? `media/${snapshot.workspaceId}/${eventId}/song/${song.id}.mp3`
        : song.kind === 'library' && song.id.startsWith('med_')
          ? `site/${song.id}/song.mp3`
          : null
    const head = key ? await c.env.MEDIA.head(key) : null
    if (!key || !head) return c.notFound()
    const headers: Record<string, string> = {
      'Content-Type': 'audio/mpeg',
      'Accept-Ranges': 'bytes',
      'Cache-Control': snapshot.passwordHash ? 'private, max-age=86400' : 'public, max-age=86400',
    }
    const range = songRange(c.req.header('range'), head.size)
    if (range.kind === 'none')
      return new Response(null, {
        status: 416,
        headers: { ...headers, 'Content-Range': `bytes */${head.size}` },
      })
    if (range.kind === 'part') {
      const length = range.end - range.start + 1
      const part = await c.env.MEDIA.get(key, { range: { offset: range.start, length } })
      if (!part) return c.notFound()
      return new Response(part.body, {
        status: 206,
        headers: {
          ...headers,
          'Content-Range': `bytes ${range.start}-${range.end}/${head.size}`,
          'Content-Length': String(length),
        },
      })
    }
    const whole = await c.env.MEDIA.get(key)
    if (!whole) return c.notFound()
    return new Response(whole.body, { headers: { ...headers, 'Content-Length': String(head.size) } })
  })

  // Add to calendar: /_ics/<eventId>/<functionId>.ics
  app.get('/_ics/:eventId/:file', async (c) => {
    const { eventId, file } = c.req.param()
    const snapshot = await loadSnapshot(c.env, eventId)
    const fn = snapshot?.content.functions.find((f) => `${f.id}.ics` === file)
    if (!snapshot || !fn || snapshot.status === 'taken_down' || isPaused(snapshot)) return c.notFound()
    if (!(await passOk(c, snapshot))) return c.notFound()
    const pageUrl = eventPageUrl(c, snapshot.slug)
    const name = fn.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'event'
    return c.body(icsFile(snapshot.content, fn, pageUrl), 200, {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}.ics"`,
      'Cache-Control': snapshot.passwordHash ? 'private, no-store' : 'public, max-age=300',
    })
  })

  // RSVPs are posted to the event's own address and passed to the API (docs/00-verification.md, S3).
  // JSON from the page script, or a plain form post when JavaScript is off.
  app.post('/_rsvp', async (c) => {
    const type = c.req.header('content-type') ?? ''
    const isForm = type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')
    let payload: Record<string, unknown>
    try {
      if (isForm) {
        const f = await c.req.formData()
        const text = (k: string) => {
          const v = f.get(k)
          return typeof v === 'string' && v !== '' ? v : undefined
        }
        payload = {
          eventId: text('eventId'),
          name: text('name') ?? '',
          phone: text('phone'),
          attending: text('attending'),
          functions: f.getAll('functions').filter((v): v is string => typeof v === 'string'),
          guestCount: text('guestCount'),
          food: text('food'),
          message: text('message'),
          turnstileToken: text('cf-turnstile-response'),
        }
      } else {
        payload = (await c.req.json()) as Record<string, unknown>
      }
    } catch {
      return c.json(
        { error: { code: 'bad_request', message: 'Please fill in the form and try again.' } },
        400,
      )
    }

    // Which event? The page script says so; a plain form post comes from the page's own address.
    let eventId = typeof payload.eventId === 'string' ? payload.eventId : null
    const back = c.req.header('referer') ?? new URL(c.req.url).origin + '/'
    if (!eventId) {
      try {
        const lookup = resolveEvent(new URL(back), c.env.ROOT_DOMAIN)
        const key =
          lookup.kind === 'slug'
            ? kvKeys.slug(lookup.slug)
            : lookup.kind === 'host'
              ? kvKeys.host(lookup.host)
              : null
        eventId = key ? await c.env.KV.get(key) : null
      } catch {
        eventId = null
      }
    }
    if (!eventId || !/^evt_[A-Za-z0-9_-]+$/.test(eventId)) {
      return c.json({ error: { code: 'not_found', message: 'This page is not taking replies.' } }, 404)
    }
    if (!c.env.API)
      return c.json(
        {
          error: {
            code: 'unavailable',
            message: 'Replies are not working right now. Please try again soon.',
          },
        },
        503,
      )

    // A page with a password takes replies only from guests who typed it.
    const page = await loadSnapshot(c.env, eventId)
    if (page && isPaused(page)) return c.json(PAUSED, 403)
    if (page && !(await passOk(c, page)))
      return c.json(
        { error: { code: 'password', message: 'Please open the page with its password first.' } },
        403,
      )

    const { eventId: _drop, ...body } = payload
    const upstream = await c.env.API.fetch(`https://api.internal/v1/public/events/${eventId}/rsvp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': c.req.header('cf-connecting-ip') ?? '',
      },
      body: JSON.stringify(body),
    })
    const data = (await upstream.json().catch(() => ({}))) as {
      message?: string
      error?: { message?: string }
    }
    if (!isForm) return c.json(data, upstream.status as 200)

    const message = data.message ?? data.error?.message ?? 'Something went wrong. Please try again.'
    const safe = message.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)
    const safeBack = /^https?:\/\//.test(back) ? back.replace(/"/g, '%22') : '/'
    return html(
      `<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Your reply</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;font:17px/1.6 system-ui,sans-serif;background:#FBF8F5;color:#231815}main{max-width:420px;padding:24px}a{display:inline-flex;min-height:48px;align-items:center;padding:0 20px;border-radius:999px;background:#C2410C;color:#fff;font-weight:700;text-decoration:none}</style></head><body><main><p>${safe}</p><a href="${safeBack}">Back to the invitation</a></main></body></html>`,
      upstream.ok ? 200 : upstream.status,
      { 'Cache-Control': 'no-store' },
    )
  })

  // Wishes (build roadmap Part 8): JSON from the page script only, passed to the API like replies.
  app.post('/_wish', async (c) => {
    const notTaking = () =>
      c.json({ error: { code: 'not_found', message: 'This page isn’t taking wishes.' } }, 404)
    if (!(c.req.header('content-type') ?? '').includes('application/json'))
      return c.json({ error: { code: 'bad_request', message: 'Please send your wish from the page.' } }, 415)
    const payload = (await c.req.json().catch(() => null)) as Record<string, unknown> | null
    if (!payload || typeof payload !== 'object')
      return c.json({ error: { code: 'bad_request', message: 'Please write your wish and try again.' } }, 400)
    const eventId = typeof payload.eventId === 'string' ? payload.eventId : ''
    if (!/^evt_[A-Za-z0-9_-]+$/.test(eventId)) return notTaking()
    if (!c.env.API)
      return c.json(
        {
          error: { code: 'unavailable', message: 'Wishes are not working right now. Please try again soon.' },
        },
        503,
      )
    const page = await loadSnapshot(c.env, eventId)
    if (!page) return notTaking()
    if (isPaused(page)) return c.json(PAUSED, 403)
    if (!(await passOk(c, page)))
      return c.json(
        { error: { code: 'password', message: 'Please open the page with its password first.' } },
        403,
      )
    const { eventId: _drop, ...body } = payload
    const upstream = await c.env.API.fetch(`https://api.internal/v1/public/events/${eventId}/wishes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': c.req.header('cf-connecting-ip') ?? '',
      },
      body: JSON.stringify(body),
    })
    const data = await upstream.json().catch(() => ({}))
    return c.json(data, upstream.status as 201)
  })

  // "Report this page": a plain form on the event's own host, passed to the API (task 1.23).
  const reportHeaders = { 'Cache-Control': 'no-store', 'Content-Security-Policy': REPORT_PAGE_CSP }
  const liveSnapshot = async (c: C, eventId: string | undefined) => {
    if (!eventId || !/^evt_[A-Za-z0-9_-]+$/.test(eventId)) return null
    const snapshot = await loadSnapshot(c.env, eventId)
    return snapshot && snapshot.status === 'live' ? snapshot : null
  }

  app.get('/_report', async (c) => {
    const snapshot = await liveSnapshot(c, c.req.query('e'))
    if (!snapshot) return html(notFoundHtml, 404, { 'Cache-Control': 'no-store' })
    return html(
      reportFormHtml({
        eventId: snapshot.eventId,
        title: snapshot.content.title,
        siteKey: c.env.TURNSTILE_SITE_KEY || undefined,
      }),
      200,
      reportHeaders,
    )
  })

  app.post('/_report', async (c) => {
    let form: FormData
    try {
      form = await c.req.formData()
    } catch {
      return html(notFoundHtml, 400, { 'Cache-Control': 'no-store' })
    }
    const text = (k: string) => {
      const v = form.get(k)
      return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined
    }
    const snapshot = await liveSnapshot(c, text('e'))
    if (!snapshot) return html(notFoundHtml, 404, { 'Cache-Control': 'no-store' })
    const reason = text('reason')
    const details = text('details')?.slice(0, 1000)
    const again = (error: string, status: number) =>
      html(
        reportFormHtml({
          eventId: snapshot.eventId,
          title: snapshot.content.title,
          siteKey: c.env.TURNSTILE_SITE_KEY || undefined,
          error,
          reason,
          details,
        }),
        status,
        reportHeaders,
      )
    if (!reason || !REPORT_CHOICES.some(([value]) => value === reason))
      return again('Please choose what is wrong with this page.', 400)
    if (!c.env.API) return again('Reports are not working right now. Please try again soon.', 503)

    const upstream = await c.env.API.fetch(
      `https://api.internal/v1/public/events/${snapshot.eventId}/report`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': c.req.header('cf-connecting-ip') ?? '',
        },
        body: JSON.stringify({ reason, details, turnstileToken: text('cf-turnstile-response') }),
      },
    )
    const data = (await upstream.json().catch(() => ({}))) as {
      message?: string
      error?: { message?: string }
    }
    if (!upstream.ok)
      return again(data.error?.message ?? 'Something went wrong. Please try again.', upstream.status)
    return html(
      reportDoneHtml(
        data.message ?? 'Thank you. Our team will look at this page soon.',
        eventPageUrl(c, snapshot.slug),
      ),
      200,
      reportHeaders,
    )
  })

  // The page password (plan 2026-12-02-page-features): a plain form from the password page.
  app.post('/_pass', async (c) => {
    let eventId: string
    let password: string
    try {
      const form = await c.req.formData()
      eventId = String(form.get('e') ?? '')
      password = String(form.get('password') ?? '').slice(0, 200)
    } catch {
      return html(notFoundHtml, 400, { 'Cache-Control': 'no-store' })
    }
    if (!/^evt_[A-Za-z0-9_-]{4,40}$/.test(eventId))
      return html(notFoundHtml, 404, { 'Cache-Control': 'no-store' })
    const snapshot = await loadSnapshot(c.env, eventId)
    if (!snapshot || snapshot.status !== 'live')
      return html(notFoundHtml, 404, { 'Cache-Control': 'no-store' })
    // Back to the page on this host: linksmyevent.com/<slug> on the main domain, "/" on a page's own
    // subdomain or domain. Not the referrer: after a wrong try the browser is on /_pass itself.
    const here = new URL(c.req.url)
    const root = c.env.ROOT_DOMAIN.toLowerCase()
    const host = here.hostname.toLowerCase()
    const back =
      host === root || host === `www.${root}` ? `${here.origin}/${snapshot.slug}` : `${here.origin}/`
    if (!snapshot.passwordHash) return c.redirect(back, 303)
    const bundle = await loadBundle(c.env, snapshot.templateId, snapshot.templateVersion)
    if (!bundle) return html(notFoundHtml, 503)
    if (c.env.PASS_LIMITER) {
      const ip = c.req.header('cf-connecting-ip') || 'unknown'
      const { success } = await c.env.PASS_LIMITER.limit({ key: `${ip}:${eventId}` })
      if (!success) return passwordResponse(bundle, snapshot, 429, { limited: true })
    }
    if (!(await checkPagePassword(password, snapshot.passwordHash)))
      return passwordResponse(bundle, snapshot, 401, { error: true })
    const exp = Math.floor(Date.now() / 1000) + PASS_SECONDS
    const value = await makePassCookie(snapshot.passwordHash, eventId, exp)
    const secure = here.protocol === 'https:' ? '; Secure' : ''
    return new Response(null, {
      status: 303,
      headers: {
        Location: `${back}?pw=1`,
        'Set-Cookie': `${passCookieName(eventId)}=${value}; Path=/; Max-Age=${PASS_SECONDS}; HttpOnly; SameSite=Lax${secure}`,
        'Cache-Control': 'no-store',
      },
    })
  })

  // The event page itself.
  // ---- the photo album (build roadmap Part 8d): the page link opens it once the couple publishes it ----

  /**
   * The album's list, from the API (this Worker has no database). Kept for a minute under a key no guest can
   * ask for, so a busy album costs one read a minute. Null when there is no published album to show.
   */
  async function albumOf(c: C, snapshot: PublishedSnapshot): Promise<AlbumData | null> {
    if (!photoAlbumOf(snapshot.content).on || !c.env.API) return null
    const key = new Request(
      `https://render.cache/album/${snapshot.eventId}/${encodeURIComponent(snapshot.publishedAt)}`,
    )
    const cache = typeof caches !== 'undefined' ? caches.default : null
    const hit = await cache?.match(key)
    if (hit) return (await hit.json()) as AlbumData
    const res = await c.env.API.fetch(`https://api.internal/v1/internal/album/${snapshot.eventId}`)
    if (!res.ok) return null
    const data = (await res.json()) as AlbumData
    if (cache) {
      const keep = Response.json(data, { headers: { 'Cache-Control': 'public, max-age=60' } })
      try {
        c.executionCtx.waitUntil(cache.put(key, keep))
      } catch {
        await cache.put(key, keep)
      }
    }
    return data.total > 0 ? data : null
  }

  /** The page of a published album this guest may see: not taken down or paused, and past its password. */
  async function albumPage(c: C, eventId: string) {
    if (!/^evt_[A-Za-z0-9_-]+$/.test(eventId)) return null
    const snapshot = await loadSnapshot(c.env, eventId)
    if (!snapshot || snapshot.status === 'taken_down' || isPaused(snapshot)) return null
    if (!photoAlbumOf(snapshot.content).on) return null
    return (await passOk(c, snapshot)) ? snapshot : null
  }

  app.get('/_al/:eventId/data.json', async (c) => {
    const snapshot = await albumPage(c, c.req.param('eventId'))
    const data = snapshot ? await albumOf(c, snapshot) : null
    if (!snapshot || !data) return c.notFound()
    return c.json(data, 200, {
      'Cache-Control': snapshot.passwordHash ? 'private, no-store' : 'public, max-age=60',
      'X-Robots-Tag': 'noindex, nofollow',
    })
  })

  // The small picture of a person guests may pick ("Find yourself and others"): only those in the album's
  // list, so a hidden person's picture is never served.
  app.get('/_al/:eventId/f/:file', async (c) => {
    const id = /^(fce_[A-Za-z0-9_-]+)\.webp$/.exec(c.req.param('file'))?.[1]
    const snapshot = id ? await albumPage(c, c.req.param('eventId')) : null
    if (!id || !snapshot || !photoAlbumOf(snapshot.content).faces) return c.notFound()
    const data = await albumOf(c, snapshot)
    if (!data?.faces.some((f) => f.id === id)) return c.notFound()
    const object = await c.env.MEDIA.get(
      `media/${snapshot.workspaceId}/${snapshot.eventId}/album/faces/${id}.webp`,
    )
    if (!object) return c.notFound()
    return new Response(object.body, {
      headers: {
        'Content-Type': 'image/webp',
        // A face is personal: kept only by the guest's own phone, and briefly, so a hidden face goes soon.
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    })
  })

  // "Download all photos": one function's photos as a ZIP, made by the API while it is sent. Only while the
  // couple lets guests download.
  app.get('/_al/:eventId/zip', async (c) => {
    const section = c.req.query('section') ?? ''
    const part = Number(c.req.query('part') ?? 1)
    if (!/^(none|fn_[A-Za-z0-9_-]+)$/.test(section) || !Number.isInteger(part) || part < 1 || part > 99)
      return c.notFound()
    const snapshot = await albumPage(c, c.req.param('eventId'))
    if (!snapshot || !snapshot.content.album.allowDownload || !c.env.API) return c.notFound()
    // Each ZIP file is a lot of work: one network gets a few a minute.
    if (c.env.ZIP_LIMITER) {
      const ip = c.req.header('cf-connecting-ip') ?? 'unknown'
      const { success } = await c.env.ZIP_LIMITER.limit({ key: `${ip}:${snapshot.eventId}` })
      if (!success)
        return c.text('Too many downloads at once. Please wait a minute and try again.', 429, {
          'Retry-After': '60',
          'Cache-Control': 'no-store',
        })
    }
    const res = await c.env.API.fetch(
      `https://api.internal/v1/internal/album/${snapshot.eventId}/zip?section=${section}&part=${part}`,
    )
    if (!res.ok || !res.body) return c.notFound()
    return new Response(res.body, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': res.headers.get('content-disposition') ?? 'attachment; filename="photos.zip"',
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    })
  })

  // Album photos: the two small copies for everyone the album is open to; the full photo only when the
  // couple lets guests download.
  app.get('/_al/:eventId/p/:photoId/:file', async (c) => {
    const { eventId, photoId, file } = c.req.param()
    if (!/^aph_[A-Za-z0-9_-]+$/.test(photoId) || !['600.webp', '1600.webp', 'full'].includes(file))
      return c.notFound()
    const snapshot = await albumPage(c, eventId)
    if (!snapshot || (file === 'full' && !snapshot.content.album.allowDownload)) return c.notFound()
    // The API says whether there is still an album to show (the account may no longer be on Pro).
    if (!(await albumOf(c, snapshot))) return c.notFound()
    const object = await c.env.MEDIA.get(`media/${snapshot.workspaceId}/${eventId}/album/${photoId}/${file}`)
    if (!object) return c.notFound()
    const type = object.httpMetadata?.contentType ?? 'image/webp'
    return new Response(object.body, {
      headers: {
        'Content-Type': type,
        'Cache-Control': snapshot.passwordHash ? 'private, max-age=86400' : ONE_YEAR,
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
        ...(file === 'full'
          ? {
              'Content-Disposition': `attachment; filename="${snapshot.slug}-${photoId.slice(-6).replace(/[^A-Za-z0-9]/g, '')}.${type === 'image/jpeg' ? 'jpg' : 'webp'}"`,
            }
          : {}),
      },
    })
  })

  app.get('*', async (c) => {
    const { snapshot, pageUrl, askedSlug } = await snapshotFor(c)
    if (!snapshot) return html(notFoundHtml, 404, { 'Cache-Control': 'public, max-age=60' })
    if (snapshot.status === 'taken_down')
      return html(takenDownHtml, 410, { 'Cache-Control': 'public, max-age=60' })

    // An old link (the couple changed the name): forward guests to the page's current address. Kept short in
    // caches, so a couple switching back to the old name never traps a phone in a loop.
    if (askedSlug && askedSlug !== snapshot.slug) {
      const to = eventPageUrl(c, snapshot.slug) + new URL(c.req.url).search
      return new Response(null, {
        status: 301,
        headers: { Location: to, 'Cache-Control': 'public, max-age=300' },
      })
    }

    // A Free page after its 30 days (Part 8d): names and date only. Checked before the password and the
    // cache, so a paused page is never served from an old copy and never asks for a password.
    if (isPaused(snapshot)) {
      const pausedBundle = await loadBundle(c.env, snapshot.templateId, snapshot.templateVersion)
      if (!pausedBundle) return html(notFoundHtml, 503)
      return new Response(
        renderPausedPage({
          bundle: pausedBundle,
          content: snapshot.content,
          hideCity: Boolean(snapshot.passwordHash),
        }),
        {
          headers: {
            ...eventPageHeaders(),
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
          },
        },
      )
    }

    // A page with a password: ask first. Its page is never kept in the shared cache.
    const protectedPage = Boolean(snapshot.passwordHash)
    if (protectedPage && !(await passOk(c, snapshot))) {
      const gateBundle = await loadBundle(c.env, snapshot.templateId, snapshot.templateVersion)
      if (!gateBundle) return html(notFoundHtml, 503)
      return passwordResponse(gateBundle, snapshot, 401, { noCookie: c.req.query('pw') === '1' })
    }
    // The cookie was kept: drop ?pw=1, so an address a guest copies and forwards is clean.
    if (protectedPage && c.req.query('pw') !== undefined) {
      const clean = new URL(c.req.url)
      clean.searchParams.delete('pw')
      return c.redirect(clean.toString(), 302)
    }

    // The photo album takes the place of the page (and of the thank-you page) once it is published.
    const album = await albumOf(c, snapshot)
    if (album) {
      const visit = countVisit(c.env, snapshot.eventId, c.req.raw).catch(() => {})
      try {
        c.executionCtx.waitUntil(visit)
      } catch {
        await visit // tests have no execution context
      }
      const base = `/_al/${snapshot.eventId}`
      return new Response(
        renderAlbumPage({
          content: snapshot.content,
          album,
          runtime: {
            eventId: snapshot.eventId,
            pageUrl,
            runtimeBase: '/_lme',
            base,
            ogImageUrl: album.cover
              ? `${new URL(pageUrl).origin}${base}/p/${album.cover.id}/1600.webp`
              : undefined,
          },
        }),
        {
          headers: {
            ...eventPageHeaders(),
            'Cache-Control': protectedPage ? 'private, max-age=60' : 'public, max-age=60',
          },
        },
      )
    }

    // Edge cache keyed by deployment and publish time: a new publish or deploy never serves an old page.
    const version = c.env.CF_VERSION_METADATA?.id ?? 'dev'
    const cacheKey = new Request(
      `https://render.cache/${version}/${snapshot.eventId}/${encodeURIComponent(snapshot.publishedAt)}/${encodeURIComponent(pageUrl)}`,
    )
    // Page stats: count this guest's view, cached page or not, without slowing the page down.
    const counting = countVisit(c.env, snapshot.eventId, c.req.raw).catch(() => {})
    try {
      c.executionCtx.waitUntil(counting)
    } catch {
      await counting // tests have no execution context
    }

    const cache = typeof caches !== 'undefined' && !protectedPage ? caches.default : null
    const cached = await cache?.match(cacheKey)
    if (cached) return cached

    const bundle = await loadBundle(c.env, snapshot.templateId, snapshot.templateVersion)
    if (!bundle) {
      console.error('template_missing', `${snapshot.templateId}@${snapshot.templateVersion}`)
      return html(notFoundHtml, 503)
    }

    const origin = new URL(pageUrl).origin
    const mediaPath = (ref: MediaRef, w: number) => `/_m/${snapshot.eventId}/${ref.id}/${w}.webp`
    // The link preview shows the cover only when the design shows it (photos follow the design).
    const cover = fitToSpots(snapshot.content, bundle.manifest.photoSpots ?? DEFAULT_PHOTO_SPOTS).cover.photo
    const ogImageUrl = cover
      ? c.env.IMAGE_RESIZING === 'on'
        ? `${origin}/cdn-cgi/image/width=1200,height=630,fit=cover,format=jpeg${mediaPath(cover, 1600)}`
        : `${origin}${mediaPath(cover, 800)}`
      : bundle.assets['assets/og.png']
        ? `${origin}/_t/${snapshot.templateId}@${snapshot.templateVersion}/assets/og.png`
        : undefined

    const song = musicOf(snapshot.content).song
    const pageRuntime: RenderRuntime = {
      eventId: snapshot.eventId,
      pageUrl,
      rsvpUrl: '/_rsvp',
      turnstileSiteKey: c.env.TURNSTILE_SITE_KEY || undefined,
      mapsEmbedKey: c.env.MAPS_EMBED_KEY || undefined,
      showBadge: planLimits(snapshot.plan).badge,
      now: new Date(),
      assetBase: `/_t/${snapshot.templateId}@${snapshot.templateVersion}`,
      runtimeBase: '/_lme',
      icsBase: `/_ics/${snapshot.eventId}`,
      reportUrl: `/_report?e=${snapshot.eventId}`,
      mediaUrl: mediaPath,
      ogImageUrl,
      hidden: protectedPage,
      // Part 8: the wishes the couple chose to show, and the song (played from this host after a tap).
      wishes: snapshot.wishes ?? [],
      // The song's id in the address: a new song is never played from an old copy in a phone's cache.
      songUrl: song ? `/_a/${snapshot.eventId}/song.mp3?v=${encodeURIComponent(song.id)}` : undefined,
    }
    const body = renderEventPage({ bundle, content: snapshot.content, runtime: pageRuntime })

    const response = new Response(body, {
      headers: {
        ...eventPageHeaders({ indexable: searchable(snapshot.content, pageRuntime) }),
        'Cache-Control': protectedPage ? 'private, max-age=60' : 'public, max-age=60, s-maxage=86400',
      },
    })
    if (cache) c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()))
    return response
  })

  return app
}
