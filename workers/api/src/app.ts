import { createDb, isSuspended, listUserWorkspaces } from '@linksmyevent/db'
import type { schema } from '@linksmyevent/db'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import * as Sentry from '@sentry/cloudflare'
import { registerAdminRoutes } from './admin/routes'
import { AUTH_BASE_PATH, createAuth } from './auth'
import { sendWithResend, type SendEmail } from './email'
import type { Env } from './env'
import { apiError, errorLabel } from './errors'
import { resolveMapsLink, type Fetcher } from './maps'
import { registerErrorTunnel } from './ops'
import { registerDomainRoutes } from './routes/domains'
import { registerEventRoutes } from './routes/events'
import { registerFeedbackRoutes } from './routes/feedback'
import { registerGuestRoutes } from './routes/guests'
import { registerHelperRoutes } from './routes/helpers'
import { registerMediaRoutes } from './routes/media'
import { registerPublicDesigns } from './routes/public-designs'
import { registerPublicMake } from './routes/public-make'
import { registerPublicOffers } from './admin/offers'
import { registerPublicSiteMedia } from './admin/site-media'
import { registerPublicSite } from './admin/website'
import { registerPublicReport } from './routes/public-report'
import { registerPublicRsvp } from './routes/public-rsvp'
import { registerReplyEmailRoutes } from './replies/emails'
import { registerAlbumRoutes } from './routes/album'
import { registerAlbumFaceRoutes } from './routes/album-faces'
import { registerInternalAlbum } from './routes/internal-album'
import { subscriptionEvents } from './billing/subscription-events'
import { registerBillingRoutes } from './routes/billing'
import { registerBuildRoutes } from './routes/builds'
import { registerRazorpayWebhook, WEBHOOK_PATH } from './routes/razorpay-webhook'
import { registerCopyRoutes } from './routes/copy'
import { registerPhotosDownloadRoutes } from './routes/photos-download'
import { registerMusicRoutes } from './routes/music'
import { registerPublicWishes, registerWishRoutes } from './routes/wishes'
import { registerStatsRoutes } from './routes/stats'
import { registerAccountSupport, registerPublicSupport } from './routes/support'
import { registerDataRoutes } from './routes/data'
import { verifyTurnstile, type VerifyTurnstile } from './turnstile'

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export interface SessionUser {
  id: string
  email: string
  name: string
  avatarUrl?: string | null
}

export interface StaffContext {
  id: string
  role: schema.StaffRole
}

export type AppEnv = {
  Bindings: Env
  Variables: { user: SessionUser; sessionId: string; staff: StaffContext }
}

export interface AppDeps {
  sendEmail?: SendEmail
  verifyTurnstile?: VerifyTurnstile
  /** Used to follow Google Maps short links (tests pass a fake). */
  mapsFetch?: Fetcher
  /** Used to read page stats from Analytics Engine's SQL API (tests pass a fake). */
  statsFetch?: typeof fetch
  /** Used to fetch Cloudflare Access signing keys (tests pass a fake). */
  accessFetch?: typeof fetch
  /** Used to call Cloudflare's custom hostnames API for own domains (tests pass a fake). */
  hostnamesFetch?: typeof fetch
  /** Used to call Razorpay (tests pass a fake; nothing in a test reaches Razorpay). */
  billingFetch?: typeof fetch
  /** Used to tell search engines a website page changed (IndexNow; tests pass a fake). */
  searchFetch?: typeof fetch
}

