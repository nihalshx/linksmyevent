# Part 2 · Admin controls the website: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Staff change the home page from admin (words, section order, show or hide, photos, a video, stickers,
reviews, real couples, questions, search titles) and the offer, preview it, publish it, and undo it. The
website shows the change within a minute.

**Architecture:** Settings are one JSON shape in `packages/content` (the contract). The API keeps numbered
versions in D1 and writes the published one to KV `site:published`, and live offers to KV `site:offers`. The
site's Worker gets the Astro Cloudflare adapter: the home and pricing pages render on request from KV (KV
`cacheTtl` 60 s). Every other page stays prebuilt. Website photos, stickers and videos live in R2 under
`site/`, served by the API.

**Tech Stack:** Zod, Drizzle + D1 migrations, Hono, Cloudflare KV and R2, Astro 7 + `@astrojs/cloudflare` 14,
React admin (TanStack Query, dnd-kit), Vitest, Playwright e2e scripts.

**Spec:** `docs/superpowers/plans/2026-11-30-build-roadmap.md` (Part 2 and "What the owner decided"); canvas
boards AdminWebsite, AdminMedia and AdminOffer (https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP).
Spike (30 Nov 2026): the adapter's `handle()` from `@astrojs/cloudflare/handler`, called from our own
`worker/index.ts`, renders an on-request page at a reserved path, while static pages, the 404 and our redirects
keep working. `session: false` keeps the adapter from adding a `SESSION` KV store. The build environment is
picked with `CLOUDFLARE_ENV`.

## Global Constraints

- Golden rule 10: words, section order, logo and brand colour come from settings; layout, CSS and animation stay
  in code. Admin can never add HTML: every word is plain text, escaped when shown.
- Home sections, in this default order and with these ids: `hero, strip, designs, how, includes, numbers,
  quote, photos, demo, team, reviews, couples, celebrations, promise, pricing, faq, seo`. Part 3 builds the
  ones the site does not draw yet (`how, team, couples, promise, seo`); until then the site skips them.
- Stickers only in `hero`, `promise` and `celebrations` (owner). A sticker named for Eid/Nikah (the Quran
  sticker) is never offered for the home page.
- Real numbers only: the rating line is worked out from verified reviews and hidden when there are none; real
  couples show only with written permission, and the section stays hidden until at least three can show.
- One offer drives the top bar, the pop-up and the plans; it shows only between its start and end (India time,
  stored in UTC) and stops by itself. No offer means nothing shows.
- Website media is staff-only (couples still cannot upload video; `CLAUDE.md`). Photos: WebP 400/800/1600 made in
  the browser. Stickers: one WebP up to 300 KB. Videos: MP4 up to 20 MB and 60 s (board AdminMedia); played
  muted, only when on screen (Part 3). No paid video service.
- Only `super_admin` can change the website, media and offers (`site.edit`). Every save that changes what
  visitors see, every upload and delete is in the audit log.
- Speed budgets hold: Lighthouse mobile 95+ performance and 100 SEO on `/`, `/pricing`, `/templates`,
  `/templates/celeste`.
- KV keys: `site:published` (`{ version, settings, publishedAt }`), `site:offers` (live and scheduled offers),
  `site:preview:<token>` (a draft, 24 h).

## Review Focus

1. **A broken or old saved version**: the site must render even when KV holds settings from an older shape
   (a section missing, an unknown id, a word too long). It fills gaps from the defaults and never shows a blank
   page (Task 1 `resolveSiteSettings` tests; Task 6 test with bad KV JSON).
2. **Two staff editing at once**: publishing must not lose the other person's edits silently. Saving a draft
   sends the draft's `version`; a stale save gets 409 and a plain message (Task 3 test).
3. **Undo**: "Go back" to version N must make the site exactly version N again, and add a new version on top
   rather than rewrite history (Task 3 test).
4. **A sticker or photo still in use**: deleting it must be refused with the sections that use it named
   (Task 4 test).
