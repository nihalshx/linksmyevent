# Website Pages and Blog (Part 7a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the website pages people find through Google or share: five occasion pages, the first ten city pages, a comparison page, the "Ideas" blog with an admin editor, and the Reviews, Our story and Invitation guide pages.

**Architecture:**
- **Fixed SEO pages are static Astro pages built ahead of time:** occasion, city, comparison and guide. Their words live in typed content files, the same way the legal and design pages already work.
- **Pages whose words admin owns render on request** from the published website settings in KV: Reviews and Our story.
- **Blog articles live in a new D1 `articles` table.** Publishing copies each article and the article list to KV. The site renders `/ideas` and `/ideas/<slug>` at the edge from KV. Their own sitemap file is listed in `robots.txt`.
- **The article text is a small Markdown subset.** One shared, tested renderer in `packages/content` turns it into safe HTML for both the site and admin's preview.

**Tech Stack:** Astro (site), Hono + D1 + KV (API), React (admin), Zod (contract), Vitest, Playwright, Lighthouse CI.

**Spec:**
- `docs/superpowers/plans/2026-11-30-build-roadmap.md`, Part 7, items 1–3. Items 4–6 are Part 7b, a separate plan.
- Boards: WebOccasion, WebCity, WebCompare, WebBlog, WebArticle, AdminBlog, WebReviews, WebStory and WebGuide on https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP.
- `docs/06-seo-performance.md`: URLs, budgets, and the rule against thin city pages.

## Decisions

- **Split Part 7 in two plans.** 7a is the website pages and blog, here. 7b is admin designs, the support inbox and "Your data". Both run back to back before the Part 7 report.
- **URLs:**
  - Occasion pages: `/wedding-website`, `/engagement-invitation`, `/birthday-invitation-link`, `/baby-shower-invitation`, `/anniversary-invitation`.
  - City pages: `/wedding-website/<city>`, for `kochi`, `thiruvananthapuram`, `kozhikode`, `thrissur`, `chennai`, `bangalore`, `hyderabad`, `mumbai`, `delhi` and `pune`.
  - `/vs/printed-cards`, `/ideas`, `/ideas/<slug>`, `/reviews`, `/our-story`, `/invitation-guide`. All of these are already reserved slugs.
- **Only real designs.** The boards show sample designs (Kolam card, Peacock, Jasmine) that don't exist. Pages list the real designs from `apps/site/src/content/templates.ts` for that occasion.
- **Where the words live.**
  - SEO pages keep their words in `apps/site/src/content/landing.ts`. The words admin edits in `site_settings` are, as since Part 2: home sections, reviews, couples, questions, search titles and stats. Our story now joins them.
  - Ruling: golden rule 10 covers the admin-owned parts. Long local copy is reviewed like code.
- **Reviews gain an optional occasion, city and month** for the Reviews page filters and the line under each name. The list grows from 12 to 60. The home page still shows its first few.
- **Our story is new in site settings:** `story: { line, parts: [{ title, text }] }`, with at most 6 parts.
  - Defaults carry only "What we saw" and "What we made". The owner's own parts ("How it started", "Today") stay empty, so they are hidden; placeholder words never ship.
  - The numbers show only when real: designs (the published list), couples (`stats.couples`) and the rating (`ratingLine`).
- **Article Markdown subset:**
  - Paragraphs, `## ` and `### ` headings, `**bold**` and `_italic_`.
  - `[text](https://… or /path)` links. Any other scheme becomes plain text.
  - `- ` lists, `![alt](med_xxx)` site photos, and a line `[[try]]` for the "Try it with your own names" box.
  - Everything is HTML-escaped first, so no HTML from the text ever reaches the page.
- **Topics:** `planning`, `invitations`, `guests`, `functions`, `photos` ("Planning", "Invitations", "Guests", "Functions", "Photos").
- **Read time:** words ÷ 200, rounded up, at least 1 minute.
- **Blog permissions:** reuse `site.edit` (super admin). Every action is written to the audit log.
- **When there are no articles,** `/ideas` shows "New ideas are on their way" and is `noindex`. Its sitemap is empty. We don't make up articles.
- **"The line draws itself":** CSS scroll-driven animation (`animation-timeline: view()`). Browsers without it, and visitors with reduced motion, see the full line. No JavaScript.
- **Save as PDF:** a button that calls `window.print()`, plus a print stylesheet. The only script on the guide page is under 1 KB.