export function createApp(deps: AppDeps = {}) {
  const sendEmail = deps.sendEmail ?? sendWithResend
  const app = new Hono<AppEnv>()

  // Runs last: signed preview photos are shown inside a sandboxed frame (an opaque origin).
  app.use('/v1/public/media/*', async (c, next) => {
    await next()
    c.res.headers.set('Cross-Origin-Resource-Policy', 'cross-origin')
  })
  // same-site: the app (app.) shows photos served by the API (api.).
  app.use('*', secureHeaders({ crossOriginResourcePolicy: 'same-site' }))

  // The couple app and the admin panel (other origins) call the API with the session cookie.
  app.use('/v1/*', async (c, next) => {
    if (c.req.path.startsWith('/v1/public/')) return next()
    const allowed = [c.env.APP_ORIGIN, c.env.ADMIN_ORIGIN].filter(Boolean)
    return cors({
      origin: (origin) => (allowed.includes(origin) ? origin : null),
      credentials: true,
      allowHeaders: ['Content-Type', 'X-Captcha-Response'],
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      maxAge: 600,
    })(c, next)
  })

  // Signed-in writes must come from the couple app. The session cookie is shared with every
  // *.linksmyevent.com event page, so we never trust a write from anywhere else.
  // Public routes (/v1/public/*) are protected by Turnstile + rate limits instead.
  // Admin routes only accept the admin panel; sign-in accepts both.
  app.use('/v1/*', async (c, next) => {
    // Razorpay's webhook has no origin and no session: its signature is checked instead (razorpay-webhook.ts).
    if (c.req.path === WEBHOOK_PATH) return next()
    if (WRITE_METHODS.has(c.req.method) && !c.req.path.startsWith('/v1/public/')) {
      const origin = c.req.header('origin')
      const path = c.req.path
      const ok = path.startsWith('/v1/admin/')
        ? origin === c.env.ADMIN_ORIGIN
        : path.startsWith(AUTH_BASE_PATH) || path === '/v1/errors'
          ? origin === c.env.APP_ORIGIN || origin === c.env.ADMIN_ORIGIN
          : origin === c.env.APP_ORIGIN
      if (!ok) return apiError(c, 403, 'bad_origin', 'This request is not allowed from here.')
    }
    await next()
  })

  registerErrorTunnel(app)
  registerPublicRsvp(app, deps.verifyTurnstile ?? verifyTurnstile, sendEmail)
  registerPublicWishes(app, deps.verifyTurnstile ?? verifyTurnstile)
  registerPublicReport(app, deps.verifyTurnstile ?? verifyTurnstile)
  registerPublicSupport(app, deps.verifyTurnstile ?? verifyTurnstile)
  registerPublicDesigns(app)
  registerPublicMake(app, deps.verifyTurnstile ?? verifyTurnstile)
  registerPublicSite(app)
  registerPublicSiteMedia(app)
  registerPublicOffers(app)
  registerInternalAlbum(app)
  const billing = { sendEmail, fetch: deps.billingFetch ?? fetch }
  registerRazorpayWebhook(app, billing, subscriptionEvents)

  app.get('/v1/health', (c) => c.json({ ok: true, service: 'api', env: c.env.ENVIRONMENT }))

  // Better Auth: /v1/auth/sign-in/social, /v1/auth/email-otp/*, /v1/auth/sign-out, /v1/auth/get-session ...
  app.on(['GET', 'POST'], `${AUTH_BASE_PATH}/*`, (c) => createAuth(c.env, sendEmail).handler(c.req.raw))

  // Everything below needs a signed-in person.
  app.use('/v1/*', async (c, next) => {
    if (c.req.path.startsWith('/v1/public/') || c.req.path.startsWith(AUTH_BASE_PATH)) return next()
    if (c.req.path === WEBHOOK_PATH && c.req.method === 'POST') return next()
    const session = await createAuth(c.env, sendEmail).api.getSession({ headers: c.req.raw.headers })
    if (!session) return apiError(c, 401, 'signed_out', 'Please sign in again.')
    const u = session.user as SessionUser & { image?: string | null }
    if (await isSuspended(createDb(c.env.DB), u.id)) {
      return apiError(
        c,
        403,
        'suspended',
        'This account is suspended. Write to hello@linksmyevent.com if you think this is a mistake.',
      )
    }
    c.set('user', { id: u.id, email: u.email, name: u.name, avatarUrl: u.avatarUrl ?? u.image ?? null })
    c.set('sessionId', session.session.id)
    await next()
  })

  registerAdminRoutes(app, {
    accessFetch: deps.accessFetch,
    sendEmail,
    hostnamesFetch: deps.hostnamesFetch,
    billingFetch: deps.billingFetch,
    searchFetch: deps.searchFetch,
  })
  registerEventRoutes(app, { sendEmail })
  registerGuestRoutes(app)
  registerWishRoutes(app)
  registerMusicRoutes(app)
  registerReplyEmailRoutes(app)
  registerCopyRoutes(app)
  registerBuildRoutes(app, { sendEmail })
  registerBillingRoutes(app, billing)
  registerPhotosDownloadRoutes(app)
  registerStatsRoutes(app, { statsFetch: deps.statsFetch })
  registerDomainRoutes(app, { fetch: deps.hostnamesFetch ?? fetch, sendEmail })
  registerHelperRoutes(app, { sendEmail })
  registerAccountSupport(app)
  registerDataRoutes(app, { fetch: deps.hostnamesFetch ?? fetch, sendEmail, billingFetch: billing.fetch })
  registerFeedbackRoutes(app)
  registerMediaRoutes(app)
  registerAlbumFaceRoutes(app)
  registerAlbumRoutes(app)

  app.post('/v1/maps/resolve', async (c) => {
    const raw = (await c.req.json().catch(() => ({}))) as { url?: unknown }
    const result = typeof raw.url === 'string' ? await resolveMapsLink(raw.url, deps.mapsFetch) : null
    if (!result)
      return apiError(
        c,
        400,
        'invalid',
        'Please paste a Google Maps link (open the place in Google Maps and tap Share).',
      )
    return c.json(result)
  })

  app.get('/v1/me', async (c) => {
    const user = c.get('user')
    const workspaces = await listUserWorkspaces(createDb(c.env.DB), user.id)
    return c.json({ user, workspaces })
  })

  app.notFound((c) => apiError(c, 404, 'not_found', 'We could not find that.'))
  app.onError((err, c) => {
    // Hono catches the error before Sentry's wrapper can see it, so report it here.
    Sentry.captureException(err)
    // Never the message itself: a failed query's message carries the SQL and every bound value (names, phones).
    console.error('unhandled_error', errorLabel(err))
    return apiError(c, 500, 'server_error', 'Something went wrong on our side. Please try again.')
  })

  return app
}
