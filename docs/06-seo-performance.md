# 06 · SEO and performance

Speed and search are product features. A slow or invisible marketing site means no sign-ups. These rules apply to every phase; the checks run automatically on every code change.

## Targets (measured on mobile, slow 4G, mid-range Android)

| Page | Lighthouse Performance | SEO | Accessibility | Best Practices | Page weight |
| --- | --- | --- | --- | --- | --- |
| Marketing pages (`apps/site`) | 95+ | 100 | 95+ | 100 | under 500 KB first load |
| Template detail and SEO pages | 95+ | 100 | 95+ | 100 | under 600 KB |
| Couples' event pages (`workers/render`) | 85+ | n/a (noindex) | 90+ | 95+ | under 1 MB |
| Couple app screens | 80+ | n/a | 95+ | 95+ | first screen JS under 200 KB gzip |

Core Web Vitals (75th percentile of real users): **LCP < 2.5 s, CLS < 0.1, INP < 200 ms.** Watch them in Google Search Console and Cloudflare Web Analytics.

## How the marketing site stays fast

- **Astro, static HTML.** Zero JavaScript by default; only pages with animations load a small script, **after** the page is visible (`client:visible` / `requestIdleCallback`).
- **GSAP only where used**, imported per page (core + ScrollTrigger only when needed). Animations use `transform` and `opacity` only (no layout shifts). Hero text is visible immediately; animation is an enhancement, never a requirement to read the page.
- **Fonts:** self-host Plus Jakarta Sans (subset Latin, weights 400/600/800) and Cormorant Garamond italic (one weight) as WOFF2; `font-display: swap`; preload the main one; size-adjusted fallback to avoid layout shift.
- **Images:** Astro `<Image>` → AVIF + WebP, several widths with `srcset`/`sizes`, explicit width and height, `loading="lazy"` below the fold, `fetchpriority="high"` on the hero image only.
- **Hero phone animation:** built with HTML/CSS (as in the design), not a video or a big image.
- **No third-party scripts** except Cloudflare Web Analytics (tiny, cookieless). No chat widget on page load (load on click).
- **Caching:** static assets with hashed names, `Cache-Control: public, max-age=31536000, immutable`; HTML cached at the edge, purged on publish.
- **CSS:** one small critical CSS inlined, the rest loaded normally; no CSS framework bloat (use Tailwind with purge or hand-written CSS).

## Technical SEO checklist (marketing site)

- Unique `<title>` (≤ 60 chars) and meta description (≤ 155 chars) on every page, editable in admin Website settings (phase 2).
- One `<h1>` per page; logical `h2`/`h3`.
- `<link rel="canonical">` on every page; trailing-slash rule consistent; `www` → apex redirect (301).
- `sitemap.xml` generated at build (marketing pages, template pages, SEO pages, blog); `robots.txt` pointing to it.
- Open Graph + Twitter card tags with a 1200×630 image per page.
- Structured data (JSON-LD): `Organization` (logo, social links), `WebSite` (with SearchAction for templates), `SoftwareApplication` (with offers from Pricing), `FAQPage` on Home and Pricing, `BreadcrumbList` on template and SEO pages, `Article` on blog posts.
- `lang="en-IN"`; later `hreflang` when languages are added.
- Clean URLs: `/templates/kerala-kasavu`, `/wedding-website/kochi`, `/blog/how-to-make-a-wedding-website`.
- Custom 404 page with links to Home and Templates; no broken links (checked in CI).
- Internal links: every template page links to related templates and its occasion page; SEO pages link to templates.
- Submit to **Google Search Console** and **Bing Webmaster Tools**; verify domain via DNS.

## Content that can rank (India-first)

| Page type | Example URLs | Phase |
| --- | --- | --- |
| Template detail pages | `/templates/royal`, `/templates/kerala-kasavu` | 2 |
| Occasion pages | `/wedding-website`, `/birthday-invitation-link`, `/engagement-invitation`, `/baby-shower-invitation` | 2 |
| City + occasion pages | `/wedding-website/kochi`, `/wedding-website/chennai`, `/wedding-website/bangalore` | 2 |
| Comparison pages | `/vs/printed-cards`, `/vs/google-forms-rsvp` | 3 |
| Blog / guides | "How to collect RSVPs on WhatsApp", "Wedding website checklist" | 3 |

**Built (build roadmap Part 7, 2 Dec 2026):** the five occasion pages (`/wedding-website`, `/engagement-invitation`,
`/birthday-invitation-link`, `/baby-shower-invitation`, `/anniversary-invitation`), ten city pages under
`/wedding-website/` (kochi, thiruvananthapuram, kozhikode, thrissur, chennai, bangalore, hyderabad, mumbai, delhi,
pune), `/vs/printed-cards`, the "Ideas" blog at `/ideas` (articles from admin, in KV; `sitemap-ideas.xml` is listed
in `robots.txt`), `/reviews`, `/our-story` and `/invitation-guide`. Their words live in
`apps/site/src/content/landing.ts` and `guide.ts`; `landing.test.ts` fails if two cities share a tip, a timeline
note or a question. `/ideas` and `/reviews` stay `noindex` until something is published for them. Lighthouse
checks every new page type (`lighthouserc.cjs`).

Rules for SEO pages: each must be genuinely useful (real local tips, venue-type examples, sample pages, FAQs specific to that city/occasion). **No thin copy-paste pages with only the city name swapped**, because Google penalises those. Start with 10 strong city pages, not 500 weak ones.

## Couples' event pages and search engines

- **Hidden from Google by default:** `<meta name="robots" content="noindex, nofollow">` and `X-Robots-Tag: noindex` header. Guest names and venues should not appear in search results.
- Couples can turn on "Let Google show my page" in settings (phase 2).
- Rich link previews (Open Graph) still work for WhatsApp and Instagram because those don't need indexing.
- The "Made with Linksmyevent" badge links to the homepage with `rel="noopener"` (helps brand, not link schemes).

## Automatic checks (CI)

- **Lighthouse CI** on every pull request for: Home, Templates, Pricing, one template page, one SEO page, one event page. Fails the build below the targets above.
- **Bundle size check** (`size-limit`): fails if marketing JS > 60 KB gzip per page or app first-screen JS > 200 KB gzip.
- **Link checker** for broken internal links.
- **Structured data validation** (schema.org JSON-LD lint).
- Weekly: Search Console coverage and Core Web Vitals reviewed by the owner.