## Global Constraints

- Lighthouse mobile on every new page type: performance ≥ 0.95, SEO = 1, accessibility ≥ 0.95, best practices = 1, LCP ≤ 2.5 s, CLS ≤ 0.1, total weight ≤ 512,000 bytes (`apps/site/lighthouserc.cjs`). Never `lhci autorun`. Run `astro preview stop` before and after `lhci collect`.
- `check-site.mjs`:
  - one `<h1>` per page;
  - title 30–60 characters, description 70–160;
  - canonical, Open Graph image, valid JSON-LD;
  - first-load weight ≤ 500 KB, JS ≤ 60 KB gzip.
- JSON-LD: `BreadcrumbList` on occasion, city and comparison pages; `FAQPage` where there are questions; `Article` on blog posts (docs/06).
- No thin pages. Every city has its own timeline, its own four tips and its own three questions. A test proves that no two cities share a tip or a question.
- Plain words; phone first (375–390 px); touch targets ≥ 44 px; contrast 4.5:1; `prefers-reduced-motion` respected.
- No sample prices, sample reviews or invented numbers on any page that can reach production.
- Admin writes accept only the admin origin. Zod checks every input.

## Review Focus

1. **Article text with HTML or a `javascript:` link** (`<script>`, `<img onerror>`, `[x](javascript:alert(1))`). It renders as plain text, never as markup or a live link. *Task 1 renderer tests.*
2. **Publishing an article whose link is already taken, or changing the link of a published article.** The answer is 409 `taken`. A changed link removes the old KV key, so no stale copy stays at the old address. *Task 3 tests.*
3. **A city page that is just another city's copy with the name swapped.** It fails the uniqueness test. *Task 6 test.*
4. **Reviews with no occasion, city or month (older settings).** They still show, under "All", with just the names. The rating counts verified reviews only. *Task 1 resolve test and Task 7 render test.*
5. **KV missing or broken on `/ideas`, `/reviews` or `/our-story`.** The page still renders from defaults, and never errors. *Task 5 and Task 7 loader tests.*

---

### Task 1: The contract: articles, reviews and the story

**Files:**
- Create: `packages/content/src/article.ts`; export from `packages/content/src/index.ts`
- Modify:
  - `packages/content/src/site-settings.ts`: `ReviewSchema` gains `occasion?`, `city?` and `month?`; reviews go up to 60; `SiteSettingsSchema` gains `story`; plus `resolveSiteSettings`.
  - `packages/content/src/site-defaults.ts`: `story` defaults.
  - `packages/content/src/ids.ts`: prefix `art`.
- Test: `packages/content/test/article.test.ts`, `packages/content/test/site-settings.test.ts` (extend)

**Interfaces:**
- Produces:
  - `ARTICLE_TOPICS = ['planning','invitations','guests','functions','photos'] as const`; `TOPIC_NAMES: Record<Topic,string>`.
  - `ArticleInputSchema`:
    - `title` 1–120; `slug`, checked with `checkSlug`-like rules: `^[a-z0-9]+(?:-[a-z0-9]+)*$`, 3–80;
    - `topic`; `body` 1–40,000; `seoTitle` ≤ 60; `seoDescription` ≤ 155;
    - `coverMediaId: med_… | null`.
  - `PublishedArticle = { slug, title, topic, body, seoTitle, seoDescription, coverMediaId, minutes, publishedAt, updatedAt }`; `ArticleCard = Omit<PublishedArticle,'body'>`.
  - `readMinutes(body: string): number`.
  - `articleHtml(body: string, opts: { mediaUrl: (id: string) => string }): string` gives safe HTML. `[[try]]` becomes `<aside class="article-try">…<a class="btn btn-primary" href="/account/make">Make your page, free</a></aside>`.
  - `articleExcerpt(body: string, max = 155): string` is the first paragraph as plain text.
  - `Review` gains `occasion?: 'wedding'|'engagement'|'birthday'|'baby_shower'|'anniversary'|'festive'`, `city?: string` (≤ 60) and `month?: string` (`YYYY-MM`).
  - `SiteSettings.story: { line: string (≤ 300); parts: { title: string (1–60); text: string (≤ 600) }[] (≤ 6) }`.
  - `storyParts(s)` returns the parts with non-empty text.

