# Look, Functions Only, Reply Limit, Short Links and Continue Bar (Part 8d, plan A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The website and account wear the light offer bar and light footer, festivals are gone everywhere, Free takes 50 replies, `linksmyevent.com/name` forwards to `name.linksmyevent.com`, the `app.` address is removed, and a "continue where you left off" bar shows when a draft is saved on the device.

**Architecture:**
- Part 8d is three plans. This is A (roadmap steps 1, 2, 4, 7, 10). B: photo spots, Free's 30 days, Built for you (steps 3, 8, 9). C: the Pro album and face search (steps 5, 6).
- Look changes are CSS and markup in the site's `OfferBar.astro` and `Footer.astro` and the account's `SiteFooter.tsx`; words stay in `site_settings`.
- "Functions only" is a contract change: `festive` leaves `OCCASIONS` in `packages/content`, then a migration, then every reader.
- The forward from path to subdomain is one more branch in the site Worker's pure `routeRequest`, driven by a new `PAGE_HOST` var.
- The continue bar is a small script on the website reading the account's draft key (`lme.make`) from `localStorage`; nothing is sent anywhere.

**Tech Stack:** Astro (site) + its Worker, React (account, admin), Zod (`packages/content`), Drizzle migration on D1, Hono API, Vitest, Playwright (`check-ui`, e2e).

**Spec:** `docs/superpowers/specs/2026-12-03-functions-photos-album-design.md` sections 1, 2, 3 (replies row), 6 and 9. Boards SaasHome2, SaasHome2Mobile, PricingPage, WebPricingPhone, AppHome, AppHomeDesk, DesignsGallery, MakePage on https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP.

## Decisions

- **Offer bar** (spec 1): background `linear-gradient(90deg, #FDE8D7, #FCE4E1, #F9E1EA)`; a 16 px orange flower (inline SVG, `#FF8A3D`, `aria-hidden`) before the name; the name in `#A93A0A` weight 700; the bar line in `#5F534D`; the countdown in a white pill (`#FFFFFF`, radius 999 px, padding `2px 10px`, ink `#231815`, tabular numbers) without the words "Ends in" visible (kept as `sr-only`); a chevron after the pill; the close button in `#5F534D`. Height stays 46 px. On phones the bar line stays hidden.
- **Footer** (spec 1): background `#FFF1E6`; a scalloped top edge (a repeating radial-gradient, 28 px scallops, in `::before`, no image file); the favicon mark and `Wordmark` with `tone="light"`; column headings `#C2410C` weight 600 13 px (no capitals); links ink `#231815`; the rights line `#5F534D`.
  - `Footer.astro` takes `variant: 'full' | 'compact'` (default `compact`). Full: the line "One beautiful link for every celebration.", "Start free" and "See designs" buttons, four columns, the email, the rights line. Compact: one row with the logo, the links Designs, Pricing, Ideas, Help, Privacy, Terms and "© {year} Linksmyevent".
  - Full on `/`, `/reviews`, `/our-story`, `/invitation-guide`; compact everywhere else. `Base.astro` gets a `footer` prop and those four pages pass `footer="full"`.
  - The account's `SiteFooter` becomes the compact footer: same colour, edge, logo and the same six links.
- **Functions only** (spec 2): occasions are `wedding`, `engagement`, `birthday`, `baby_shower`, `anniversary`, `other`. `other`'s label stays "Something else"; its suggestions gain "Housewarming" and "Naming ceremony" if absent.
  - Removed: `festive` from `OCCASIONS` and `REVIEW_OCCASIONS`, its label, suggestions, default look, default sections, setup icon and question, the save-the-date line, the demo sample mapping, the designs filter "Festivals", the footer link "Festivals", the samples `onam.json` and `christmas.json` and their imports, and every festival word in the site's content and defaults (lists such as "Onam, Diwali, Christmas and Eid" become "housewarmings and naming ceremonies" or are dropped so the sentence still reads well).
  - Stored data: migration `0018_no_festive.sql` sets `events.occasion = 'other'` where it is `festive`, and removes `festive` from each `templates.occasions` JSON array. Old stored content with `occasion: 'festive'` is read as `other` by a `z.preprocess` on the occasion field, so no page fails to load.
  - The admin comment about the Quran sticker reads "Nikah pages only".
  - `CLAUDE.md`: "What we are building" drops "festive parties"; the do-not-build list gains "No festival pages (Onam, Diwali, Christmas, Eid): functions only (owner, 3 Dec 2026)."
