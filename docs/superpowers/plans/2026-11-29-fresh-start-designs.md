# Fresh Start for Designs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clear the way for the owner's new designs: free or premium is chosen in admin, the eleven current designs are removed (couples get the built-in Simple design meanwhile), and the website stops showing the old designs.

**Architecture:** `templates.tier` in D1 becomes the owner's choice: a new admin action writes it, and upload and seed only set it for a new design. `templates/` is emptied; the starter kit design (`packages/template-kit/template`, id `starter`, shown as "Simple") is seeded as the one published design and every occasion starts on it. The shared section family (`packages/template-kit/family/`) stays for the new designs. The website keeps its gallery and showcase code but they read an empty list; the hero phones show a brand sample page from `site.ts`.

**Tech Stack:** Hono API, Drizzle/D1, React admin, LiquidJS template kit, Astro site, Vitest, Playwright e2e.

**Spec:** the owner's answers on 29 Nov 2026: "Premium can choose admin … the designers can choose which one is premium, which one is free"; remove all 11 designs; take them off the website now; hero phones show "a clean sample invitation (names, date, 'Will you come?' button) in the website's own orange and cream"; build the admin switch now. Recorded in `docs/status.md`.

## Global Constraints

- Free or premium: only `super_admin` and `designer` (permission `templates.publish`) can change it; every change is in the audit log; uploading a new version or re-running the seed never changes it for an existing design.
- Pages already live keep working (their snapshot names a design version in KV); nothing in production data changes from this plan.
- Website colours from CLAUDE.md: ink `#231815`, muted `#5F534D`, primary `#C2410C`, accent `#FF8A3D`, peach `#FCE6CC`, section `#FFF1E6`, surface `#FBF8F5`; Inter Tight; site Lighthouse mobile ≥ 95 performance, 100 SEO.
- Words on the website come from `apps/site/src/content/site.ts` (admin-editable later), never hard-coded in components.

## Review Focus

1. **A second staff role (support, moderator, finance) tries to change free/premium** → 403, nothing changes. Test: Task 1 API test.
2. **A new version of a design is uploaded after the owner made it premium** → it stays premium. Test: Task 1 upload test.
3. **A couple whose live page uses a removed design** → the page keeps rendering; the couple can still edit, and publishing again asks them to pick another design (existing `design_unavailable` message). Test: existing render tests use snapshots; covered by Task 2's API test that a page on a retired design gets the message.
4. **The gallery with no designs** → a friendly "New designs are on the way" with a way to start, no empty filters or "0 designs". Test: Task 3 site test + the site's built page check.
5. **New page for any occasion** → starts on Simple and can publish. Test: Task 2 launch test and the couple flow e2e.

---

### Task 1: Free or premium is chosen in admin

**Files:**
- Modify: `packages/db/src/queries.ts` (`setTemplateTier`), `workers/api/src/admin/routes.ts` (`POST /v1/admin/templates/:slug/tier`), `apps/admin/src/routes/Designs.tsx` and `apps/admin/src/lib/queries.ts` (switch), `packages/template-kit/src/upload.ts` and `packages/db/scripts/seed-sql.ts` (keep tier on conflict)
- Test: `workers/api/test/admin.test.ts`, `packages/template-kit/test/upload.test.ts`, `packages/db/test/seed.test.ts`, `e2e/admin-flow.mjs`

**Interfaces:**
- Produces: `setTemplateTier(db: DB, slug: string, tier: 'free' | 'premium'): Promise<void>`; `POST /v1/admin/templates/:slug/tier` with `{ tier: 'free' | 'premium' }` → `{ ok: true }`, audit action `template.tier` with `{ from, to }`.

