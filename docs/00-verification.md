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
| 1.12 Setup | occasion → names and date → functions → link name → design → "Your page is ready" with confetti and WhatsApp share; saved at every step | `/setup` |
| 1.13 Maps links | `POST /v1/maps/resolve`: Google hosts only, one redirect hop, never blocks saving | add a function with a Maps link |
| 1.14 Home | link card, replies bar, remind, headcount per function, food, to-do, notes from guests | `/` |
| 1.15 My page | drag to reorder (touch and keyboard), show/hide, a form per section, change design and colours, live preview, publish | `/page` |
| 1.16 Photos | resized to WebP on the phone, upload with progress, cover, reorder, delete | `/photos` |
| 1.17 Guests | list, search, filters, new-from-the-page linking, headcount and food, one-tap WhatsApp reminders with Next guest | `/guests` |
| 1.18 Share & QR | copy, share sheet, editable WhatsApp message, QR as PNG and an A6 card PDF | `/share` |
| 1.22 Marketing site | Home, Designs, Pricing, legal, contact, 404; SEO and OG | `pnpm --filter @linksmyevent/site dev` |
| 1.22b Speed and SEO in CI | SEO/weight checker, size-limit, link checker, Lighthouse CI | see `apps/site/package.json` scripts |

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

## Open decisions (owner)

0. **How fast a publish reaches guests.** The phase 1 check says "publish updates the live page within seconds". Published pages live in Workers KV, whose reads are cached at each location for at least 30 seconds, so guests elsewhere can see the old page for up to about a minute (the app now says so). Getting to seconds everywhere would mean reading the page version from a Durable Object on every visit. Recommendation: keep KV for phase 1.

1. **WhatsApp preview image without a cover photo.** The spec asks for "a plain image with the names". Drawing text into a PNG inside a Worker needs an image library (satori/resvg, several hundred KB of WASM). Today: cover photo if there is one, otherwise the template's own `assets/og.png`; the title (with the names) still shows in the preview. Approve adding the library, or keep this.
2. Export the approved screens into `docs/designs/` (M1), and share plan prices (M2).
3. Real services to connect before staging: Cloudflare (D1/KV/R2 IDs in the wrangler files), Google OAuth client, Resend domain, Turnstile site and secret keys, Google Maps Embed key.

Next tasks in order: 1.19 launch templates (design team), 1.20 staff access, 1.21 admin screens, 1.23 safety and legal, 1.24 reliability, 1.25 beta launch.