- **Free replies** (spec 3): `FREE_REPLY_LIMIT = 50`, exported from `packages/content/src/limits.ts` (new) so the site's words and the API share it. The refusal message is unchanged. `beta_unlimited` still switches it off. The site's words say "50 replies"; the "100 photos" and "free forever" words go ("Free to start: one page, two functions and 50 replies, open to guests for 30 days.").
- **Links** (spec 6):
  - The site Worker gets `PAGE_HOST` (production `linksmyevent.com`; unset on staging and locally, where pages stay on paths). With it set, `linksmyevent.com/<slug>[/rest]?q` answers 301 to `https://<slug>.linksmyevent.com/[rest]?q`. Paths in `EVENT_PAGE_PATHS` are not forwarded. Capitals are lowered in the same redirect.
  - The `app.` branch in `routeRequest`, its tests, the `app.` routes in `apps/site/wrangler.toml` (staging and production) and in `workers/coming-soon/wrangler.toml`, and the mentions in docs are removed. `app` stays a reserved name. The `app.linksmyevent.com` DNS record is deleted by the owner's go-ahead at deploy time (an outward step: ask first).
  - `workers/api/src/admin/routes.ts:407` uses `eventUrl()` like the rest.
  - The account shows links without the scheme and trailing slash (`anu-rahul.linksmyevent.com`) through one helper `shortLink(url: string): string` in `packages/content`.
- **Continue bar** (spec 9): on every website page, when `localStorage['lme.make']` parses and has a non-empty `primary`, a slim bar under the header says "Your page for {primary} & {secondary} is saved." (or "Your page for {primary} is saved.") with the link "Continue where you left off" → `/account/make`, and a close button. Closing sets `sessionStorage['lme.continue.closed'] = '1'`. Names are written with `textContent`. No network request. Hidden on `/account` (the account is not the site).

## Global Constraints

- TypeScript strict; Zod at API boundaries; plain words in the UI ("Functions", never "Sub-events").
- Light theme only; colours exactly as in `CLAUDE.md` and the Decisions above; touch targets at least 44 px; text contrast 4.5:1.
- All motion off with `prefers-reduced-motion`.
- Marketing pages keep Lighthouse mobile 95+ performance and 100 SEO; never run `lhci autorun` in a session (CI runs it on the pull request; here use `check:seo` and `check:size`).
- Site words, section order and the offer come from `site_settings`; layout and CSS stay in code.
- Never log guest names, phones, emails or reply text.
- Sample prices never reach production (the existing guard must keep passing).
- Each task ends with `pnpm verify` green for the packages it touched, then a commit.

## Review Focus

- A stored page or review with `occasion: 'festive'` still loads and shows as "Something else" (test in Task 2).
- `linksmyevent.com/_demo/...` and `/account/...` are never forwarded to a subdomain (test in Task 4).
- A slug with capitals and a query string forwards once, lowered, keeping the query (test in Task 4).
- A broken or huge `lme.make` value shows no bar and throws nothing; names with `<` show as text (test in Task 5).
- An update from a phone that already replied is accepted when a Free page is at 50 (test in Task 3).

---

### Task 1: Light offer bar and footer (site and account)

**Files:**
- Modify: `apps/site/src/components/OfferBar.astro`, `apps/site/src/components/Footer.astro`, `apps/site/src/layouts/Base.astro`, `apps/site/src/pages/index.astro`, `reviews.astro`, `our-story.astro`, `invitation-guide.astro`, `apps/site/src/content/site.ts` (footer links: add Ideas, drop Festivals), `apps/app/src/components/SiteFooter.tsx`, `apps/app/src/styles/app.css`, `apps/site/scripts/check-ui.mjs`
- Test: `apps/site/scripts/check-ui.mjs`, `e2e/account-shell.mjs`

**Interfaces:**
- Produces: `Footer.astro` prop `variant?: 'full' | 'compact'`; `Base.astro` prop `footer?: 'full' | 'compact'`.

- [ ] **Step 1: Add failing checks to `check-ui.mjs`** (in the offer block and a new "Check footer" block):

