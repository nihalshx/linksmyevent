# Part 3 · The new website: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The website matches the approved round 3 boards: header with menus, offer bar and pop-up, the new home
page (every section fed by admin's website settings), pricing with the offer, the designs gallery, the design page
and the 404. It stays fast (Lighthouse mobile 95+ / SEO 100) and calm for visitors who ask for less motion.

**Architecture:** Astro components in `apps/site`, one per board section, drawn by `HomeSections.astro` in the
order and with the words admin publishes (Part 2). The sales pages (`/`, `/pricing`, `/templates`,
`/templates/<slug>`) render on request so the offer bar, pop-up and prices follow admin's offer. Everything else
stays prebuilt. Motion is CSS first (IntersectionObserver for the pinned parts); GSAP only where the site already
uses it. All motion is off with `prefers-reduced-motion`.

**Tech Stack:** Astro 7 + `@astrojs/cloudflare`, TypeScript, vanilla JS islands, Vitest + Astro container API,
Playwright (`apps/site/scripts/check-ui.mjs`), Lighthouse CI.

**Spec:** `docs/superpowers/plans/2026-11-30-build-roadmap.md` (Part 3 and "What the owner decided"); canvas
boards SaasHome2, SaasHome2Mobile, HeaderStates, OfferPopup, OfferPopupPhone, PricingPage, WebPricingPhone,
DesignsGallery, DesignsGalleryMobile, WebDesignPage, WebDesignPagePhone, NotFound
(https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP). Each task opens its boards' HTML from the canvas files and
matches spacing, sizes and words at 390 px and 1280 px.

## Global Constraints

- Words come from the website settings (golden rule 10). A word admin can't edit yet stays in `site.ts` only
  if no settings field exists for it; every section's `title` and `sub` come from settings from this part on
  (`SECTIONS_WITH_LIVE_WORDS` becomes every section).
- Real numbers only: the rating line and review counts come from verified reviews (`ratingLine`); the couples
  number comes from a new settings field and hides when empty; the designs number is the count of designs
  listed. Real couples show only with `shownCouples`.
- Stickers only in the hero (around the phone, never over the words), the promise and celebrations; positions are
  fixed slots in code (admin picks which stickers, not where). The Quran sticker never on the home page.
- The offer: bar, pop-up and plan prices show only while `liveOffer` returns it, and each only if its `show`
  switch is on. The countdown ends at the offer's end time. The pop-up shows once per visitor (remembered in the
  browser) and never on couples' pages. Prices are `offerPricePaise` of the plan price; sample prices stay
  guarded from production (`check:prices`).
- Plans are Free, Plus and Pro. Plus designs carry a small, quiet "Plus" tag.
- Phone first (375–390 px), touch targets 44 px, real buttons and links, contrast 4.5:1, all motion off with
  reduced motion; no layout shift from the offer bar (its space is part of the first render).
- Budgets: Lighthouse mobile 95+ performance and 100 SEO on `/`, `/pricing`, `/templates`,
  `/templates/celeste`; first load under the existing `check-site` budgets; stickers under 60 KB each; videos
  load only when near the screen and play muted.

## Review Focus

1. **No offer, or an offer that just ended**: no bar, no pop-up, no struck prices, and no empty strip where the
   bar was (Task 2 tests with an ended offer).
2. **A visitor who already closed the pop-up**: it never comes back on its own; it opens again only from the bar
   (Task 2 check).
3. **Empty admin data**: no reviews, no couples, no photos, no video, no stickers. Each section hides or falls
   back cleanly; nothing shows "0 reviews" or an empty frame (Task 1 and Task 5–8 tests with default settings).
4. **Reduced motion**: the autoscrolling phone, the marquee, count-ups, sticker floats and pinned scenes all stand
   still, and the content is still all reachable (Task 9 check).
5. **Narrow phones (375 px) and long words**: a 60-character headline, a long offer line and long design names
   never make the page scroll sideways (Task 9 check).

---

### Task 1: Settings for numbers and section words everywhere

**Files:** Modify `packages/content/src/site-settings.ts`, `packages/content/src/site-defaults.ts`,
`packages/content/test/site-settings.test.ts`; `apps/admin/src/components/website/SectionEditor.tsx` (a
"Couples who made a page" number on the Numbers section).

**Interfaces:**
- `SiteSettings.stats: { couples: number | null }` (whole number ≥ 0 or null; `resolveSiteSettings` defaults to
  null).
- `SECTIONS_WITH_LIVE_WORDS` = every id.
- `countdown(endIso: string, now: Date): { days: number; hours: number; minutes: number; seconds: number } | null`
  (null once ended).
- Words from the boards become the defaults for each section's `title` and `sub` (and the quote lines).

- [ ] Failing tests: a missing `stats` resolves to `{ couples: null }`; `countdown` at 3 days 14:22:09 before the end
  returns those parts; at and after the end it returns null.
- [ ] Implement; run `pnpm --filter @linksmyevent/content test`; PASS.
- [ ] Commit `feat(content): numbers and countdown for the new website`.