- [ ] **Step 1: Failing tests.**
  - API: `lets a designer make a design premium and back` (designer → 200, list shows `tier: 'premium'`, audit has `template.tier`); `refuses other staff roles` (support → 403); `explains an unknown tier` (`{ tier: 'gold' }` → 400 `Choose Free or Premium.`).
  - upload: `keeps the tier chosen in admin when a new version is uploaded` (row premium, manifest free, `uploadSql` of 0.2.0 → still premium).
  - seed: `keeps the tier chosen in admin` (row premium before the seed → still premium after).
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/api test && pnpm --filter @linksmyevent/template-kit test && pnpm --filter @linksmyevent/db test` → the new tests FAIL.
- [ ] **Step 3: Implement.** Remove `tier = excluded.tier` from both `ON CONFLICT` clauses. Route guarded by `templates.publish`, Zod body, 404 for an unknown slug. Admin: on each design card a two-option switch "Free / Premium" (real radio buttons in a fieldset, 44 px) that calls the route and refreshes the list; error shown under the card.
- [ ] **Step 4: Run** Step 2 → PASS; the admin e2e (`node e2e/with-stack.mjs node e2e/admin-flow.mjs`) switches Simple to Premium and back.
- [ ] **Step 5: Commit** `feat(admin): choose free or premium for each design`.

### Task 2: Remove the eleven designs; Simple is the only design

**Files:**
- Delete: `templates/*` (all eleven), `packages/template-kit/test/forever.test.ts`, `docs/design/canvas/Guest*.dc.html`
- Modify: `packages/template-kit/template/template.json` (name "Simple"), `packages/db/scripts/seed-sql.ts` (launch set = starter + `templates/*`), `packages/content/src/defaults.ts` (every occasion → `starter`/`light`), `packages/template-kit/src/family.ts` (`FAMILY_MEMBERS = []`) and its test, `packages/template-kit/test/launch.test.ts` (defaults may name the starter), `packages/template-kit/test/check.test.ts` (Royal test → starter only), `workers/api/test/helpers.ts` and the API tests that use Royal (a premium fixture made from the starter bundle under id `royal`), `workers/render/test/*.ts` that name `royal`, `e2e/couple-flow.mjs` (switch list = starter + `templates/*`), docs (`04-design-system.md`, `status.md`, canvas README)

- [ ] **Step 1:** update the tests to the new launch set (seed test: starter published; launch test: every occasion's default exists in `templates/` or is the starter) → run → FAIL against the current code.
- [ ] **Step 2:** make the changes above; `pnpm template:family` is a no-op with no members.
- [ ] **Step 3: Run** `pnpm -r test`, `pnpm lint`, `pnpm typecheck`; `CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check packages/template-kit/template` passes; couple-flow e2e passes (setup shows one design, Simple).
- [ ] **Step 4: Commit** `chore(templates): remove the eleven designs; Simple until the new ones arrive`.

### Task 3: The website without the old designs

**Files:**
- Modify: `apps/site/src/content/templates.ts` (`templates = []`, `CoverId = string`), `apps/site/src/components/TemplateCover.astro` (no covers), delete `apps/site/src/components/covers/*.html`, `apps/site/src/content/site.ts` (hero phones become sample pages; showcase tabs empty; gallery empty-state words), `apps/site/src/components/home/Hero.astro` (draw the sample page), `apps/site/src/pages/index.astro` (showcase only when it has designs), `apps/site/src/pages/templates.astro` (empty state), `apps/site/src/content/site.test.ts`
- Create: `apps/site/src/components/SampleCover.astro`

- [ ] **Step 1: Failing site tests:** `has no designs until the new ones are added` (`templates` empty); `hero phones show sample pages, not designs` (each phone has `names`, `date`, `button`); `the gallery has words for no designs yet` (`site.templatesPage.empty.heading`, `.sub`, `.cta`).
- [ ] **Step 2: Implement.** Sample page: cream `#FFF1E6` page, small kicker, names in Inter Tight 600 with −0.045 em, date, a primary pill `#C2410C` "Will you come?", a peach card hint of a function; three phones show three samples (a wedding, a birthday, a festival). Gallery with no designs: heading and sub as now, then "New designs are on the way" card with a link to create a page; no filters, no count, no preview dialog.
- [ ] **Step 3: Run** `pnpm --filter @linksmyevent/site test`, the site build and its speed/SEO checks (as in the site's CI step), and look at home and /templates at 390 and 1440 px.
- [ ] **Step 4: Commit and push** `feat(site): sample pages instead of the old designs`.
