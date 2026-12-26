# 06 · SEO and performance

Speed and search are product features. A slow or invisible marketing site means no sign-ups. These rules apply to every phase; the checks run automatically on every code change.

## Targets (measured on mobile, slow 4G, mid-range Android)

| Page | Lighthouse Performance | SEO | Accessibility | Best Practices | Page weight |
| --- | --- | --- | --- | --- | --- |
| Marketing pages (`apps/site`) | 95+ | 100 | 95+ | 100 | under 500 KB first load |
| Template detail and SEO pages | 95+ | 100 | 95+ | 100 | under 600 KB |
| Couples' event pages (`workers/render`) | shown, no limit | n/a (noindex) | 90+ | 95+ | no limit (owner, 5 Dec 2026) |
| Couple app screens | 80+ | n/a | 95+ | 95+ | first screen JS under 200 KB gzip |

The designs' films (home page, designs, design pages) load only after the page itself has loaded, so they have their own
limit of 750 KB on top of the page's 500 KB (`apps/site/lighthouserc.cjs`, 26 Dec 2026). Speed and load time count as
before.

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
- Structured data (JSON-LD): `Organization` (logo, social links), `WebSite` (the name and how people write it; no SearchAction, Google stopped showing the search box), `SoftwareApplication` (with offers from Pricing), `FAQPage` on Home and Pricing, `BreadcrumbList` on template and SEO pages, `Article` on blog posts.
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

**Hidden for now (owner, 26 Dec 2026):** `/birthday-invitation-link` and `/baby-shower-invitation` forward to
`/templates` until those celebrations have designs (`HIDDEN_PAGES` in `apps/site/worker/route.ts`; the words are in
git history).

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
- The "Made with Linksmyevent" badge links to the homepage with `rel="nofollow noopener"`: Google asks for nofollow on "made with" links a product puts on its users' pages. It still brings visitors and brand searches.
- The link preview image is the cover at 800 px (or a 1200×630 JPEG when image resizing is on): WhatsApp drops previews whose image is too heavy (keep under about 300 KB).

## Automatic checks (CI)

- **Lighthouse CI** on every pull request for: Home, Templates, Pricing, one template page, one SEO page, one event page. Fails the build below the targets above.
  It runs against the built site compressed the way Cloudflare sends it (`apps/site/scripts/preview-compressed.mjs`): `astro preview` alone sends pages uncompressed, which made the home page weigh about 800 KB instead of the 350 KB a phone downloads (5 Dec 2026).
- **Bundle size check** (`size-limit`): fails if marketing JS > 60 KB gzip per page or app first-screen JS > 200 KB gzip.
- **Link checker** for broken internal links.
- **Structured data validation** (schema.org JSON-LD lint).
- Weekly: Search Console coverage and Core Web Vitals reviewed by the owner.

## Research, December 2026: what matters now

Checked against current guidance (Google Search Central, Bing, OpenAI and Perplexity crawler pages, WhatsApp's link
preview rules). Google's own pages could not be opened from the build machine, so wording comes from summaries of
them; check a page before quoting it.

**Already right:** fast pages, one `h1`, canonical links, Open Graph images (all under 140 KB), breadcrumbs, a
real-date `lastmod` on Ideas articles, ten city pages that each have their own words (a test stops copies),
couples' pages hidden from Google unless they choose, `robots.txt` open to every crawler (that includes the AI
search crawlers OAI-SearchBot and PerplexityBot).

**Changed 2 Dec 2026:** the badge link is nofollow; `WebSite` data carries the site name and its spellings and no
search box; link previews use a lighter image; the sitemap takes design pages from the designs list.

**Know, do not chase:**
- FAQ rich results are gone from Google (2026). The FAQ markup stays: it is valid and harmless.
- Stars in results need real ratings shown on the page, and Google gives none for a company's reviews of itself.
  We never add rating markup we cannot back.
- No `llms.txt`, no "AI" rewrites: Google's AI answers use the normal index. What helps is content only we have
  (real couples' pages, real numbers, our own guides).
- No Google Business Profile (online-only businesses are not eligible). No `hreflang` while the site is English only.
- Core Web Vitals targets are unchanged: LCP 2.5 s, INP 200 ms, CLS 0.1.

**To do at launch (roadmap Part 10):**
1. Owner: add the site to Google Search Console as a **Domain property** (one DNS record; it also covers couples'
   pages) and to Bing Webmaster Tools; submit `sitemap-index.xml` and `sitemap-ideas.xml`.
2. Owner: in Cloudflare, make sure "Block AI bots" and the managed `robots.txt` are off for the website, or the AI
   search tools cannot read it.
3. ~~IndexNow: tell Bing at once when the website or an article is published~~ (built 5 Dec 2026: articles,
   the website settings and designs; production only; `workers/api/src/indexnow.ts`). Bing's index also feeds
   other assistants. Steps 1 and 2 are written for the owner in `docs/07-launch.md` section O.
4. City pages: keep adding what only that city has (function names, customs, a real couple's page from there)
   before adding more cities. Pages that only swap the city name are what Google's spam rules punish.

**Content, in this order (needs the owner's words or data):**
1. Keyword check in Google Keyword Planner for India: "digital wedding invitation", "wedding invitation link",
   "WhatsApp wedding invitation", "wedding invitation website", "e-invite", "save the date". Then decide whether
   a page for "WhatsApp wedding invitation" earns its place beside `/wedding-website`.
2. Ideas articles timed 8 to 12 weeks before each wedding season (the season runs November to February, and
   again from April).
3. Real couples and real reviews in admin: the strongest thing the site can show, to people and to search.
4. Later, if the numbers say so: one page written in Hindi (Canva and Hostinger have one), with `hreflang` then.
5. Mentions from others: a founder story (YourStory, Inc42), Product Hunt, wedding blogs' real-wedding features,
   photographers and planners. No paid guest posts or link bundles.