5. **An offer at its edges**: one second before the start and at the end time it must not show; "End now"
   stops it at once (Task 1 and Task 5 tests).

---

### Task 1: The settings and offer contract

**Files:**
- Create: `packages/content/src/site-settings.ts`, `packages/content/src/site-defaults.ts`,
  `packages/content/test/site-settings.test.ts`
- Modify: `packages/content/src/index.ts` (export both)

**Interfaces:**
- Produces in `site-settings.ts`:
  - `SECTION_IDS` (the 17 ids above, in order), `type SectionId`, `STICKER_SECTIONS = ['hero','promise','celebrations']`.
  - `SECTION_WORDS: Record<SectionId, readonly string[]>`: the word keys each section has. `hero`: `label,
    headline, sub, button, line`. `quote`: `line1, line2, line3`. Every other section: `title, sub`.
  - `SiteSettingsSchema` (Zod) and `type SiteSettings = { brand: { colour: BrandColour }, home: { sections:
    Section[] }, reviews: Review[], couples: Couple[], faq: { q: string; a: string }[], seo: Record<'home' |
    'pricing' | 'templates', { title: string; description: string }> }`.
    - `Section = { id: SectionId; shown: boolean; words: Record<string, string>; photos: string[]; video:
      string | null; stickers: string[] }`.
    - `Review = { id: string; names: string; stars: 1..5; quote: string; pageUrl: string | null; verified:
      boolean }`.
    - `Couple = { id: string; names: string; city: string; kind: 'video' | 'page'; mediaId: string | null;
      pageUrl: string | null; permission: boolean }`.
    - `BRAND_COLOURS = ['#C2410C', '#B4235A', '#1F6F5C', '#3B4FB8', '#6B3FA0'] as const` (all pass 4.5:1 with
      white text).
    - Limits: words up to 300 characters, a quote up to 400, a title up to 70, a description up to 160, up to
      12 reviews, 12 couples and 12 questions.
  - `resolveSiteSettings(stored: unknown): SiteSettings`: never throws. It parses what it can, drops unknown
    section ids, appends missing sections in default order, fills missing words from the defaults, drops
    stickers outside `STICKER_SECTIONS`, and falls back to the defaults for anything invalid.
  - `ratingLine(reviews: Review[]): { average: number; count: number } | null` (verified reviews only, average
    to one decimal).
  - `shownCouples(couples: Couple[]): Couple[]`: those with permission, or `[]` when fewer than three.
  - `OfferSchema` and `type Offer = { id: string; name: string; barLine: string; popupTitle: string;
    popupWords: string; popupMediaId: string | null; plusPct: number; proPct: number; startsAt: string;
    endsAt: string; endedAt: string | null; show: { bar: boolean; popup: boolean; plans: boolean } }`
    (percent: whole number from 1 to 90; `endsAt` after `startsAt`).
  - `liveOffer(offers: Offer[], now: Date): Offer | null`: started, not ended (`endedAt ?? endsAt` is in the
    future); if several, the latest start.
  - `offerPricePaise(paise: number, pct: number): number`: rounded to whole rupees (`299000`, 30 → `209300`).