- [ ] **Step 1: Write failing tests.**
  - `articleHtml`:
    - `## Ask one small question` becomes `<h2 id="ask-one-small-question">Ask one small question</h2>`.
    - Paragraphs, `**b**` and `_i_` render.
    - `- a\n- b` becomes `<ul><li>a</li><li>b</li></ul>`.
    - `[Pricing](/pricing)` becomes `<a href="/pricing">`. `[x](https://example.com)` gets `rel="noopener"`.
    - `[x](javascript:alert(1))` shows as plain text `x`.
    - `<script>alert(1)</script>` is escaped and `<img src=x onerror=…>` is escaped.
    - `![Haldi](med_abc123)` becomes `<img src="{mediaUrl}" alt="Haldi" loading="lazy" …>`. `![x](https://evil)` is dropped.
    - `[[try]]` becomes the try box.
  - `readMinutes`: 1 word gives 1; 1,000 words give 5.
  - `articleExcerpt` strips the Markdown.
  - Settings:
    - A review without the new fields still parses.
    - `month: '2026-13'` is refused.
    - 61 reviews are trimmed to 60 by `resolveSiteSettings`.
    - Older settings without `story` get the defaults.
    - The defaults' visible parts are exactly "What we saw" and "What we made". No default text contains `[`.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/content test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Escape the whole text first, then apply the patterns line by line. Heading ids come from a slug of the heading text.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(content): articles, review details and our story`.

### Task 2: The articles table

**Files:**
- Modify: `packages/db/src/schema.ts` (`articles`)
- Create:
  - migration `0007_articles.sql` (generated, then renamed);
  - `packages/db/src/blog-queries.ts`, exported from the index.
- Test: `packages/db/test/blog-queries.test.ts`

**Interfaces:**
- Produces:
  - **Table `articles`:**
    - `id` (`art_`), `slug` unique, `title`, `topic`, `body`;
    - `seoTitle`, `seoDescription` (default `''`), `coverMediaId` null;
    - `status` `draft|published` (default draft), `publishedAt` null;
    - `createdBy` (staff id), `createdAt`, `updatedAt`.
  - **Queries:**
    - `listArticles(db)`: newest updated first, without `body`.
    - `getArticle(db, id)`, `getArticleBySlug(db, slug)`.
    - `createArticle(db, input & { createdBy })` returns the row.
    - `updateArticle(db, id, patch)`, `setArticleStatus(db, id, status, at)`, `deleteArticle(db, id)`.
    - `publishedArticles(db)`: newest published first, with body.

- [ ] **Step 1: Write failing tests:**
  - create, then get by slug;
  - a second article with the same slug throws;
  - `listArticles` leaves out `body`;
  - `publishedArticles` returns only published ones, newest first.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/db test`. Expected: FAIL.
- [ ] **Step 3:** Add the table, generate the migration and write the queries.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(db): articles table`.

### Task 3: Blog API for admin

**Files:**
- Create: `workers/api/src/admin/blog.ts` (`registerBlogRoutes(app, { guard, audit })`, `publishBlog(env)`)
- Modify: `workers/api/src/admin/routes.ts` (register)
- Test: `workers/api/test/admin-blog.test.ts`

**Interfaces:**
- Consumes: Task 1 schemas and `readMinutes`; Task 2 queries; `staffClient` from the test helpers.
- Produces (all `site.edit`, writes from the admin origin only):
  - `GET /v1/admin/articles` → `{ articles }`.
  - `GET /v1/admin/articles/:id` → `{ article }`.
  - `POST /v1/admin/articles` with `ArticleInput` → 201 `{ article }`.
  - `PUT /v1/admin/articles/:id` → `{ article }`.
  - `POST /v1/admin/articles/:id/publish` and `POST /v1/admin/articles/:id/unpublish` → `{ article }`.
  - `DELETE /v1/admin/articles/:id` → `{ ok }`.
  - `publishBlog(env)` rewrites KV `blog:index` (`ArticleCard[]`, newest first) and `blog:post:<slug>` (`PublishedArticle`) for every published article. It deletes the KV keys of unpublished, deleted or renamed ones.
  - Each write is audited: `article.create`, `article.update`, `article.publish`, `article.unpublish`, `article.delete`.

