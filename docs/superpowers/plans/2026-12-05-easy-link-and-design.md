# Easy link and design changes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Home shows the design and offers Change design / Change link; design changes preview first and go
live in one tap; an old link keeps forwarding to the new one.

**Architecture:** D1 `old_links` reserves old names; the API keeps their KV `slug:` keys; the render worker
301s an old name to the current one. The account reuses `Preview` inside My page's design sheet.

**Tech Stack:** Drizzle/D1, Hono, Workers KV, React + TanStack Query, Vitest, Playwright scripts.

**Spec:** `docs/superpowers/specs/2026-12-05-easy-link-and-design-design.md`

## Global Constraints

- Max old names per page: 3 (oldest dropped with its KV key).
- Redirect: 301, `Cache-Control: public, max-age=300`, same query string.
- Words: "Use this design", "Back to designs", "Change design", "Change link", "Your old link will still
  bring guests to your page."
- Phone first, 44 px targets, real buttons/links.

## Review Focus

1. Switching back to an own old name (X→Y→X): no redirect loop; Y forwards to X.
2. Someone else asking for a reserved old name: refused (409 / "Someone already has that link name.").
3. Old name of a page that is unpublished, taken down or deleted: 404 / 410 / 404, never another page.
4. A locked premium design: preview works, "Use this design" absent, Plus notice shown.
5. Use this design on a live page with a publish problem: design saved, error shown, nothing lost.

---

### Task 1: old_links table and availability

**Files:** `packages/db/src/schema.ts`, `packages/db/migrations/0026_old_links.sql` (drizzle-kit generate),
`packages/db/src/queries.ts`, `packages/db/src/app-queries.ts`, `packages/db/test/*`.

**Produces:**
- `isSlugAvailable(db, slug, eventId?: string): Promise<boolean>`
- `keepOldLink(db, eventId, slug): Promise<string[]>` — records, returns names dropped by the cap of 3.
- `forgetOldLink(db, eventId, slug): Promise<void>`
- `oldLinksOf(db, eventIds: string[]): Promise<string[]>`

Tests: an old name is not available to others but is to its own page; the fourth old name drops the oldest;
deleting the event removes its old names.

### Task 2: API link change keeps the old link

**Files:** `workers/api/src/routes/events.ts` (PUT slug, GET /v1/slugs/:slug), `workers/api/src/data/delete.ts`,
`workers/api/test/*`.

Tests: live page X→Y keeps KV `slug:X` = page id and writes `slug:Y`; others get 409 on X; the GET check says
X is "yours" for the page; X→Y→X works and leaves Y forwarding; never-published page records nothing; the cap
deletes the dropped KV key; account deletion removes old keys.

### Task 3: Page server forwards an old name

**Files:** `workers/render/src/app.ts`, `workers/render/test/*`.

Tests: `staging-like /old` and `old.<root>` answer 301 to the current address with the query kept and the
short cache; current name renders 200; taken-down answers 410 on the old name; custom domain unaffected.

### Task 4: Account screens

**Files:** `apps/app/src/routes/MyPage.tsx`, `apps/app/src/components/ChangeDesign.tsx` (new),
`apps/app/src/routes/Home.tsx`, `apps/app/src/routes/LinkName.tsx`, `apps/app/src/styles/app.css`,
`e2e/plus-lock.mjs`, `e2e/photo-spots.mjs`, `e2e/anniversary-setup.mjs`, a new e2e check in
`e2e/account-tools.mjs` or its own script.

Behaviour: card tap → preview (design name, colours, Phone/Computer, Back to designs) → Use this design
(save; live and not builder: publish). Locked → Plus notice, "Use a free design" previews the first free one.
Home link card: design name + Change design (`/page?design=1`) + Change link (`/more/link`).

Then: full checks, commit, push to main, verify on staging, docs/status.md.