- Produces in `site-defaults.ts`: `defaultSiteSettings(): SiteSettings`. Words come from today's
  `apps/site/src/content/site.ts` for the sections the site draws now. The new sections take the boards' words
  (hero headline "One beautiful link for your wedding and all its functions"; promise "Free to start. Cancel
  any time. Your page stays as a memory."). It starts with no reviews or couples, today's FAQ, and today's SEO
  titles.

- [ ] **Step 1: Write the failing tests** in `site-settings.test.ts`:
  - `defaultSiteSettings()` passes `SiteSettingsSchema`, and has every id once in `SECTION_IDS` order.
  - `resolveSiteSettings(null)` equals the defaults. Given `{ home: { sections: [{ id: 'faq', shown: false },
    { id: 'nope' }] } }`, the result starts with `faq` hidden, has no `nope`, and then the other 16 sections in
    default order with default words. A hero headline of 400 characters falls back to the default. A sticker on
    `faq` is dropped.
  - `ratingLine([])` is `null`. Five-star and four-star verified reviews plus one unverified one-star give
    `{ average: 4.5, count: 2 }`.
  - `shownCouples` with two permitted couples is `[]`; with three permitted and one without, it returns the
    three.
  - `liveOffer` with an offer from 10:00 to 12:00 UTC: at 09:59:59 → `null`, at 10:00 → the offer, at 12:00 →
    `null`. With `endedAt` at 11:00, at 11:00 → `null`. Of two live offers, the later start wins.
  - `offerPricePaise(299000, 30)` is `209300`, and `offerPricePaise(699000, 30)` is `489300`.
  - `OfferSchema` refuses `plusPct: 0`, `plusPct: 95`, and `endsAt` before `startsAt`.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/content test -- site-settings`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** both files and the exports.
- [ ] **Step 4: Run** the same command and `pnpm --filter @linksmyevent/content typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content): website settings and offers contract`.

### Task 2: Tables for versions, media and offers

**Files:**
- Modify: `packages/db/src/schema.ts`, `packages/db/src/index.ts` (helpers)
- Create: `packages/db/migrations/0004_site_settings.sql` (with `pnpm --filter @linksmyevent/db generate`),
  `packages/db/src/site.ts`, `packages/db/test/site.test.ts`

**Interfaces:**
- Tables:
  - `site_versions`: `id` (`ssv_`), `number` (int, unique), `status` (`draft` | `published` | `old`), `data`
    (json), `created_by` (staff id), `created_at`, `published_at`.
  - `site_media`: `id` (`med_`), `kind` (`photo` | `video` | `sticker`), `name`, `r2_key`, `bytes`, `width`,
    `height`, `seconds` (null for photos and stickers), `created_by`, `created_at`.
  - `offers`: `id` (`ofr_`), `data` (json, an `Offer`), `created_by`, `updated_at`.
- Produces in `packages/db/src/site.ts`:
  - `getSiteDraft(db): Promise<{ number: number; data: unknown } | null>`
  - `saveSiteDraft(db, data: unknown, staffId: string, baseNumber: number | null): Promise<{ number: number } | 'stale'>`:
    one draft row. It is `'stale'` when `baseNumber` isn't the current draft's or published number.
  - `publishSiteDraft(db, staffId): Promise<{ number: number; data: unknown }>`: the draft becomes published, and the
    previous published version becomes `old`.
  - `listSiteVersions(db, limit = 20)`
  - `republishSite(db, number, staffId): Promise<{ number: number; data: unknown }>`: copies version `number` to a
    new published version.
  - `addSiteMedia(db, row)`, `listSiteMedia(db)`, `getSiteMedia(db, id)`, `deleteSiteMedia(db, id)`
  - `listOffers(db)`, `getOffer(db, id)`, `saveOffer(db, offer: Offer, staffId)`
  - `deleteOffer(db, id)` (only an offer that never started).

- [ ] **Step 1: Write the failing tests** in `site.test.ts`, in the style of the existing db tests:
  - Save a draft, then publish: the result is version 1 published, and `getDraft` is null.
  - Save and publish again: version 2 is published and version 1 is `old`.
  - `saveDraft` with a base number of 1 while version 2 exists returns `'stale'`.
  - `republishSite(db, 1)` creates version 3 with version 1's data.
  - Media and offers round-trip.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/db test -- site`. Expected: FAIL.
- [ ] **Step 3: Implement** the schema, generate the migration, and write the helpers. Apply it locally with
  `pnpm --filter @linksmyevent/db migrate:local`.
- [ ] **Step 4: Run** the same tests and `pnpm --filter @linksmyevent/db typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): website versions, media and offers`.