```js
expect(await css('.offer-bar', 'backgroundImage')).toContain('rgb(253, 232, 215)')
expect(await css('.offer-bar strong', 'color')).toBe('rgb(169, 58, 10)')
expect(await css('footer.footer', 'backgroundColor')).toBe('rgb(255, 241, 230)')
// '/' has the full footer, '/pricing' the compact one
expect(await page.locator('footer.footer[data-variant="full"]').count()).toBe(1)      // on /
expect(await page.locator('footer.footer[data-variant="compact"]').count()).toBe(1)   // on /pricing
```

  and to `e2e/account-shell.mjs`: the account footer's background is `rgb(255, 241, 230)` and it has the link "Ideas".
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/site check:ui`. Expected: FAIL on the new checks.
- [ ] **Step 3: Restyle `OfferBar.astro`** per Decisions (flower SVG, pill, `sr-only` "Ends in").
- [ ] **Step 4: Rebuild `Footer.astro`** with `variant` and `data-variant`, light colours and the scalloped `::before`; pass `footer="full"` from the four pages.
- [ ] **Step 5: Rebuild `SiteFooter.tsx` and `.site-footer` CSS** as the compact footer (logo from the existing account logo component, six links).
- [ ] **Step 6: Run** `pnpm --filter @linksmyevent/site check:ui && pnpm e2e:stack node e2e/account-shell.mjs` and `check:seo` and `check:size` (Lighthouse runs in CI on the pull request). Expected: PASS.
- [ ] **Step 7: Commit** `feat(site,app): light offer bar and footer`.

### Task 2: Functions only

**Files:**
- Modify: `packages/content/src/schema.ts`, `labels.ts`, `defaults.ts`, `site-settings.ts`, `site-defaults.ts`; delete `packages/content/samples/onam.json`, `christmas.json`
- Create: `packages/db/migrations/0018_no_festive.sql`
- Modify: `packages/renderer/src/save-the-date.ts`, `workers/render/src/demo.ts`, `packages/template-kit/src/server.ts`, `packages/template-kit/template/template.json`, `packages/template-kit/test/fixtures/broken/template.json`, `packages/template-kit/family/README.md`, `apps/app/src/lib/draft.ts`, `apps/app/src/routes/setup/Setup.tsx`, `apps/admin/src/lib/website.ts`, `apps/admin/src/routes/DesignReview.tsx`, `apps/admin/src/components/website/SectionEditor.tsx`, `apps/site/src/content/site.ts`, `apps/site/src/content/templates.ts`, `apps/site/src/lib/story.ts`, `apps/site/src/pages/reviews.astro`, `CLAUDE.md`
- Test: `packages/content/test/schema.test.ts`, `workers/render/test/demo.test.ts`, `packages/db/test/queries.test.ts`

**Interfaces:**
- Produces: `OCCASIONS` without `'festive'`; `Occasion` narrows, so the compiler lists every remaining reader.

- [ ] **Step 1: Write failing tests**

```ts
// packages/content/test/schema.test.ts
it('has no festive occasion', () => {
  expect(OCCASIONS).toEqual(['wedding', 'engagement', 'birthday', 'baby_shower', 'anniversary', 'other'])
  expect(REVIEW_OCCASIONS).not.toContain('festive')
})
it('reads a stored festive page as something else', () => {
  const old = { ...sample('wedding.json'), occasion: 'festive' }
  expect(EventContentSchema.parse(old).occasion).toBe('other')
})
it('offers housewarming and naming ceremony under something else', () => {
  expect(FUNCTION_SUGGESTIONS.other).toEqual(expect.arrayContaining(['Housewarming', 'Naming ceremony']))
})
// workers/render/test/demo.test.ts: replace the festive case
expect(sampleFor(['other']).occasion).toBe('other')
```

  and a repo test `packages/content/test/no-festivals.test.ts` that reads `site-defaults.ts`, `labels.ts` and `apps/site/src/content/*.ts` as text and expects no match for `/festiv|diwali|onam\b|christmas|\beid\b/i`.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/content test`. Expected: FAIL.
- [ ] **Step 3: Change the contract** (`schema.ts` with the preprocess, `labels.ts`, `defaults.ts`, `site-settings.ts`, `site-defaults.ts`), delete the two samples.
- [ ] **Step 4: Write the migration**

```sql
UPDATE events SET occasion = 'other' WHERE occasion = 'festive';
UPDATE templates SET occasions = (
  SELECT json_group_array(value) FROM json_each(templates.occasions) WHERE value <> 'festive'
) WHERE occasions LIKE '%festive%';
```

  with a `queries.test.ts` case: a seeded festive event and template come out as `other` and without `festive`.
- [ ] **Step 5: Run** `pnpm typecheck` and fix every reader the compiler reports (the files listed above); rewrite the festival sentences in `apps/site/src/content/site.ts`; update `CLAUDE.md`.
- [ ] **Step 6: Run** `pnpm verify && pnpm template:check`. Expected: PASS, Simple and Céleste still pass the checker.
- [ ] **Step 7: Commit** `feat: functions only, no festive occasion`.

### Task 3: Free takes 50 replies

**Files:**
- Create: `packages/content/src/limits.ts` (export from `index.ts`)
- Modify: `workers/api/src/routes/public-rsvp.ts`, `apps/site/src/content/site.ts`, `apps/site/src/content/landing.ts`, `packages/content/src/site-defaults.ts`, `docs/02-data-model.md` (plan table)
- Test: `workers/api/test/rsvp.test.ts`

**Interfaces:**
- Produces: `export const FREE_REPLY_LIMIT = 50` (plan B adds its limits to the same file).

- [ ] **Step 1: Write failing tests** in `rsvp.test.ts` (flag `beta_unlimited` off, plan free):

```ts
it('refuses the 51st reply on a Free page', async () => {
  await seedReplies(eventId, 50)
  const res = await reply({ name: 'New Guest', phone: '+919800000051', attending: 'yes' })
  expect(res.status).toBe(403)
  expect((await res.json()).error.code).toBe('limit_reached')
})
it('lets a guest who already replied change it at the limit', async () => {
  await seedReplies(eventId, 50) // includes +919800000001
  const res = await reply({ name: 'Guest 1', phone: '+919800000001', attending: 'no' })
  expect(res.status).toBe(200)
})
it('takes the 50th reply', async () => { /* 49 seeded → 200 */ })
```

- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/api test rsvp`. Expected: the 51st test FAILS (limit is 100).
- [ ] **Step 3: Add `limits.ts`**, import it in `public-rsvp.ts`, change the site's words per Decisions.
- [ ] **Step 4: Run** `pnpm verify`. Expected: PASS (the no-festivals and price guards too).
- [ ] **Step 5: Commit** `feat: Free pages take 50 replies`.