### Task 2: Offer bar, pop-up and the sales pages on request

**Files:** Create `apps/site/src/components/OfferBar.astro`, `apps/site/src/components/OfferPopup.astro`,
`apps/site/src/scripts/offer.ts` (countdown ticking, pop-up once, reopen from the bar); modify
`apps/site/src/layouts/Base.astro` (takes `offer: Offer | null` instead of `offerLine`), `Header.astro`,
`src/pages/templates.astro` and `src/pages/templates/[slug].astro` (`prerender = false`, read settings),
`scripts/check-site.mjs` (`RENDERED` gains `/templates`, `/templates/celeste`, `/templates/simple`),
`scripts/check-ui.mjs`.

**Behaviour (boards SaasHome2 top bar, OfferPopup, OfferPopupPhone):** the bar shows the offer name, the bar line and
"Ends in 3d 14:22:09", ticking each second; tapping it opens the pop-up. The pop-up on a first visit: computer =
centred dialog with the design picture, title, words, countdown, Plus and Pro tiles (normal price struck, offer
price, "Save ₹…"), "See the designs", "Not now" and the end line; phone = a card rising from the bottom. Closing
remembers it (`localStorage`), and Escape and the backdrop close it. When the countdown reaches zero, the bar
and pop-up remove themselves.

- [ ] Failing checks in `check-ui.mjs` (seed the local KV before starting the preview: `wrangler kv key put
  --local --binding SITE_KV site:offers '<json>'` with a live test offer, and clear it at the end): the bar shows on
  `/` and `/pricing` with a ticking countdown; the pop-up opens on the first visit and not after "Not now" and a
  reload; the bar reopens it; with an ended offer nothing shows and the header sits at the top.
- [ ] Implement; run `pnpm --filter @linksmyevent/site build && node apps/site/scripts/check-ui.mjs` and
  `check-site.mjs`; PASS.
- [ ] Commit `feat(site): offer bar with countdown and the first-visit pop-up`.

### Task 3: Header with menus, the logo that shrinks, phone menu, dark footer

**Files:** Modify `Header.astro`, `Footer.astro`; create `src/scripts/header.ts`.

**Behaviour (boards SaasHome2 header, HeaderStates):**
- Computer: Designs, Plans, Celebrations, Ideas and Help; Designs, Plans and Help open full-width panels (the
  board's lists: by occasion, collections, the newest design; Free/Plus/Pro with the live offer and "Compare plans";
  getting started, about us, talk to us). A panel opens on hover or on a click, and Escape closes it. Links whose
  pages don't exist yet (Ideas, Reviews, Our story, Invitation guide) are left out until Part 7 builds them.
- After 40 px of scroll the name folds into the mark and the bar gets smaller (0.25 s; instant with reduced
  motion).
- Phone: the logo, "Start free" and a menu button opening a full menu.
- Footer: dark, with the white wordmark and the columns from the board (only links that exist).

- [ ] Failing checks: the menus open by keyboard (Enter, then Escape back to the button); the name folds after
  scrolling; the phone menu opens and closes with focus kept; footer links all answer 200.
- [ ] Implement; run the site checks and `pnpm --filter @linksmyevent/site check:links` against preview; PASS.
- [ ] Commit `feat(site): header with menus and the round 3 footer`.

### Task 4: Hero

**Files:** Rewrite `src/components/home/Hero.astro`; create `src/components/home/AutoPhone.astro` (a phone frame
whose screen scrolls a sample page by itself), `src/components/home/Stickers.astro` (fixed slots per section).

**Behaviour (board SaasHome2 hero):** the words on the left: label, a headline with the circle icons, words, button
and line (with "Compare plans"); the rating line above them only when `ratingLine` is not null. On the right, one
phone in the owner's photo frame playing the sample page (16 s loop through five screens); up to 7 stickers in
fixed slots around the phone, floating gently. On phones: the words, then the phone, with the stickers smaller
and fewer (the first 4).

- [ ] Failing checks: no rating line with default settings; with two verified reviews seeded it reads "4.5 from 2
  reviews"; at 390 px no sticker overlaps the headline's box; with reduced motion the screen doesn't move.
- [ ] Implement; run the checks and Lighthouse; PASS.
- [ ] Commit `feat(site): the split hero with the playing phone and stickers`.

### Task 5: Strip, designs grid and numbers

**Files:** Rewrite `Ticker.astro` (the drifting row of design covers), `Showcase.astro` (neat cards), `Numbers.astro`;
modify `src/content/templates.ts` (`isNew: boolean` per design).

**Behaviour:**
- **Strip:** a row of the real design covers, drifting left, paused on hover and with reduced motion.
- **Cards:** a phone with the opening screen, the flat card beside it, a New badge, a heart (saved in the browser),
  the name, a quiet "Plus" tag, one line, and "Shows …" (the sections that design draws). Céleste's card loops
  its opening. There are tabs for Weddings and Every celebration, then "See all designs".
