# 00 · Review of the build documents (before building)

Read once before phase 1. Each item says what the docs say, why it is a problem, and what we did about it. Items marked **Owner** need a decision from you; everything else was settled in code and can be changed.

## Missing inputs

| # | Finding | What we did |
| --- | --- | --- |
| M1 | The approved design canvas (`claude.ai/artifact/V5DkSzzFvEjm1jVP2v769G`) cannot be opened from the build account, and `docs/designs/` has no PNG exports. | Built from the tokens and screen lists in `04-design-system.md`. **Owner:** export the screens to `docs/designs/` (or share the canvas) so the next pass can match them exactly. |
| M2 | No prices for Plus / Pro / Business anywhere in the docs. | Phase 1 pricing page shows the four plans with their limits and "Free during beta". No invented prices. **Owner:** add prices before phase 2. |
| M3 | No real customer quotes or numbers. | The site uses no testimonials, ratings or user counts. Fake social proof would break trust (and consumer law). Add real ones after the beta. |

## Conflicts between documents

| # | Finding | What we did |
| --- | --- | --- |
| C1 | `CLAUDE.md` says Plus Jakarta Sans 400–800 and buttons are 700; `06-seo-performance.md` says self-host 400/600/800 only, so 700 would be faked by the browser. | Self-host the **variable** Plus Jakarta Sans (one WOFF2 file covers 200–800, Latin subset, ~25 KB). |
| C2 | Golden rule 10 says the site's words come from `site_settings`, but that table only arrives in phase 2 (task 2.16). | All marketing words live in one typed file (`apps/site/src/content/site.ts`) shaped like the future `site_settings.data` JSON. Phase 2 swaps the source; pages don't change. |
| C3 | `linksmyevent.com/<slug>` is served by `workers/render`, but `linksmyevent.com` is also the static Astro site. The docs don't say how one host does both. | The marketing site deploys as static assets with a small Worker in front: known asset paths are served from assets, anything else is passed to `workers/render` through a service binding. |
| C4 | The reserved slug list misses routes the site itself uses: `privacy`, `terms`, `refund-policy`, `contact`, `about`, `features`, `wedding-website`, `birthday-invitation-link`, `engagement-invitation`, `baby-shower-invitation`, `vs`, `legal`, `sitemap`, `robots`, `favicon`, `og`, `_astro`, `404`. A couple could take `/pricing`-style names that later collide. | Added to `packages/content/src/reserved.ts`. |

## Security

| # | Finding | What we did |
| --- | --- | --- |
| S1 | **LiquidJS does not escape output by default.** Couples type names, stories and FAQ answers; without escaping, `<script>` in a story runs on the event page (stored XSS on a `*.linksmyevent.com` host). | The renderer must create LiquidJS with `outputEscape: 'escape'`; templates use `| raw` only for our own trusted HTML. Added to the template rules. |
| S2 | The session cookie is on `.linksmyevent.com`, so it is also sent to every `<slug>.linksmyevent.com` event page, and `SameSite=Lax` treats those subdomains as the same site. Any script injection on an event page could make logged-in requests to the API. | S1 plus a strict CSP on event pages make this safe. The API also checks `Origin` on every write (`app.linksmyevent.com` only). |
| S3 | RSVP posts from `<slug>.linksmyevent.com` and custom domains to `api.linksmyevent.com` need CORS for every couple's domain. | Recommendation for 1.9: the render worker accepts `POST /_rsvp` on the event's own host and forwards to the API through a service binding. No CORS, and custom domains work the same way. |
| S4 | The planned CSP (`script-src 'self'`) blocks Turnstile and the Maps iframe. | CSP for event pages: `script-src 'self' https://challenges.cloudflare.com; frame-src https://www.google.com https://www.youtube-nocookie.com https://challenges.cloudflare.com`. |
| S5 | `mapsUrl` short links are followed with `fetch` from the API (SSRF surface). | Follow only after the host allow-list check, one hop, `redirect: 'manual'`, and re-check the final host before parsing. |

## Product and UX notes (from studying how the product will be used)

