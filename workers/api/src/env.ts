export interface Env {
  ENVIRONMENT: 'dev' | 'staging' | 'production'
  /** The origin of the couple's account, allowed to make signed-in writes: the website, e.g.
   * https://linksmyevent.com (the account lives at /account, build roadmap Part 1). */
  /** The website, where admin's preview links open (build roadmap Part 2). Defaults to APP_ORIGIN. */
  SITE_ORIGIN?: string
  /** IndexNow's public key (indexnow.ts): set in production only, where the website serves /<key>.txt. */
  INDEXNOW_KEY?: string
  APP_ORIGIN: string
  /** The admin panel's origin, e.g. https://admin.linksmyevent.com */
  ADMIN_ORIGIN: string
  /** Cloudflare Access team domain and audience tag. When both are set, admin routes need a valid Access token. */
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: string
  /** TEMPORARY staging test door (admin/access.ts). Never set in production. */
  ACCESS_TEST_CLIENT_ID?: string
  ACCESS_TEST_EMAIL?: string
  /** This API's own origin, e.g. https://api.linksmyevent.com (Better Auth base URL). */
  API_ORIGIN: string
  /** ".linksmyevent.com" so the session works on app. and api. (empty in dev: host-only cookie). */
  COOKIE_DOMAIN: string
  /** Where event pages and their scripts are served, e.g. https://linksmyevent.com (preview assets). */
  RENDER_ORIGIN: string
  /** A live page's address, with {slug}: https://{slug}.linksmyevent.com/ */
  EVENT_URL: string
  /** Turnstile site key the app shows (public). */
  TURNSTILE_SITE_KEY?: string

  /** Workers rate limiting binding: RSVPs per IP + event. */
  RSVP_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  /** Guests' wishes per IP + event (build roadmap Part 8). */
  WISH_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  /** Try first: pass and preview requests from signed-out visitors, per IP (plan 2026-12-02-try-first). */
  MAKE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  /** Contact form messages, per IP (POST /v1/public/support, build roadmap Part 7). */
  SUPPORT_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  /** Error reports from the apps, per IP (POST /v1/errors). */
  ERRORS_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  /** Which deployment is running (Sentry release). */
  CF_VERSION_METADATA?: { id: string }

  DB: D1Database
  KV: KVNamespace
  MEDIA: R2Bucket
  /** Nightly database backups (task 1.24). Separate from photos: different access, kept 30 days. */
  BACKUPS?: R2Bucket
  /** "Download everything" jobs (build roadmap Part 7): the API sends and consumes them. */
  EXPORTS?: Queue<{ exportId: string; part?: number; userId?: string }>

  // ---- secrets (wrangler secret put / .dev.vars) ----
  BETTER_AUTH_SECRET: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  RESEND_API_KEY?: string
  TURNSTILE_SECRET_KEY?: string
  /** Key for encrypting staff authenticator secrets (falls back to BETTER_AUTH_SECRET in dev). */
  STAFF_SECRET_KEY?: string
  /** Salt for hashing IP addresses (rate limits, RSVP spam). */
  IP_HASH_SALT?: string
  /** Sentry project DSN. Without it, nothing is sent to Sentry. */
  SENTRY_DSN?: string
  /** Page stats (Part 5): an API token with "Account Analytics: Read". Without it, stats say they are off. */
  CF_ANALYTICS_TOKEN?: string
  /** The Cloudflare account that holds the page stats dataset (public; a var). */
  CF_ACCOUNT_ID?: string
  /** The Analytics Engine dataset the page server writes visits to. */
  VISITS_DATASET?: string
  /** Own domains (Part 6): an API token with "SSL and Certificates: Edit" on the zone. Without it, adding
   * an address says own domains aren't switched on yet. */
  CF_SAAS_TOKEN?: string
  /** The linksmyevent.com zone, where couples' addresses are added as custom hostnames (public; a var). */
  CF_ZONE_ID?: string
  /** What a couple's CNAME record points at: the zone's fallback origin, pages.linksmyevent.com. */
  DOMAIN_TARGET?: string
  /** Most own addresses on the zone (default 100, the free custom hostnames), so nothing is billed by surprise. */
  DOMAIN_CAP?: string

  // ---- payments (plan 2026-12-03-payments). Without the keys, payments say they are not open yet. ----
  /** Razorpay's key id and secret, and the secret Razorpay signs webhooks with. Secrets, all three. */
  RAZORPAY_KEY_ID?: string
  RAZORPAY_KEY_SECRET?: string
  RAZORPAY_WEBHOOK_SECRET?: string
  /** A developer's machine only (the e2e's pretend Razorpay): ignored on staging and production. */
  RAZORPAY_API_URL?: string
  /** Razorpay plan ids for the monthly plans (not secret), made once per account by scripts/razorpay-plans.mjs. */
  RAZORPAY_PLAN_PLUS_MONTHLY?: string
  RAZORPAY_PLAN_PRO_MONTHLY?: string
  /** Who a receipt is from, as JSON `{ "name": "...", "address": "..." }` (not secret). */
  BILLING_SELLER?: string
  /** Checkout starts per account (10 a minute). */
  BILLING_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
}