- **Numbers:** designs (the count listed), couples (`stats.couples`, hidden when null), and the rating (hidden when
  there's no rating line). They count up once when seen. The whole section hides when only the designs number
  would show.

- [ ] Failing checks: the cards list only real designs; the heart survives a reload; with default settings the
  numbers section is hidden; with couples set to 2400 it shows "2,400".
- [ ] Implement; PASS.
- [ ] Commit `feat(site): design strip, neat cards and real numbers`.

### Task 6: How it works and What your page includes

**Files:** Create `src/components/home/HowItWorks.astro`; rewrite `Functions.astro` as `Includes.astro`;
`src/scripts/pinned.ts`.

**Behaviour:** How it works has three steps. On computers the left index and the picture hold still while the
steps scroll by, and the picture changes with each step; on phones it is a plain list. Includes has the parts
list (Cover, Countdown, Our story, Functions, Dress code, Replies, Photos, Wishes, Questions); on computers the
phone stays in place and glides its screen to the part being read, and tapping a part does the same. Both use
IntersectionObserver.

- [ ] Failing checks: at 1280 px, scrolling to step 2 makes step 2 current (`aria-current="step"`) and shows its
  picture; tapping "Replies" moves the phone screen; with reduced motion everything is a plain list.
- [ ] Implement; PASS.
- [ ] Commit `feat(site): how it works and what your page includes`.

### Task 7: Quote, photos, try it live and the design team

**Files:** Rewrite `Statement.astro` (the three quote lines), `PhotoScenes.astro` (admin photos), `Demo.astro` (the
demo picker); create `Team.astro` (admin video).

**Behaviour:**
- **Quote:** the three lines rise one after another.
- **Photos:** admin's photos with captions. Hidden when there are none.
- **Try it live:** pointing at or tapping a design name swaps the phone to that design's cover and the title, then
  "Open the live demo" and "Try it with your names".
- **Team:** admin's video, muted, playing only on screen with a poster; three short lines; hidden without a video.

- [ ] Failing checks: no photos, no Photos section; no video, no Team section; choosing a design in Try it live
  changes the phone's label.
- [ ] Implement; PASS.
- [ ] Commit `feat(site): quote, photos, try it live and the design team`.

### Task 8: Reviews, real couples, celebrations and the promise

**Files:** Rewrite `Reviews.astro`, `Celebrations.astro`; create `Couples.astro`, `Promise.astro`.

**Behaviour:**
- **Reviews:** verified reviews only, with stars, the quote, names and "Verified"; hidden when there are none.
  "See all reviews" waits for Part 7.
- **Real couples:** `shownCouples`: videos (muted, on tap) or page links. Hidden below three.
- **Celebrations:** the occasion chips and stickers.
- **Promise:** "Free to start. Cancel any time. Your page stays as a memory." with the three points and stickers.

- [ ] Failing checks: defaults hide Reviews and Couples; three permitted couples show; stickers appear only in
  hero, promise and celebrations.
- [ ] Implement; PASS.
- [ ] Commit `feat(site): reviews, real couples, celebrations and the promise`.

### Task 9: Pricing, questions and words for search; the motion and width checks

**Files:** Rewrite `Plans.astro` (offer applied: the struck price, "Save ₹…", the offer price, monthly and yearly);
`pricing.astro` (offer strip with the countdown, three plans, compare table, questions); `Faq.astro`
(accordion); create `SeoText.astro`; `check-ui.mjs` (reduced motion and 375 px checks).

- [ ] Failing checks: with the test offer seeded, Plus yearly shows ₹2,990 struck, ₹2,093 and "Save ₹897"; with
  no offer, plain prices; every question opens and closes by keyboard; reduced motion freezes every moving thing
  on `/` (no running animations: `document.getAnimations()` is empty after load); at 375 px with a 60-character
  headline and a 90-character offer line, `scrollWidth <= 375`.
- [ ] Implement; PASS; Lighthouse PASS.
- [ ] Commit `feat(site): pricing with the offer, questions and words for search`.

### Task 10: Designs gallery, design page and 404

**Files:** Rewrite `src/pages/templates.astro` (filters by occasion and Free/Plus, hearts, the looping card),
`src/pages/templates/[slug].astro` (live demo with arrows and switches, sections list), `src/pages/404.astro`.

- [ ] Failing checks: filters change the cards and the address (`?occasion=`); hearts shared with the home page;
  the design page's demo arrows step through its screens; the 404 matches the board and stays noindex.
- [ ] Implement; PASS; Lighthouse PASS.
- [ ] Commit `feat(site): designs gallery, design page and 404 in the new look`.

### Task 11: Compare, docs and the full check

- [ ] Compare every page with its boards at 390 px and 1280 px (screenshots at scale 1); fix the differences.
- [ ] Full check: `pnpm lint`, `pnpm format:check`, `pnpm -r typecheck`, `pnpm test`, the site build, `check-site`,
  `check-ui`, `check:size`, Lighthouse, and `pnpm e2e:website` (admin edits still reach the new sections).
- [ ] Docs: `docs/04-design-system.md` (the new sections and their rules), `docs/status.md` (Part 3 done, Part 4
  next). Commit and push.