- [ ] **Step 1: Write failing tests:**
  - support or a designer → 403;
  - a super admin creates a draft, and nothing is in KV;
  - publish → KV `blog:index` has the card with `minutes`, and `blog:post:<slug>` has the body;
  - a slug used by another article → 409 `taken` "Another article uses this link.";
  - renaming a published article's slug deletes the old `blog:post:` key and writes the new one;
  - unpublish removes it from the index and deletes its post key;
  - delete removes the row and the keys;
  - a bad topic → 400;
  - every write appears in the audit log;
  - a write from the app origin → 403.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run admin-blog`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): blog articles for admin`.

### Task 4: Admin: Blog, review details and Our story

**Files:**
- Create: `apps/admin/src/routes/Blog.tsx` (list and editor, board AdminBlog)
- Modify:
  - `apps/admin/src/main.tsx` (route `/blog`);
  - `apps/admin/src/components/Shell.tsx` (nav "Blog", `site.edit`);
  - `apps/admin/src/routes/Website.tsx` (review fields; an "Our story" group).

**Interfaces:**
- Consumes: Task 3 routes; Task 1 `articleHtml`, `readMinutes`, `TOPIC_NAMES`; `siteMediaUrl` (admin's own helper); the existing site media picker on the Website screen.

- [ ] **Step 1: Build Blog to match the board.**
  - Title "Blog" and the line "Articles for the Ideas pages." "New article" opens an empty editor.
  - The list shows each title with a "Published" or "Draft" pill.
  - Editor fields: Title; Link (filled from the title until edited, shown as `linksmyevent.com/ideas/<link>`); Topic (select); Words.
  - Toolbar buttons insert Markdown at the cursor: Heading, Bold, Link, List, Photo (opens the site media picker). Each has an `aria-label`.
  - "Google and sharing": "Title on Google" with an "N of 60 letters" counter, "Description on Google" with "N of 155 letters", and a Cover picture.
  - Buttons: "Preview" (renders `articleHtml` in a panel), "Save draft", "Publish" / "Unpublish", and "Delete" (asks first).
- [ ] **Step 2: Extend Website.**
  - Each review gets Occasion (select, optional), City and Month (`type="month"`).
  - A new group "Our story" has the line and up to 6 parts (title and text), with add and remove. Hint: "Parts without text stay hidden on the website."
- [ ] **Step 3:** Run `pnpm --filter @linksmyevent/admin typecheck` and `pnpm exec eslint apps/admin/src`. Expected: PASS.
- [ ] **Step 4:** Commit `feat(admin): blog editor, review details and our story`.

### Task 5: Ideas on the website

**Files:**
- Create:
  - `apps/site/src/lib/blog.ts` (`loadArticles(kv)`, `loadArticle(kv, slug)`);
  - `apps/site/src/pages/ideas.astro` and `apps/site/src/pages/ideas/[slug].astro` (both `prerender = false`);
  - `apps/site/src/pages/sitemap-ideas.xml.ts`.
- Modify:
  - `apps/site/src/pages/robots.txt.ts` (adds the `Sitemap:` line for `sitemap-ideas.xml`);
  - `apps/site/scripts/check-site.mjs` (`RENDERED` adds `/ideas`);
  - `apps/site/src/styles/global.css` (article styles).
- Test: `apps/site/src/lib/blog.test.ts`

**Interfaces:**
- Consumes: Task 1 `articleHtml`, `TOPIC_NAMES`, `PublishedArticle`, `ArticleCard`; Task 3's KV keys; `siteMediaUrl`.
- Produces:
  - `loadArticles(kv: SiteKv | undefined): Promise<ArticleCard[]>` gives `[]` when KV is missing, broken or malformed. Reads use a 60 s cache.
  - `loadArticle(kv, slug): Promise<PublishedArticle | null>`.

- [ ] **Step 1: Write failing tests:**
  - no KV → `[]`;
  - a KV that throws → `[]`;
  - malformed cards are dropped;
  - `loadArticle` with an unsafe slug (`../x`) → null, without reading KV.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/site test -- blog`. Expected: FAIL.
- [ ] **Step 3: Implement the pages.**
  - **`/ideas`** (board WebBlog):
    - Title "Ideas for your celebration", line "Short, practical guides for invitations, functions and guests, from the team behind Linksmyevent."
    - Topic chips filter with `?topic=`, as links. Cards show topic · "N min read" and the title.
    - With no articles: "New ideas are on their way." and `noindex`.
  - **`/ideas/<slug>`** (board WebArticle):
    - Breadcrumb "Ideas / {Topic}", the h1, the date · "N min read", the cover (eager, with fetchpriority high), then the body.
    - "More ideas" shows two other articles.
    - `Article` and `BreadcrumbList` JSON-LD.
    - An unknown slug gives a 404 status with the 404 page.
  - **`sitemap-ideas.xml`** lists published articles with `lastmod`.
- [ ] **Step 4:** Run the same test, then `pnpm --filter @linksmyevent/site typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(site): ideas`.

### Task 6: Occasion, city and comparison pages

**Files:**
- Create:
  - `apps/site/src/content/landing.ts`: `OCCASION_PAGES`, `CITY_PAGES`, `COMPARE`.
  - `apps/site/src/components/Landing.astro`: the shared hero, features, designs, steps, FAQ and CTA.
  - `apps/site/src/pages/wedding-website.astro`, `engagement-invitation.astro`, `birthday-invitation-link.astro`, `baby-shower-invitation.astro`, `anniversary-invitation.astro`. Each is about 10 lines on top of `Landing`. Alternatively one `[occasion].astro` with `getStaticPaths`, if Astro's static paths work at the root next to `[slug]` pages; pick the one that builds cleanly and ledger it.
  - `apps/site/src/pages/wedding-website/[city].astro` (`getStaticPaths` from `CITY_PAGES`).
  - `apps/site/src/pages/vs/printed-cards.astro`.
- Modify:
  - `apps/site/astro.config.mjs`: the sitemap already finds static pages, so check it.
  - `apps/site/src/components/Footer.astro`: occasion links, "Wedding website or printed cards?", Ideas, Reviews, Our story, Invitation guide.
  - `apps/site/src/components/Header.astro`: "By occasion" links go to the occasion pages where one exists.
- Test: `apps/site/src/content/landing.test.ts`

**Interfaces:**
- Produces:
  - `OccasionPage = { path; occasion: Occasion; name; title (seo, 30–60); description (70–160); h1; sub; features: {title,text}[6]; faq: {q,a}[4] }`.
  - `CityPage = { slug; city; title; description; h1; sub; timeline: {when,what,note}[4]; tips: {title,text}[4]; faq: {q,a}[3] }`.
  - `COMPARE = { rows: [label, printed, page][7]; advice }`. Its words are the board's.

- [ ] **Step 1: Write failing tests.**
  - Five occasion pages: each has 6 features and 4 questions, and each lists at least one real design (`templates.ts`, filtered by `occasions`).
  - Ten cities with the slugs from Decisions.
  - "No thin pages": across all cities, no tip title or text, timeline note or question appears twice, and every city's words mention the city at least twice.
  - Every title is 30–60 characters and every description 70–160.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/site test -- landing`. Expected: FAIL.
- [ ] **Step 3: Write the content and pages.** The copy is plain, specific and hedged ("often", "many"), with no invented facts.
  - **Kochi:** rain June–September; Malayalam and English; Fort Kochi, Kakkanad, Edappally; relatives in the Gulf.
  - **Thiruvananthapuram:** two monsoons (June–September and October–November); early-morning muhurtham at temples; Kovalam and Technopark guests.
  - **Kozhikode:** Nikah and reception on different days; many relatives in the Gulf; Malabar food choices.
  - **Thrissur:** short Guruvayur temple slots with the reception elsewhere; Pooram season crowds in April–May.
  - **Chennai:** rain mostly October–December; the reception the evening before the muhurtham; Mylapore, T. Nagar, OMR.
  - **Bangalore:** traffic, so add travel time (Outer Ring Road, Silk Board); guests from many states, so use English; rain May–October.
  - **Hyderabad:** muhurtham times that can be very early or late; summers that are very hot April–June; Telugu, Urdu and English.
  - **Mumbai:** heavy rain June–September; local trains and parking; banquet halls with fixed slots.
  - **Delhi:** the November–February season; winter fog that delays trains and flights; farmhouse venues; the baraat time.
  - **Pune:** lawns and mangal karyalays; Marathi wording; rain June–September.
  - Breadcrumbs: "Celebrations / Weddings / {City}". JSON-LD as in Global Constraints.
- [ ] **Step 4:** Run the same test, then `pnpm --filter @linksmyevent/site build && node apps/site/scripts/check-site.mjs`. Expected: PASS, with no SEO errors.
- [ ] **Step 5:** Commit `feat(site): occasion, city and comparison pages`.

### Task 7: Reviews, Our story and the Invitation guide

**Files:**
- Create:
  - `apps/site/src/pages/reviews.astro` and `apps/site/src/pages/our-story.astro` (`prerender = false`, `loadSettings`);
  - `apps/site/src/pages/invitation-guide.astro` (static) and `apps/site/src/content/guide.ts`.
- Modify:
  - `apps/site/scripts/check-site.mjs` (`RENDERED` adds `/reviews` and `/our-story`);
  - `apps/site/astro.config.mjs` (sitemap `customPages` adds `/reviews`, `/our-story`, `/ideas`);
  - `apps/site/lighthouserc.cjs` (URLs: `/wedding-website`, `/wedding-website/kochi`, `/ideas`, `/reviews`, `/our-story`, `/invitation-guide`);
  - styles.
- Test: `apps/site/src/lib/story.test.ts` (`storyNumbers`), `apps/site/scripts/check-ui.mjs` (new checks)

**Interfaces:**
- Consumes: Task 1 `Review` details, `storyParts`, `ratingLine`; `loadSettings`; `templates`.
- Produces: `storyNumbers(settings, designCount) → { label, value }[]`. Each number is shown only when real: designs > 0, `stats.couples` not null, and `ratingLine` not null.

- [ ] **Step 1: Write failing tests** for `storyNumbers`:
  - defaults give only the designs count;
  - with couples set and one verified review, all three show;
  - unverified reviews don't make a rating.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/site test -- story`. Expected: FAIL.
- [ ] **Step 3: Build the pages.**
  - **Reviews** (board WebReviews):
    - "What couples and families say", with the line "Only couples who made a page can write one".
    - The rating line and the star counts as bars, with "See these numbers as a table" (a `<details>` with a table).
    - Occasion chips filter on the client, about 0.5 KB of script, and work without it by showing everyone.
    - Each card shows the quote, the names, "Occasion · City · Mon YYYY" from the parts present, and "Verified couple" when verified.
    - With no reviews: "Reviews from couples will appear here." and `noindex`.
  - **Our story** (board WebStory): the line, the visible parts on a line that draws itself, the real numbers, "The rest is your celebration." and "Make your page, free".
  - **Invitation guide** (board WebGuide):
    - "On this page" links; Details checklist (a real `<ul>`); When to send what (an ordered list with times); Wording examples (Formal, Warm, WhatsApp message), each with a Copy button.
    - Choose a style lists the real designs from `templates.ts` with "Open the demo".
    - Common mistakes; "Save as PDF" (print); a print stylesheet that hides the header, footer and buttons.
- [ ] **Step 4:** Run `pnpm --filter @linksmyevent/site test`, `typecheck`, `build`, then `check-site.mjs`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(site): reviews, our story and the invitation guide`.

### Task 8: Checks, docs and the final review

**Files:**
- Modify: `apps/site/scripts/check-ui.mjs` (390 px: no sideways scroll on every new page; the guide's print button exists; the ideas empty state)
- Modify: `docs/status.md`, `docs/06-seo-performance.md` (which pages exist), `docs/04-design-system.md` (the new website pages), `docs/07-launch.md` (owner: write the first articles; add review details and Our story words in admin)

- [ ] **Step 1:** Run `pnpm --filter @linksmyevent/site check:ui` (preview running). Expected: all checks pass.
- [ ] **Step 2:** Run `astro preview stop`, then `pnpm exec lhci collect` and `lhci assert` with `lighthouserc.cjs`, then `astro preview stop`. Expected: every URL meets the budgets. If one run on a cold start is an outlier, run it again and ledger the rerun.
- [ ] **Step 3:** Run `pnpm test && pnpm typecheck && pnpm lint`. Expected: green.
- [ ] **Step 4:** Update the docs and commit `docs: website pages and ideas are done; Part 7b next`.