- The buyer is often a parent or a busy couple deciding on a phone, from a WhatsApp link. The site leads with the outcome (a real-looking invite on a phone with replies arriving) instead of a feature list, and keeps one action everywhere: **Make your page, free**.
- The pain we sell against is specific and Indian: chasing replies on WhatsApp, guessing headcounts for the caterer, guests calling to ask which hall the sangeet is in. Copy names those moments in plain words.
- Trust before sign-up: pages hidden from Google by default, we never touch money, no ads, works without an app for guests. These are stated near the CTA.
- The template gallery lets a visitor type their own names and see every design with them. Seeing your own names on a design is the moment people decide.

## Scope of this build pass

Done in order from `phase-1-mvp.md` (schema approved by the owner after the first pass):

| Task | Result | How to check |
| --- | --- | --- |
| 1.1 Monorepo | pnpm workspace, strict TS, ESLint, Prettier, Vitest, wrangler.toml (dev/staging/production), CI + deploy | `pnpm i && pnpm test` |
| 1.2 Content schema | `packages/content`: schema, defaults, migrations, publish checks, slugs, Maps links, RSVP rules, samples | `pnpm --filter @linksmyevent/content test` |
| 1.3 Database | `packages/db`: 19 tables, first migration, seed, query helpers tested on real D1 | `pnpm dev:data` (migrate + seed + KV) |
| 1.4 Sign-in | Better Auth in the API: Google + 6-digit email code, Turnstile, personal workspace, `/v1/me` | `pnpm --filter @linksmyevent/api test` |
| 1.5 Motion presets | `packages/motion`: 9 presets behind a swappable engine, off under reduced motion | `pnpm --filter @linksmyevent/motion dev` |
| 1.6 Renderer | `packages/renderer` + `workers/render`: LiquidJS with escaped output, filters, OG, CSP, edge cache, .ics, 404/410 | `pnpm --filter @linksmyevent/render dev` → http://priya-rahul.localhost:8788 |
| 1.7 Royal + starter kit | `templates/royal`, `packages/template-kit` (base template, preview server, sample photos) | `pnpm template:dev templates/royal` |
| 1.8 Checker | all 9 checks with a JSON report; Royal and the starter pass; broken fixture fails | `pnpm template:check templates/royal` |
| 1.9 RSVP | `POST /_rsvp` on the event host → API: Turnstile, rate limit, validation against the published page, duplicate rule, thank-you | submit the form on the Royal page |
| 1.10 App shell | `apps/app`: React 19, Vite, React Router, TanStack Query; bottom tabs on phones, sidebar on desktop; toasts, loading and error states | `pnpm --filter @linksmyevent/app dev` |
| 1.11 Sign-in | Google, or a 6-digit email code (Turnstile when configured) | `/signin` |
| 1.12 Setup | occasion → names and date → functions → link name → design → "Your page is ready" with confetti and WhatsApp share; saved at every step (replaced on 4 Dec 2026 by the design-first steps; `/setup` now forwards) | `/make` |
| 1.13 Maps links | `POST /v1/maps/resolve`: Google hosts only, one redirect hop, never blocks saving | add a function with a Maps link |
| 1.14 Home | link card, replies bar, remind, headcount per function, food, to-do, notes from guests | `/` |
| 1.15 My page | drag to reorder (touch and keyboard), show/hide, a form per section, change design and colours, live preview, publish | `/page` |
| 1.16 Photos | resized to WebP on the phone, upload with progress, cover, reorder, delete | `/photos` |
| 1.17 Guests | list, search, filters, new-from-the-page linking, headcount and food, one-tap WhatsApp reminders with Next guest | `/guests` |
| 1.18 Share & QR | copy, share sheet, editable WhatsApp message, QR as PNG and an A6 card PDF | `/share` |
| 1.20 Staff access | Staff table with roles; 2-step login (authenticator app, RFC 6238) once per session, secret sealed with AES-GCM, replayed codes refused, 5 wrong codes lock for 15 minutes; Cloudflare Access token checked on every admin call once configured; audit log on every action | `pnpm --filter @linksmyevent/api test` (admin tests) |
| 1.21 Admin screens | `apps/admin` (admin.linksmyevent.com): Overview, People (search, suspend, restore, read-only "see what they see"), Pages (unpublish, take down, restore, move to another person), Reports, Designs (publish, retire), Audit log; table + filters + detail drawer; buttons follow the role | `pnpm --filter @linksmyevent/admin dev` → http://localhost:5174 as `admin@linksmyevent.com` |
| 1.23 Safety and legal | "Report this page" on every event page (`/_report` on the page's own host: five reasons, optional details, Turnstile, 3 per page per hour per network). Scam word check on every publish (`packages/content/src/safety.ts`): a match goes to Reports as "Automatic check" with the words and where they are; publishing is never blocked and the couple isn't told. Taking a page down needs the rule it broke; the couple is emailed that rule (never the team's note), and again when it's restored. Consent line on the RSVP form; privacy and terms pages | the footer link on the Royal page; publish a story with "KYC" and open admin Reports |
| 1.24 Reliability | **Sentry** in the API, render worker, couple app and admin, through one privacy filter (`packages/monitoring`): no user, cookies, bodies or query strings, emails and phone numbers blanked. The apps load Sentry (32 KB) after the first screen, only when a DSN is set, and report through the API (`POST /v1/errors`). Guests' phones send our scripts' errors to `/_err` on the page host (0.5 KB, at most 3 per visit). A crashed screen shows a calm "Something went wrong" page. **Nightly backup** (01:47 India time) of the whole database to the `BACKUPS` R2 bucket as gzipped SQL, kept 30 days; restore rehearsed. **Event page check** every 10 minutes (a sample page built from a real design) and `/__health?deep=1` for an outside monitor. The admin Overview shows the last backup and page check. **"Your page is live" email** on the first publish. **Couple app deploy**: `apps/app/wrangler.toml` + generated security headers | `pnpm --filter @linksmyevent/db test` (backup + restore); admin Overview |
| 1.25 Beta launch (what can be built before your accounts) | **Feedback**: a one-tap "How easy was it?" right after the first publish, then "Anything we should fix or add?" (contact is opt-in); "Tell us what to improve" in More; admin **Feedback** with the average rating, new/done and "Email them" only when allowed. **Design upload** `pnpm template:upload <dir> --env staging|production`: the checker must pass, a live version can never be replaced, the design waits for review and is published in admin (a newer version shows behind the live one). **Team and flags** `pnpm staff add|remove|list`, `pnpm flag set|list`. **Pre-flight** `pnpm preflight staging|production`, also run by the Deploy workflow. **Launch checklist** in `docs/07-launch.md` | `pnpm preflight production`; `pnpm staff list` |
| Shared UI | `packages/ui`: tokens, base styles, Icon, Sheet, Toast, fields, loading/error states, API client; used by the couple app and admin | — |
| 1.22 Marketing site | Home, Designs, Pricing, legal, contact, 404; SEO and OG | `pnpm --filter @linksmyevent/site dev` |
| 1.22b Speed and SEO in CI | SEO/weight checker, size-limit, link checker, Lighthouse CI | see `apps/site/package.json` scripts |

Browser tests: `pnpm e2e` (couple: sign-in to live page, guest reply, photos, publish, QR; fails on any browser error, so it also catches the security policy blocking something) and `pnpm e2e:admin` (a guest reports the sample page and the couple publishes a scam word; staff sign in, set up 2-step login, see both in Reports, take the page down choosing the rule, check the couple's email names it, restore the page, look at what the couple sees, suspend and restore them, and find every action in the audit log; then the phone layout). Both pass. The couple test also passes against the production build served by Wrangler with its generated security headers.

Measured: marketing pages score 100/100/100/100 on Lighthouse mobile; Royal and the starter template score 99 performance and 100 accessibility; the guest page script is 1.6 KB plus 30 KB for the animation engine (gzip).

## Found while building (and fixed)

- The app cached "no pages yet" before setup and sent new couples back to the first setup screen after finishing. It now waits for the fresh list.
- Publishing set "last edited" a few milliseconds after "published", so the app always said there were unpublished changes. Publishing and changing the link no longer count as edits.
- Photos are served by `api.` to `app.`; the API's default security header blocked them. It now allows same-site, and the sandboxed editor preview (which can't send the cookie) gets signed links that expire after an hour.
- Screens faded in from opacity 0, which Chrome doesn't count as a first paint. They now start at 1%. With fonts self-hosted and preloaded, the sign-in screens score 100/100/100 on Lighthouse with no layout shift.

- D1 allows at most 100 bound values per statement. Bulk inserts (guest import in phase 2) must be chunked; `chunk()` and `D1_MAX_BOUND_VALUES` are in `packages/db`.
- A page cached before a deploy could load a newer page script. The render cache key now includes the deployment version, and the page script loads the presets by relative URL.
- On a subdomain any path (even `/favicon.ico`) rendered the whole page. Pages now render only at the event address; event pages carry an inline icon.
- Template `script.js` can import `@linksmyevent/motion` through an import map allowed by an exact CSP hash.

- React passes a nested `<dialog>`'s close event up to its parent dialog, so closing a confirm sheet inside a drawer also closed the drawer. Sheets and drawers now only react to their own close.
- Toasts were hidden under open sheets and drawers (dialogs sit in the browser's top layer, above any z-index). The toast box is now a popover, raised above whatever dialog is open when a new message arrives. This fixes the couple app's sheets too.
- In the admin drawer on phones, long emails and IDs widened grid columns past the screen. Grid columns are now capped and long words wrap.
- The audit log showed raw IDs. It now shows the person's email or the page's link name.

- The render worker's deployment version (part of the page cache key) was only bound in dev. Bindings aren't inherited by Wrangler environments, so staging and production would have used "dev" and could serve stale page HTML after a deploy for up to a day. Now bound in every environment.
- Sentry's SDK collects request bodies, cookies, headers and query strings by default. Switched off in the SDK, and scrubbed again before sending.
- Loading Sentry with `import('@sentry/react')` pulled in the whole SDK (155 KB gzip). A small module with only the two calls we use brings it to 32 KB.
- The couple app had no deploy setup. Added, with security headers generated per environment. The editor preview is a srcdoc frame, which takes the app's policy, so the policy allows what event pages load.
- The page script now loads the animation presets after it runs: the error reporter and countdowns never wait on them, and if they can't load the cover over the page lifts at once.
- **For the design team, before the first design with its own `script.js`:** the import map points to `/_lme/motion.js`, which in the editor preview resolves against the app, not the page host. The preview needs an import map with the absolute address (and its hash in the app's policy). No design uses `script.js` yet.

- The Deploy workflow never applied database migrations: staff 2-step login, report sources and feedback (migrations 0001–0003) would have been missing on staging and production. The API's deploy now applies migrations first (they only add tables and columns, so the running code keeps working).
- The `REPLACE_WITH_TURNSTILE_SITE_KEY` placeholder is a non-empty value: deployed as is, every guest's reply form would load Turnstile with an invalid key. The pre-flight check stops a deploy with any placeholder left.
- Designs only reached the database and KV through dev scripts, so a new production database would have had no designs. `pnpm template:upload` is the way in until the studio (phase 2, task 2.14).
- The admin sidebar's counts (open reports, new feedback) now refresh every minute.

- **Routing on the real domain.** A route `*.linksmyevent.com/*` matches every subdomain at any depth, and Cloudflare runs routes before Custom Domains, so the event page Worker would have answered `app.`, `api.`, `admin.`, `www.` and all of staging with "This link doesn't go anywhere". It now hands those on unchanged (`workers/render/src/resolve.ts`, `belongsToAnotherWorker`).
- **Staging event pages** were at `<slug>.staging.linksmyevent.com`: two levels deep, which Cloudflare's free certificate doesn't cover. They're now at `staging.linksmyevent.com/<slug>` (forwarded by the staging site, like `linksmyevent.com/<slug>` in production); page addresses come from `EVENT_URL` in the render Worker too. Production keeps `<slug>.linksmyevent.com`. Advanced Certificate Manager ($10 a month) would allow the subdomain form on staging, if ever needed.

## Open decisions (owner)

0. **How fast a publish reaches guests.** The phase 1 check says "publish updates the live page within seconds". Published pages live in Workers KV, whose reads are cached at each location for at least 30 seconds, so guests elsewhere can see the old page for up to about a minute (the app now says so). Getting to seconds everywhere would mean reading the page version from a Durable Object on every visit. Recommendation: keep KV for phase 1.

**Safety decisions to confirm:**
- **The scam word check flags, it doesn't block.** Blocking would stop real couples whose venue is on "Bank Road" or whose story mentions GPay, and would teach scammers which words to avoid. Strong words (loan, lottery, crypto, KYC, OTP, CVV, IFSC, Aadhaar, PAN card, UPI ID, "send money", "processing fee", bit.ly…) flag on their own; everyday money words (UPI, GPay, bank, payment, invest…) flag only when two appear. A few Hindi and Malayalam words are included. The list is in `packages/content/src/safety.ts`; tell us words you see in real scam pages.
- **The couple's email says which rule, not the team's note.** Staff notes can name the guest who reported or other details, so they stay in the audit log.

**Admin decisions to confirm:**
- **"Log in as" is a read-only "See what they see".** Staff get that person's pages, functions, replies, guests and photo counts, marked read-only, and every look is written to the audit log. Real impersonation (acting as the couple) would let staff change pages without the couple knowing. If support needs to fix something, they use the admin actions, which are audited. Approve this or ask for full impersonation.
- **Staff sign in with an email code only** (no Google on admin), then 2-step login. One way in is easier to protect.
- **Admin words match what couples see:** People, Pages, Designs, Reports (docs say Users, Events, Templates, Moderation), so support and couples use the same words.

**Reliability setup (owner, before staging):**
1. **Sentry**: done. Project `linksmyevent`; its DSN is a secret on all four Workers and is in the apps' deploy scripts (it's public in browser code, so no GitHub variable). The default alert emails the team about high-priority issues.
2. **R2 buckets** for backups: `lme-backups-staging` and `lme-backups`, private (no public access). The nightly job deletes copies older than 30 days.
3. **Outside uptime monitor** (UptimeRobot or Better Stack, free): check `https://status.linksmyevent.com/__health?deep=1` every 5 minutes, alert by email. The 10-minute check inside Cloudflare catches broken deploys and storage failures; only an outside monitor sees a Cloudflare or DNS outage.
4. The Turnstile site key is public and lives in the wrangler files and the apps' deploy scripts (no GitHub variable needed).

**Restore a backup** (rehearsed locally: every table, row and index came back identical):
1. Download it: Cloudflare dashboard → R2 → `lme-backups` → `d1/<date>.sql.gz`, or `wrangler r2 object get lme-backups/d1/<date>.sql.gz --remote --file backup.sql.gz`.
2. `gunzip backup.sql.gz`
3. Make an EMPTY database: `wrangler d1 create lme-restore-<date>`
4. `wrangler d1 execute lme-restore-<date> --remote --file backup.sql`
5. Check it (counts in admin, a few pages), then point `database_id` in `workers/api/wrangler.toml` at it and deploy. For an undo within the last 30 days, D1 Time Travel (`wrangler d1 time-travel restore`) is quicker; backups are for a deleted database or a problem found late. A backup does not hold who was signed in or sign-in codes waiting to be used (the `sessions` and `verifications` tables come back empty), so after a restore everyone signs in again.

**Admin access (owner, before staging):** in Cloudflare Zero Trust, add a self-hosted Access application for `admin.linksmyevent.com` (and `admin.staging.…`), allowing only team emails. Copy its Application Audience (AUD) tag and the team domain (`<team>.cloudflareaccess.com`) into `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN` in `workers/api/wrangler.toml` (staging and production). Until they're filled in, the API skips the Access check, and the email code plus 2-step login still apply. Set `STAFF_SECRET_KEY` as a Wrangler secret (it encrypts the 2-step secrets). Then add each team member to the `staff` table with their role; they set up 2-step login on first sign-in.

1. **WhatsApp preview image without a cover photo.** The spec asks for "a plain image with the names". Drawing text into a PNG inside a Worker needs an image library (satori/resvg, several hundred KB of WASM). Today: cover photo if there is one, otherwise the template's own `assets/og.png`; the title (with the names) still shows in the preview. Approve adding the library, or keep this.
2. Export the approved screens into `docs/designs/` (M1), and share plan prices (M2).
3. Real services to connect before staging: Cloudflare (D1/KV/R2 IDs in the wrangler files), Google OAuth client, Resend domain, Turnstile site and secret keys, Google Maps Embed key.

Next: the launch itself, from `docs/07-launch.md` (needs your accounts), and 1.19 launch templates (design team). Then phase 2. The studio (`apps/studio`, template upload and review) is phase 2 task 2.14; until then designers upload with the template kit and publish from admin.

## Payments: Razorpay shapes checked (plan 2026-12-03-payments)

Checked 4 Dec 2026, before Task 2 and Task 6. **Nothing here was tried against Razorpay itself: there were no keys yet.** Since then real test payments were made on staging (5 Dec 2026): see "Payments: paid for real on staging" below, which says which rows are now proven.

**What could and could not be read.** Razorpay's own documentation site (`razorpay.com/docs`) could not be opened from the build session (the host is not in the session's allowed network). So the shapes below were checked two ways only: (a) Razorpay's official Node SDK on GitHub (`razorpay/razorpay-node`: `documents/order.md`, `documents/subscription.md`, `documents/refund.md`, `documents/paymentVerfication.md` and `lib/utils/razorpay-utils.js`), which was read directly; (b) web search summaries of the docs pages, which are second-hand. Lines marked **not checked** come from memory of the API and must be looked at in Task 10.

| What our code sends or expects | Checked against | Result |
| --- | --- | --- |
| `POST /v1/orders` with `{ amount (paise), currency: 'INR', receipt, notes }`; answer has `id` | SDK `order.md` | matches; `receipt` is at most 40 characters (ours is our payment id, 20) |
| `GET /v1/orders/:id/payments` answers `{ entity: 'collection', count, items: [{ id, status, amount, order_id … }] }` | SDK `order.md` | matches |
| `POST /v1/subscriptions` with `{ plan_id, total_count, customer_notify, notes }`; answer has `id` | SDK `subscription.md`, search summary of the docs page | matches; `total_count` is required. That 60 monthly cycles is allowed: **not checked** |
| `POST /v1/subscriptions/:id/cancel` with `{ cancel_at_cycle_end: true or false }` | SDK `subscription.md` | matches (a boolean; false cancels at once) |
| `POST /v1/payments/:id/refund` with `{ amount }`; answer has `id` (`rfnd_…`) | SDK `refund.md` | parameters match; the REST path itself is the SDK's and was **not checked** on the docs page |
| `GET /v1/payments/:id` answers `id`, `status`, `amount`, `order_id` | SDK `order.md` (payment objects) | field names match; the path was **not checked** |
| Basic auth: key id as the user, key secret as the password | search summary (curl `-u key:secret`) | matches |
| Checkout answer for an order: HMAC-SHA256 hex of `order_id + "|" + razorpay_payment_id` with the key secret, using **our stored** order id | SDK `razorpay-utils.js` | matches |
| Checkout answer for a subscription: HMAC-SHA256 hex of `razorpay_payment_id + "|" + subscription_id` with the key secret, using **our stored** subscription id | SDK `razorpay-utils.js`, search summary of the integration guide | matches (the payment id comes first here) |
| Webhook: header `X-Razorpay-Signature` = HMAC-SHA256 hex of the raw body with the webhook secret (not the key secret) | SDK `razorpay-utils.js`, search summary of "Validate and test webhooks" | matches; we compare in constant time (the SDK uses `===`) |
| Webhook: header `x-razorpay-event-id` is the same for a repeat of the same event | search summary | matches; we also do not depend on it (the work itself is safe to repeat) |
| Webhook body: `{ event, payload: { payment: { entity: { id, order_id, amount, status } } } }` for `payment.captured` and `order.paid` (which also has `payload.order.entity.id`) | none | **not checked** (from memory) |
| Webhook body for `subscription.activated`, `.charged`, `.pending`, `.halted`, `.cancelled`, `.completed`: `payload.subscription.entity { id, notes }` and, for a charge, `payload.payment.entity { id, amount }` | none | **not checked** (from memory) |
| Checkout script `https://checkout.razorpay.com/v1/checkout.js`, options `key`, `order_id` or `subscription_id`, `amount`, `name`, `description`, `prefill.email`, `theme.color`, `handler`, `modal.ondismiss`; the handler gets `razorpay_payment_id`, `razorpay_order_id` or `razorpay_subscription_id`, `razorpay_signature` | search summary (the three returned fields) | the returned fields match; the options are **not checked** |

**Tried again before Task 6 and at the end of Task 9 (4 Dec 2026):** `razorpay.com` still could not be opened from the build session. Also **not checked**: the body of `POST /v1/plans` that `scripts/razorpay-plans.mjs` sends (from memory); run it with `--dry-run` first and compare with Razorpay's "Create a plan" page. And the wait for a refund that the refund policy page names (5 to 7 working days) is Razorpay's usual figure from memory, not read from their page.

**Before Task 10, someone with a browser should open these Razorpay pages and compare them with the "not checked" rows above:** Webhooks (the payload of `payment.captured`, `order.paid` and the six `subscription.*` events), Subscriptions (the largest `total_count` for a monthly plan), Standard Checkout (the options list), Plans API, Refunds API, Payments API (fetch a payment).

The code reads Razorpay's answers loosely on purpose: a field that is missing makes the event ignored (answered 200, nothing changed) rather than half-applied, and the daily job picks up any payment a webhook did not start.

## Payments: paid for real on staging (plan 2026-12-03-payments, Task 10)

5 Dec 2026. The owner put Linksmyevent's own Razorpay **test** keys, the webhook password and the webhook on staging. `payments_on` is on; `beta_unlimited` stays on (owner, 4 Dec 2026). Payments were made from the account at 390 px and 1280 px wide with Razorpay's demo bank (Netbanking, then "Success"). No real money moves in test mode.

| Check | Result |
| --- | --- |
| Yearly Plus and yearly Pro | the plan starts at once ("You're on Plus. Thank you."), the receipt opens, the receipt email is delivered (6 emails for 6 payments) |
| Plus, then Pro the same day | pays the difference: ₹5,000 less ₹2,999 left on Plus = ₹2,001 |
| Webhooks | Razorpay sends `payment.captured` and `order.paid` at the same moment for every payment. Both are taken; only one starts the plan and gives a receipt |
| The page's answer fails or the window is closed | the webhook alone starts the plan (seen while every answer failed, fix 1 below) |
| Coupon | made in admin (25% off Plus and Pro), shown in the account (Plus ₹3,000, Pro ₹3,750), paid with; admin shows it used once. Ending a code works |
| Refund from admin | the money goes back through Razorpay (its refund id is kept) and the audit log has it. Refunding an upgrade puts the couple back on the plan they had (Plus until 5 Dec 2027), with no "Your plan has ended" email; the dialog says so before the click |
| Give a plan from admin | a day before the running plan ends is refused ("This account already has a plan until a later day."); Pro until 31 Dec 2027 is given and the couple's screen shows it |
| Payment window | our logo and colour |
| Monthly Plus (bank mandate: Razorpay's demo bank, account 1111111111111, IFSC HDFC0000001) | the plan starts, receipt 000010, "Renews on 5 January 2027". Razorpay sends `payment.captured`, `order.paid`, `subscription.activated` and `subscription.charged` together |
| Cards for monthly | Razorpay's international test card is refused for auto-renew; its Indian recurring card needs its own OTP page (six boxes), and wrong tries lock it for a while. The bank mandate is the easy way to test |
| Stop auto-renew | the screen says "Ends on 5 January 2027" and Razorpay stops at the month's end |
| Plus monthly up to Pro monthly | ₹499, "You're on Pro" at once, receipt 000012; the old Plus auto-renew is cancelled at once (`subscription.cancelled` arrives) |
| Razorpay's answers | creating an order and a subscription, the checkout answer and its signature (orders and subscriptions), every webhook above and refunds work as the code expects. Still never tried: the daily job's catch-up (fetching an order's payments) |

**Found and fixed the same day:**

1. Every "Pay" was answered `bad_signature` (plans still started, through the webhook). Most likely the key secret saved in Cloudflare has a space or a line break at the end: Razorpay's own login ignores it, our signature check did not. Keys are now read without it (commit 93d9ef0, test `billing-keys.test.ts`).
2. Receipt numbers skipped (000001, 000003, 000005): the two webhooks and the page's answer each took a number. Now only the one that settles the payment takes a number; 000007, 000008 and 000009 came in order (93d9ef0).
3. A refund of an upgrade dropped the couple to Free although they had paid for Plus. Each payment now remembers the plan it replaced, and a refund gives it back (74f99fa, migration 0025).
4. Razorpay's window showed a plain "L" instead of our logo; a receipt showed the email twice when the account has no name (3f11da4).
5. A monthly plan paid by bank mandate: the window hands back the mandate's own sign-up payment, not the ₹399. Our check took that for a wrong amount, made a "Needs a look" row and the couple saw an error, although the plan started a second later. Now the check waits for the month's charge and the screen says "Your payment went through" (e6b3bac, test `billing-mandate.test.ts`). One "Needs a look" row from before the fix stays on staging (`bpy_ZSZVtjHMCXezpgyV`, test money).
6. Picking monthly again after stopping auto-renew took ₹399 at once and added the month after the paid one, so "Renews on" showed a day a month after Razorpay's real charge. Going up to Pro then threw both paid Plus months away (₹798, more than the ₹399 the plan allows). Now the new auto-renew starts when the paid month ends: today Razorpay only checks the card or bank, the screen says "Auto-renew is on again. Your next payment is on …", and the first charge on that day pays it (test `billing-again.test.ts`). Tried on staging after the fix (82e0ec2): Pro monthly stopped, then "Choose Pro again": the card said "Nothing more to pay now… Your next payment is on 5 January 2027", Razorpay's window said "Linksmyevent Pro, monthly from 5 January 2027", the bank mandate went through, the screen said "Auto-renew is on again" and "Renews on 5 January 2027"; no receipt and nothing for our team to look at. Then, with `subscription.authenticated` ticked by the owner: stopping that not-yet-started auto-renew stopped it at once at Razorpay (`subscription.cancelled` arrived, the plan still ends on 5 January 2027), and picking it again brought `subscription.authenticated`, taken without trouble. Razorpay's `subscription.authenticated` event is now used too: the owner ticks it on the webhook (`docs/07-launch.md` step 6).
7. A couple with a paid year of Plus could pick Pro with "Monthly" and lose the rest of the year. Now Pro monthly is refused until the year's last 30 days; the card says "You pay for Plus by the year, so go up to Pro yearly. The days of Plus you have not used come off the price." with a "Show yearly" button. Every other upgrade says "Pro starts today, and your Plus stops." before paying (test `plan-card.test.ts`).
8. The Pro card said "₹5,000 struck, ₹1 for one year" and "₹3,749 comes off for the days of Plus you have not used". Plus had been paid in full (₹4,000) a few hours before an offer started, and the offer brought a year of Pro to ₹3,750, below what was left of Plus. The unused days were held to "the new price less ₹1", so going up cost ₹1, about ₹248 of the days was lost, and the card left out the offer, so its numbers did not add up. Now the days can cover all of Pro: the card says "Nothing to pay" and "With the offer, a year of Pro is ₹3,750. The days of Plus you have not used cover all of it, so Pro starts today with nothing to pay.", "Go up to Pro" switches at once with no payment window, Pro runs a year from that day (two taps at once cannot add a second year), and a ₹0 receipt and email keep the record. When some is still to pay, the card names the offer first ("With the offer, a year of Pro is ₹3,750. ₹3,000 comes off…"). The leftover days are not paid back, and a credit never leaves less than ₹1 to pay (Razorpay takes nothing under ₹1): the days cover those few paise too. Tried end to end on staging with a test account: receipt 000014 for ₹0 followed the owner's 000013 with no gap (tests `prices.test.ts`, `billing-checkout.test.ts`, `billing-apply.test.ts`, `plan-card.test.ts`, `pay.test.ts`).
9. Found by the review of item 8 (5 Dec 2026), all fixed:
   - Admin could not take back an upgrade that cost nothing. Payments now shows **Undo** for it: no money moves, the account goes back to Plus until its own end, and the audit log says "Undid an upgrade that cost nothing" (`admin-billing.test.ts`, `words.test.ts`).
   - The Plus payment whose unused days paid for an upgrade could be refunded while Pro still ran: the couple would keep Pro and have those days' money back too. It is now refused with "This payment’s unused days paid for the upgrade to Pro on … Refund (or Undo) that upgrade first." (`admin-billing.test.ts`).
   - A try that stopped half way (after the plan was written) and was tried again added a second year, for a renewal and for an upgrade. The end is now worked out from the plan as it was before the first try (`billing-apply.test.ts`). This was older than item 8.
   - A ₹0 switch that stopped half way kept its receipt number and was given up after 3 days, leaving the couple on Pro with no receipt. The daily job now finishes it with the same number, unless a newer payment took its place (`billing-daily.test.ts`). The couple sees "Something went wrong while switching your plan. Nothing was charged. Please try again in a minute.", not a message about a payment window (`billing-checkout.test.ts`).
   - The button said "Opening the payment window…" while switching for ₹0; it now says "Switching to Pro…" (`plan-card.test.ts`).

**Not done yet:** "charge now" and a failed charge (Razorpay's test mode cannot charge a subscription before its day; `billing-monthly.test.ts` covers both); replaying a webhook from Razorpay's dashboard (the double events above already show that a repeat changes nothing); the limits with `beta_unlimited` off (kept on by the owner; the unit and browser tests cover them).
