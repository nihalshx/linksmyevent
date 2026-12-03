export interface Env {
  ENVIRONMENT: 'dev' | 'staging' | 'production'
  /** linksmyevent.com in production, localhost in dev. */
  ROOT_DOMAIN: string
  /** "true" where this Worker also has the zone-wide route for own domains (production, wrangler.toml). */
  ZONE_ROUTE?: string
  /**
   * A live page's address, with {slug}: https://{slug}.linksmyevent.com/ in production,
   * https://staging.linksmyevent.com/{slug} on staging (two-level subdomains get no free
   * certificate). Without it: <slug>.<ROOT_DOMAIN> on the request's scheme and port.
   */
  EVENT_URL?: string
  /** Google Maps Embed API key, restricted to our domains (optional). */
  MAPS_EMBED_KEY?: string
  TURNSTILE_SITE_KEY?: string
  /** "on" when Cloudflare Image Resizing is enabled on the zone (JPEG previews for WhatsApp). */
  IMAGE_RESIZING?: string
  /** Which deployment is running; part of the page cache key so a deploy never serves old HTML. */
  CF_VERSION_METADATA?: { id: string }
  KV: KVNamespace
  MEDIA: R2Bucket
  /** The API worker, for RSVPs posted to /_rsvp on the event's own host (task 1.9). */
  API?: Fetcher
  /** Page stats: one data point per guest page view (Workers Analytics Engine; Part 5). */
  VISITS?: AnalyticsEngineDataset
  /** Page password tries (POST /_pass), per IP and page (plan 2026-12-02-page-features). */
  PASS_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  /** Guests' album ZIP files (GET /_al/…/zip): at most 6 a minute per network and page. */
  ZIP_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  /** Error reports from guests' phones (POST /_err), per IP. */
  ERRORS_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> }
  /** Sentry project DSN (secret). Without it, nothing is sent to Sentry. */
  SENTRY_DSN?: string
}
