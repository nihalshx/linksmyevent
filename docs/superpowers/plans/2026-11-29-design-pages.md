# Design pages and "Try it live" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every design on the website has its own page with a live sample inside the phone.

**Architecture:** The page server gains `/_demo/:id` (and `/_demo/:id/ics/:file`), rendering the published design with a bundled sample in a new `demo` runtime mode; the site's Worker forwards `/_demo`. The Astro site gets `pages/templates/[slug].astro` built from `content/templates.ts`.

**Tech Stack:** Hono render worker + API (Vitest), renderer runtime script, Astro site (Vitest, check-ui, check-site, Lighthouse CI).

**Spec:** `docs/superpowers/specs/2026-11-29-design-pages-design.md`

## Global Constraints

- Sample reply words, exactly: "This is a sample page. Replies work on your own page."
- Marketing pages: Lighthouse mobile ≥ 95 performance, 100 SEO; first load under the site budget (check-site).
- The live sample loads only after "Try it live" is tapped.
- No personal data in the public design endpoint or the sample.

## Review Focus

1. **A design that isn't published (or a made-up name) at `/_demo/<x>`** → 404, no crash. Test: Task 1 `refuses a design that is not published`.
2. **Sample dates after Feb 2027** → the main day is always in the future. Test: Task 1 `moves the sample's dates about two months ahead`.
3. **Pressing Send on the sample** → nothing posted. Test: Task 1 checks `"demo":true` in the runtime JSON and the page script's demo branch (`page-logic.test.ts`).
4. **Phone width 360 px on a design page** → no sideways scroll. Test: check-ui `no-sideways-scroll` with `/templates/celeste` added.
5. **Simple's "Use it"** → `design=starter` (its real id), not `simple`. Test: Task 2 site test.

---

### Task 1: The sample page on the page server

**Files:**
- Modify: `workers/api/src/routes/events.ts` (or a new `public-designs.ts`): `GET /v1/public/designs/:slug` → `{ id, name, version, tier, occasions }` | 404
- Modify: `packages/renderer/src/render.ts` (`RenderRuntime.demo?: boolean`; runtime JSON `demo`), `workers/render/runtime/page.ts` (demo reply message; no error reports in demo)
- Create: `workers/render/src/demo.ts` (`sampleFor(occasions: readonly string[]): EventContent`, `shiftDates(content: EventContent, now: Date, daysAhead = 60): EventContent`)
- Modify: `workers/render/src/app.ts` (routes `/_demo/:id`, `/_demo/:id/ics/:file`), `workers/render/public/_demo/m/**` (sample photos), `apps/site/worker/index.ts` (`_demo` forwarded)
- Test: `workers/api/test/couple-app.test.ts`, `workers/render/test/demo.test.ts`, `workers/render/test/page-logic.test.ts`

**Interfaces:**
- Produces: `GET /_demo/<templateId>` HTML (event page headers, `Cache-Control: public, max-age=3600`); `GET /_demo/<templateId>/ics/<fnId>.ics`.

- [ ] **Step 1: Failing tests**: API `describes a published design for the sample page, with no personal data` (200 shape; 404 for a draft design); render `shows the real design with a sample couple` (mocked API → 200, sample names, `"demo":true`, `X-Robots-Tag: noindex`), `refuses a design that is not published` (404), `moves the sample's dates about two months ahead` (`shiftDates` with now = 2027-06-01 → mainDate between 2027-07-15 and 2027-08-15, function order kept), `offers the sample's calendar file`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** API, render and renderer suites → PASS; typecheck.
- [ ] **Step 5:** Commit `feat(render): sample pages for the website's Try it live`.

### Task 2: The design pages on the website

**Files:**
- Modify: `apps/site/src/content/templates.ts` (`slug`, `description`, `features`, `colours`; Simple added), `apps/site/src/content/site.ts` (`designPage` words and FAQ)
- Create: `apps/site/src/pages/templates/[slug].astro`, `apps/site/src/scripts/try-live.ts`, `apps/site/public/designs/simple.webp`, `apps/site/src/components/covers/simple.html`
- Modify: `apps/site/src/components/DesignCard.astro` (Preview → design page), `apps/site/src/pages/templates.astro` + `src/scripts/templates.ts` (pop-up removed), `TemplateCover.astro`, `apps/site/scripts/make-images.cjs` (per-design sharing pictures), `apps/site/scripts/check-ui.mjs`, `apps/site/lighthouserc.cjs`
- Test: `apps/site/src/content/site.test.ts`
- Docs: `docs/status.md`, `docs/04-design-system.md`

**Interfaces:**
- Consumes: `/_demo/<templateId>` (Task 1).
- Produces: `relatedDesigns(t: TemplateCard): TemplateCard[]` in `templates.ts`.

- [ ] **Step 1: Failing tests**: site test `gives every design a page: unique slug, features, colours, a description` and `Simple's Use it picks its real id`; check-ui `design-page` (h1, Free/Plus, "Try it live" puts an iframe with `src="/_demo/celeste"` in the phone, "Use it" → `/signup?design=celeste`, breadcrumb, a related design link, gallery Preview → `/templates/celeste`).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; regenerate sharing pictures.
- [ ] **Step 4:** Site tests, build, check-ui, check-site, Lighthouse (`lhci collect` + `assert`, no upload) → PASS.
- [ ] **Step 5:** Docs; commit `feat(site): a page per design with Try it live`; push.