### Task 4: Short links, no app address

**Files:**
- Modify: `apps/site/worker/route.ts`, `apps/site/worker/index.ts`, `apps/site/worker/route.test.ts`, `apps/site/wrangler.toml`, `workers/coming-soon/wrangler.toml`, `workers/api/src/admin/routes.ts`, `workers/api/test/app.test.ts` (origin), `workers/render/test/resolve.test.ts`, `routing.test.ts` (keep `app` as "none")
- Create: `packages/content/src/links.ts` (`shortLink`), test `packages/content/test/links.test.ts`
- Modify: account screens that print the link (Home, Share, More, AccountSaveDate, FreeEnding when it exists): use `shortLink`
- Docs: `docs/00-verification.md`, `docs/07-deploy.md` or wherever `app.linksmyevent.com` is named (`git grep`)

**Interfaces:**
- Produces: `routeRequest(url: URL, pageHost?: string): Route`; `shortLink(url: string): string`.

- [ ] **Step 1: Write failing tests**

```ts
// route.test.ts
const r = (u: string) => routeRequest(new URL(u), 'linksmyevent.com')
it('forwards a page path to its own address', () => {
  expect(r('https://linksmyevent.com/anu-rahul')).toEqual({ kind: 'redirect', status: 301, to: 'https://anu-rahul.linksmyevent.com/' })
  expect(r('https://linksmyevent.com/Anu-Rahul/photos?x=1')).toEqual({ kind: 'redirect', status: 301, to: 'https://anu-rahul.linksmyevent.com/photos?x=1' })
})
it('keeps page files, the account and unknown paths on the website', () => {
  expect(r('https://linksmyevent.com/_demo/celeste')).toEqual({ kind: 'event' })
  expect(r('https://linksmyevent.com/account/guests')).toEqual({ kind: 'account' })
  expect(r('https://linksmyevent.com/pricing')).toEqual({ kind: 'notFound' })
})
it('keeps pages on paths when no page host is set', () => {
  expect(routeRequest(new URL('https://staging.linksmyevent.com/anu-rahul'))).toEqual({ kind: 'event' })
})
it('no longer knows the app address', () => {
  expect(r('https://app.linksmyevent.com/guests').kind).not.toBe('redirect')
})
// links.test.ts
expect(shortLink('https://anu-rahul.linksmyevent.com/')).toBe('anu-rahul.linksmyevent.com')
expect(shortLink('https://staging.linksmyevent.com/anu-rahul')).toBe('staging.linksmyevent.com/anu-rahul')
expect(shortLink('not a url')).toBe('not a url')
```

- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/site test && pnpm --filter @linksmyevent/content test links`. Expected: FAIL.
- [ ] **Step 3: Implement** the `pageHost` branch (after the reserved and `EVENT_PAGE_PATHS` checks, before `{ kind: 'event' }`), remove the `app.` branch, pass `env.PAGE_HOST` in `index.ts`, add `PAGE_HOST = "linksmyevent.com"` to `[env.production].vars`, remove the `app.` routes, add `shortLink`, use it in the account, use `eventUrl` in admin routes.
- [ ] **Step 4: Run** `pnpm verify` and `pnpm e2e:stack node e2e/couple-flow.mjs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: page paths forward to name.linksmyevent.com; remove the app address`.

### Task 5: Continue where you left off

**Files:**
- Create: `apps/site/src/components/ContinueBar.astro`, `apps/site/src/scripts/continue.ts`, `apps/site/src/scripts/continue.test.ts`
- Modify: `apps/site/src/layouts/Base.astro` (after the header), `apps/site/scripts/check-ui.mjs`

**Interfaces:**
- Produces: `continueLine(raw: string | null): string | null` in `continue.ts` (pure; the bar's sentence or null).

- [ ] **Step 1: Write failing tests**

```ts
expect(continueLine(JSON.stringify({ primary: 'Anu', secondary: 'Rahul' }))).toBe('Your page for Anu & Rahul is saved.')
expect(continueLine(JSON.stringify({ primary: 'Meera', secondary: '' }))).toBe('Your page for Meera is saved.')
expect(continueLine(JSON.stringify({ primary: '  ' }))).toBeNull()
expect(continueLine('{broken')).toBeNull()
expect(continueLine(null)).toBeNull()
expect(continueLine(JSON.stringify({ primary: 'x'.repeat(500) }))!.length).toBeLessThan(140) // names cut at 40
```

  and in `check-ui.mjs`: with `localStorage['lme.make']` set to `{"primary":"<b>Anu</b>","secondary":"Rahul"}`, the bar is visible, its text contains `<b>Anu</b>` literally, the link goes to `/account/make`, the close button is at least 44 px, closing hides it and it stays hidden after a reload in the same tab; with no draft there is no bar.
- [ ] **Step 2: Run** the site's unit tests. Expected: FAIL (`continueLine` not defined).
- [ ] **Step 3: Implement** `continue.ts` and `ContinueBar.astro` (rendered `hidden`, shown by the script; colours: `#FFF1E6` background, ink text, link `#C2410C`; no layout shift: the bar is absolutely placed under the header on first paint and takes space only once shown before first interaction).
- [ ] **Step 4: Run** `pnpm --filter @linksmyevent/site test && pnpm --filter @linksmyevent/site check:ui` , `check:seo` and `check:size`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(site): continue where you left off`.

### Task 6: Docs and full check

**Files:**
- Modify: `docs/status.md`, `docs/04-design-system.md` (offer bar, footer), `docs/02-data-model.md` (occasions), `docs/superpowers/plans/2026-11-30-build-roadmap.md` (Part 8d: steps 1, 2, 4, 7, 10 done; plans A, B, C named)

- [ ] **Step 1: Run** `pnpm verify`, `pnpm template:check`, `check:ui`, `check:seo`, `check:size`, and e2e `couple-flow`, `account-shell`, `try-first`, `admin-website`. Expected: all PASS.
- [ ] **Step 2: Update the docs** listed above.
- [ ] **Step 3: Commit** `docs: Part 8d plan A done` and push.