### Task 3: API: website settings, versions, preview

**Files:**
- Create: `workers/api/src/admin/website.ts`, `workers/api/test/website.test.ts`
- Modify: `workers/api/src/admin/routes.ts` (`'site.edit': ['super_admin']`; call `registerWebsiteRoutes`
  after the guard), `workers/api/src/app.ts` (public read routes), `apps/admin/src/lib/types.ts`
  (`Permission` gains `site.edit`)

**Interfaces:**
- Consumes: Task 1 (`SiteSettingsSchema`, `resolveSiteSettings`, `defaultSiteSettings`) and Task 2 helpers.
- Produces routes (admin ones need `site.edit`):
  - `GET /v1/admin/site`: `{ draft: { number, settings } | null, published: { number, settings } | null,
    defaults }`. Settings are resolved.
  - `PUT /v1/admin/site/draft` body `{ settings, base: number | null }`: 200 `{ number }`, 400 for an invalid
    shape (`{ error: { code: 'invalid', message } }`), or 409 `stale` ("Someone else changed the website. Reload
    to see their changes.").
  - `POST /v1/admin/site/publish`: writes KV `site:published` = `{ version, settings, publishedAt }`; audit
    `site.publish`.
  - `GET /v1/admin/site/versions`, and `POST /v1/admin/site/versions/:number/republish` (audit
    `site.go_back`).
  - `POST /v1/admin/site/preview`: puts the draft in `site:preview:<24-char token>` for 24 h and returns
    `{ url: SITE_ORIGIN + '/?preview=' + token }` (new env var `SITE_ORIGIN`: dev `http://localhost:4321`,
    staging and production the website).
  - Public `GET /v1/public/site`: the published settings, resolved (the defaults when nothing is published).

- [ ] **Step 1: Write the failing tests** in `website.test.ts`, using the existing `testApi` helpers (seeded
  super admin, 2-step passed):
  - A support staff member gets 403 `not_allowed` on `PUT /draft`.
  - Super admin: save a draft with a new hero headline, then publish. KV `site:published` holds it, `GET
    /v1/public/site` returns it, and the audit log has `site.publish`.
  - A save with `base` 0 after version 1 exists gets 409 `stale`.
  - Publish version 2 with another headline, then republish 1: the public headline is version 1's again, and
    `versions` lists 3, 2, 1.
  - Preview returns a URL with a token, and KV holds the draft under that token with a TTL.
  - A save with a sticker on `faq` gets 400.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/api test -- website`. Expected: FAIL.
- [ ] **Step 3: Implement.** Validate with `SiteSettingsSchema` (it rejects; `resolveSiteSettings` is only for
  reading).
- [ ] **Step 4: Run** `pnpm --filter @linksmyevent/api test` and `typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): website settings with versions, preview and undo`.

### Task 4: API: photos, videos and stickers

**Files:**
- Create: `workers/api/src/admin/site-media.ts`, `workers/api/test/site-media.test.ts`
- Modify: `workers/api/src/admin/routes.ts` (register), `workers/api/src/app.ts` (public file route)

**Interfaces:**
- `POST /v1/admin/site-media` (multipart):
  - `kind=photo`: files `w400`, `w800`, `w1600` (WebP or JPEG by magic bytes, like couple photos), plus `name`,
    `width`, `height`.
  - `kind=sticker`: one `file` (WebP, up to 300 KB), plus `name`, `width`, `height`.
  - `kind=video`: one `file` (MP4: bytes 4–7 are `ftyp`; up to 20 MB), plus `name`, `seconds` (≤ 60), `width`,
    `height`.
  - Stored at `site/<id>/<400|800|1600>.webp`, `site/<id>/sticker.webp` or `site/<id>/video.mp4`. Audit
    `site_media.add`.
- `GET /v1/admin/site-media`: the rows plus `usedIn: string[]` (section ids and "Offer: <name>"), worked out from
  the draft, the published settings and the offers.
- `DELETE /v1/admin/site-media/:id`: 409 `in_use` with the places named when used; otherwise it deletes the R2
  objects and the row. Audit `site_media.delete`.
- Public `GET /v1/public/site-media/:id/:file`: the R2 object, `Cache-Control: public, max-age=31536000,
  immutable`, and the right content type; 404 otherwise.

- [ ] **Step 1: Write the failing tests**:
  - A PNG sent as a sticker gets 400 ("Use a WebP picture…"). A 301 KB sticker gets 400. An MP4 of 21 MB gets
    400. `seconds: 61` gets 400. A file without `ftyp` gets 400.
  - A valid sticker is stored and served publicly with the immutable cache header.
  - Deleting a sticker used in the published hero gets 409 with `usedIn: ['hero']`. Once the sticker is removed
    from the hero and published, the delete succeeds and the R2 object is gone.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/api test -- site-media`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the API tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): website photos, videos and stickers`.

### Task 5: API: offers

**Files:**
- Create: `workers/api/src/admin/offers.ts`, `workers/api/test/offers.test.ts`
- Modify: `workers/api/src/admin/routes.ts`, `workers/api/src/app.ts`

**Interfaces:**
- `GET /v1/admin/offers`; `POST /v1/admin/offers` (new); `PUT /v1/admin/offers/:id`.
- `POST /v1/admin/offers/:id/end` sets `endedAt = now`.
- `DELETE /v1/admin/offers/:id` (only an offer that has not started).
- Every change rewrites KV `site:offers`: the offers whose `endedAt ?? endsAt` is in the future, without staff
  fields. It is audited as `offer.save`, `offer.end` or `offer.delete`.
- Public `GET /v1/public/offers` returns `{ live: Offer | null, next: Offer | null }` via `liveOffer`.

- [ ] **Step 1: Write the failing tests**:
  - An offer from 1 hour ago to 2 days ahead is live publicly.
  - After `end` it is not live, and KV no longer lists it.
  - An offer with `plusPct: 95` gets 400.
  - A scheduled offer (starting tomorrow) shows as `next`, not `live`.
  - Deleting a started offer gets 409.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/api test -- offers`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the API tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): offers for the top bar, the pop-up and the plans`.

### Task 6: The site renders home and pricing from settings

**Files:**
- Modify: `apps/site/astro.config.mjs` (adapter `cloudflare({ prerenderEnvironment: 'node' })`, `session:
  false`, sitemap `customPages` for `/` and `/pricing`), `apps/site/worker/index.ts` (`notFound` → `handle()`),
  `apps/site/wrangler.toml` (`SITE_KV`: the API's KV namespace in each environment), `apps/site/package.json`
  (`@astrojs/cloudflare@14.4.9`; the deploy scripts build with `CLOUDFLARE_ENV=<env>` then `wrangler deploy`),
  `apps/site/src/pages/index.astro` and `apps/site/src/pages/pricing.astro` (`export const prerender = false`;
  read settings), `apps/site/src/components/home/Hero.astro` (words from settings), `apps/site/src/components/
  Header.astro` (the offer's bar line in the existing announcement bar while an offer is live),
  `apps/site/src/layouts/*` (title and description from `seo`)
- Create: `apps/site/src/lib/settings.ts`, `apps/site/src/lib/settings.test.ts`,
  `apps/site/src/components/home/HomeSections.astro`

**Interfaces:**
- Produces: `loadSettings(kv: KVNamespace | undefined, url: URL): Promise<{ settings: SiteSettings; offers:
  Offer[]; preview: boolean }>`.
  - With `?preview=<token>` it reads `site:preview:<token>` (no `cacheTtl`).
  - Otherwise it reads `site:published` and `site:offers` with `cacheTtl: 60`.
  - It always passes through `resolveSiteSettings`. A missing binding, a KV error or bad JSON give the defaults.
- `HomeSections.astro` takes `settings` and draws the shown sections in order. It maps `hero→Hero`,
  `strip→Ticker`, `designs→Showcase`, `includes→Functions`, `numbers→Numbers`, `quote→Statement`,
  `photos→PhotoScenes`, `demo→Demo`, `reviews→Reviews`, `celebrations→Celebrations`, `pricing→Plans`,
  `faq→Faq`, and skips the ids Part 3 builds. FAQ items come from `settings.faq`. Reviews show only from
  `settings.reviews` (verified), so the samples are gone.
- Preview responses carry `X-Robots-Tag: noindex` and `Cache-Control: no-store`.

- [ ] **Step 1: Write the failing tests** in `settings.test.ts` with a fake KV:
  - No binding gives the defaults.
  - Bad JSON in `site:published` gives the defaults.
  - A stored hidden `numbers` and a new headline come through.
  - `?preview=abc` reads `site:preview:abc` and sets `preview: true`.
  - KV `get` is called with `cacheTtl: 60` for the published key.
  - `HomeSections` rendered with Astro's container API (`experimental_AstroContainer`) shows the stored
    headline, omits a hidden section's heading, and puts `faq` before `numbers` when the order says so.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/site test`. Expected: FAIL.
- [ ] **Step 3: Implement**, following the spike's findings (Spec line).
- [ ] **Step 4: Run** the site tests, `pnpm --filter @linksmyevent/site typecheck`, the build, `check-ui`, and
  `CHROME_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome pnpm --filter @linksmyevent/site
  check:lighthouse`. Expected: all PASS. A local `wrangler dev -c dist/server/wrangler.json` answers `/` with the
  default headline, `/pricing` with 200, `/nope.php` with the 404 page, and `/signin` with 302.
- [ ] **Step 5: Commit** `feat(site): home and pricing read the website settings at the edge`.

### Task 7: Admin: Website

**Files:**
- Create: `apps/admin/src/routes/Website.tsx`, `apps/admin/src/components/website/*` (SectionList,
  SectionEditor, StickerPicker, MediaPicker, ReviewsEditor, CouplesEditor, FaqEditor, SeoEditor, Versions)
- Modify: `apps/admin/src/main.tsx` (`/website`), `apps/admin/src/components/Shell.tsx` (NAV "Website",
  `site.edit`), `apps/admin/package.json` (`@dnd-kit/core`, `@dnd-kit/sortable`, the versions the app uses)

**Interfaces:**
- Consumes the Task 3 routes, and `SECTION_WORDS` and `STICKER_SECTIONS` from `@linksmyevent/content`.

Behaviour (board AdminWebsite):
- Tabs: Home page, Logo and colour, Other pages (SEO), Google (SEO for the home page).
- "Sections, in order": rows that can be dragged (and moved with up/down buttons for keyboards), each with a
  shown/hidden switch.
- Picking a row opens its editor. It has a field for each key in `SECTION_WORDS`; the photo and video pickers
  (from Media); the sticker picker only for the three sticker sections; and for the hero, the rating line
  worked out by `ratingLine`.
- Reviews and Real couples have their own editors. Couples carry the permission tick and the note "The section
  stays hidden until at least three are shown".
- Changes autosave to the draft (a debounce of 800 ms, sending `base`). A 409 shows "Someone else changed the
  website. Reload to see their changes."
- Buttons: "Open a preview link" (opens the URL in a new tab) and "Publish" (confirm, then a toast "Published.
  The website shows it within a minute.").
- Versions list: Draft, Live, and older versions, each with "Go back" (confirm).

- [ ] **Step 1: Write the failing e2e** `e2e/admin-website.mjs`. Move the staff sign-in and 2-step steps out of
  `admin-flow.mjs` into `e2e/lib/staff.mjs` (`signInStaff(page, log)`) and use them in both. At 1366×900:
  - Open Website, change the hero headline to "Our test headline", hide Numbers, and move Questions above
    Numbers.
  - Publish. `GET /v1/public/site` shows the three changes.
  - Open the preview link: the API's preview key exists (the site isn't part of the e2e stack).
  - Go back to the version before. The public headline is the old one again.
  - A support account (seeded) doesn't see Website in the navigation.
- [ ] **Step 2: Run** `pnpm e2e:stack node e2e/admin-website.mjs`. Expected: FAIL (no Website screen).
- [ ] **Step 3: Implement** the screen.
- [ ] **Step 4: Run** the e2e, `pnpm e2e:stack node e2e/admin-flow.mjs`, and `pnpm --filter @linksmyevent/admin
  typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(admin): Website: the home page's words, order, pictures and reviews`.

### Task 8: Admin: Photos and videos, and Offers

**Files:**
- Create: `apps/admin/src/routes/Media.tsx`, `apps/admin/src/routes/Offers.tsx`, `packages/ui/src/photos.ts` (the
  browser resize to WebP, moved from `apps/app/src/lib/photos.ts`; the app imports it from there)
- Modify: `apps/admin/src/main.tsx` (`/media`, `/offers`), `Shell.tsx` (NAV "Offers", "Photos and videos"),
  `e2e/admin-website.mjs`

Behaviour (boards AdminMedia, AdminOffer):
- **Media** has tabs for Stickers, Photos and Videos with counts.
  - Upload: a photo is resized in the browser to 400/800/1600 WebP. A PNG sticker becomes WebP, at most 600 px,
    and is refused over 300 KB with a plain message. A video is checked for length and size before it is sent.
  - Each item shows its size and where it is used. Delete is refused with those places named.
- **Offers** lists offers with Live, Scheduled or Ended.
  - The editor has: name; line in the top bar; pop-up title and words; pop-up picture (from Media); % off for
    Plus and Pro, with the normal and offer prices from the site's sample prices (`offerPricePaise`); start and
    end in India time; and switches for Top bar, Pop-up and Plans.
  - Preview tabs show the top bar, the pop-up and the plans as visitors will see them. "Publish changes" saves.
    "End now" (with a confirm) ends it.
- [ ] **Step 1: Extend the failing e2e.**
  - Upload `e2e/fixtures/sticker.png` (create it: 200×200), add it to the hero and publish. Then deleting it is
    refused, naming "hero".
  - Create an offer from now to tomorrow, 30% off Plus. `GET /v1/public/offers` shows it live, and the editor
    shows ₹2,093 for Plus. After "End now", `live` is null.
- [ ] **Step 2: Run** the e2e. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the e2e, `pnpm e2e:stack node e2e/couple-flow.mjs` (the photo helper moved), and the
  typechecks. Expected: PASS.
- [ ] **Step 5: Commit** `feat(admin): photos, videos and stickers library; offers`.

### Task 9: Docs and the full check

**Files:**
- Modify: `docs/01-architecture.md` (the site renders `/` and `/pricing` on request from KV; storage keys;
  `site/` in R2), `docs/02-data-model.md` (the three tables), `docs/phase-2-launch.md` (2.16 done), `docs/07-launch.md`
  (deploy: `SITE_ORIGIN` on the API; the site's KV binding; the first publish), `docs/status.md` (Part 2 done;
  Part 3 next), root `package.json` (`"e2e:website": "node e2e/with-stack.mjs node e2e/admin-website.mjs"`)
- [ ] **Step 1: Run the full check**: `pnpm lint`, `pnpm format:check`, `pnpm -r typecheck`, `pnpm test`, the
  couple, pages, import, account and website e2e, the site build with `check-ui`, and Lighthouse. Expected: all
  PASS.
- [ ] **Step 2: Compare** the admin screens at 1366 px with AdminWebsite, AdminMedia and AdminOffer.
- [ ] **Step 3: Commit** `docs: admin controls the website` and push.
