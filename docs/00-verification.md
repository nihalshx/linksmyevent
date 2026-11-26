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

Done in order from `phase-1-mvp.md`:

| Task | Result | How to check |
| --- | --- | --- |
| 1.1 Monorepo | pnpm workspace, strict TS, ESLint, Prettier, Vitest, wrangler.toml (dev/staging/production), CI + deploy workflows | `pnpm i && pnpm test`; `pnpm --filter @linksmyevent/api dev` then open `localhost:8787/v1/health` |
| 1.2 Content schema | `packages/content`: Zod schema, defaults per occasion, migrations, publish checks, slug rules, Maps link parsing, 5 sample files, 56 tests | `pnpm --filter @linksmyevent/content test` |
| 1.5 Motion presets | `packages/motion`: 9 presets behind a swappable engine (GSAP now), `data-anim` scanner, off under reduced motion, 18 tests + demo | `pnpm --filter @linksmyevent/motion dev` |
| 1.22 Marketing site | Home, Designs, Pricing, Privacy, Terms, Contact, 404. Self-hosted fonts, OG images, JSON-LD, sitemap, robots. A Worker sends `linksmyevent.com/<slug>` to the renderer | `pnpm --filter @linksmyevent/site dev` |
| 1.22b Speed and SEO in CI | SEO/weight checker, size-limit, link checker, Lighthouse CI budgets | `pnpm --filter @linksmyevent/site build && pnpm --filter @linksmyevent/site check:seo` |

Measured on this build (Lighthouse 13, mobile, simulated slow 4G):

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | Weight |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home | 100 | 100 | 100 | 100 | 0.9 s | 0 | 102 KB |
| Designs | 100 | 100 | 100 | 100 | 0.6 s | 0 | 64 KB |
| Pricing | 100 | 100 | 100 | 100 | 0.6 s | 0 | 36 KB |

No horizontal scrolling at 360, 390, 768, 1024 or 1280 px. GSAP (28 KB gzip) loads only after the page is visible and never under reduced motion.

## Before the next pass (owner)

1. **Review the content schema** (`packages/content/src/schema.ts`), as task 1.2 asks. Two calls to confirm:
   - A draft may have **0 functions**; publishing needs at least 1 (`publishProblems`). The doc says 1..12.
   - `mainDate` stays **required**, so setup step 2 asks for names and the date together.
2. Export the approved screens into `docs/designs/` (M1) so the next pass can compare against them.
3. Share prices for Plus / Pro / Business when decided (M2).

Next tasks in order: 1.3 database, 1.4 auth, 1.6 renderer + 1.7 Royal template, 1.8 checker, 1.9 RSVP.
