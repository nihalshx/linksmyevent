# Photo spots, Free's 30 days and Built for you (Part 8d, plan B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Photos follow the design on every plan, a Free page is open to guests for 30 days and then paused, and couples can ask our team to build their page.

**Architecture:** Designs declare their photo spots in `template.json`; the content keeps its photo fields (`cover.photo`, `story.photo`, `album.photos`), the renderer shows only what the design has room for and the API refuses uploads past it. Free's 30 days is a date on the workspace, copied into the published snapshot (`freeUntil`) so the page server can pause the page without a database. A "Built for you" request creates a draft page in the couple's account and gives one staff member editor access to that page only, audited.

**Tech Stack:** Zod (`packages/content`), Drizzle + D1 migrations, Hono API, LiquidJS renderer, React account and admin, Astro site.

**Spec:** `docs/superpowers/specs/2026-12-03-functions-photos-album-design.md` (sections 3, 4, 7, 8). Boards: AppPhotos, AppPhotosDesk, AppMyPage, GuestPaused, FreeEnding, BuiltForYou, BuiltForYouPhone, AdminBuilds.

## Global Constraints

- The content schema is the contract; switching design never loses a photo (golden rule 2).
- Limits are enforced on the server (golden rule 3). `beta_unlimited` keeps plan limits off until Part 9; the photo-spot limit is not a plan limit and always applies.
- Guests never upload. No payments in this plan: the "Built for you" payment step joins Part 9, and its price is a sample that must not reach production.
- Staff are our own team. Only the assigned staff member can open a Built-for-you page; every opening and change is in the audit log. Never log names, phones, emails or what couples wrote.
- Plain words; phone first; touch targets 44 px; real buttons and labels.
- IDs: `bld_` for build requests.

## Review Focus

- A design switch to fewer spots, then back: every photo is still there and in the same order.
- Two uploads at once at the last free spot: at most one extra photo gets in, and nothing breaks.
- A paused page: its photos, calendar file, replies and wishes are closed too, and the couple's own preview still works.
- The 30 days start once per account: unpublishing and publishing again, or making a second page, does not restart them.
- A staff member who is not assigned, or whose build is done, gets "not found" on every route of that page.

---

### Task 1: Photo spots in the contract, the renderer and the checker

**Files:**
- Create: `packages/content/src/photo-spots.ts` (exported from `index.ts`), `packages/content/test/photo-spots.test.ts`
- Modify: `packages/renderer/src/manifest.ts`, `packages/renderer/src/render.ts`, `packages/template-kit/src/check/static.ts`, `packages/template-kit/template/template.json`, `templates/celeste/template.json`, the checker's fixtures
- Test: `packages/renderer/test/render.test.ts`, `packages/template-kit/test/check.test.ts`

**Interfaces (produced):**

```ts
export interface PhotoSpots { cover: boolean; story: boolean; gallery: number } // gallery 0–24
export const PhotoSpotsSchema: z.ZodType<PhotoSpots>
export const DEFAULT_PHOTO_SPOTS: PhotoSpots // { cover: true, story: true, gallery: 4 }
export function spotCount(s: PhotoSpots): number
export function spotList(s: PhotoSpots): { key: string; name: string }[] // cover, story, gallery-1…: "Cover photo", "Our story", "Gallery 1"
export function photosByUse(content: EventContent, s: PhotoSpots): { shown: MediaRef[]; kept: MediaRef[] } // distinct media ids
export function fitToSpots<C extends EventContent>(content: C, s: PhotoSpots): C // drops cover/story photo, cuts the gallery; never mutates
```

- [ ] Tests first: counts (6 for the default), names, a content with 8 gallery photos shows 4 and keeps 4, `fitToSpots` leaves the input untouched, a design with `gallery: 0` and no cover shows no photo.
- [ ] `TemplateManifestSchema.photoSpots` is optional (stored bundles without it read as the default); the renderer calls `fitToSpots` on the content it hands to templates and to the save-the-date strip.
- [ ] Checker (static): a design must declare `photoSpots` ("Say how many photos this design shows: add photoSpots to template.json."). Céleste and Simple declare `{ cover: true, story: true, gallery: 4 }`.
- [ ] `pnpm verify`, `pnpm template:check templates/celeste`, commit `feat: designs declare their photo spots`.

### Task 2: The server keeps photos to the design's spots; the account shows the spots

**Files:**
- Modify: `workers/api/src/routes/media.ts`, `workers/api/src/designs.ts` (design meta carries `photoSpots`), `workers/api/src/routes/events.ts` (the event view carries `photoSpots` and the design's name), `packages/db/src/queries.ts` (`countEventMedia`)
- Modify: `apps/app/src/routes/Photos.tsx`, `apps/app/src/lib/types.ts`, the design picker card, My page's Photos row, `apps/site` design cards and design pages ("6 photos" / "No photos")
- Test: `workers/api/test/media.test.ts`, `e2e/photo-spots.mjs`

- [ ] Tests first: with a 6-spot design the 7th upload is refused (403 `limit_reached`, the message names the design and its room); deleting one lets the next in; the old "100 photos on Free" rule is gone; the event view returns `photoSpots`.
- [ ] Photos tab per board AppPhotos: one tile per spot (add or remove), "n of 6 photos added", the kept-not-shown note with the count, the ZIP download stays until plan C moves it to the album.
- [ ] e2e: fill the spots, the 7th is refused in plain words, switch to a design with fewer spots (a test design with 2), the note shows, switch back, all photos return.
- [ ] Commit `feat: photos follow the design`.

### Task 3: Free is open to guests for 30 days

**Files:**
- Create: `packages/db/migrations/0019_free_days.sql` (`workspaces.free_started_at`, `workspaces.free_reminded`), `workers/api/src/free/days.ts`, `workers/api/test/free-days.test.ts`
- Modify: `packages/content/src/limits.ts` (`FREE_OPEN_DAYS = 30`, `freeUntil(startedAt)`, `freeDaysLeft(until, now)`), `packages/renderer/src/publish.ts` (`freeUntil?: string`), `packages/renderer/src/gate.ts` (the paused screen), `workers/render/src/app.ts`, `workers/api/src/routes/events.ts` (publish, the event view's `free`), `public-rsvp.ts`, `wishes.ts`, `workers/api/src/index.ts` (daily run with the reply summaries), `workers/api/src/email.ts`, `apps/app/src/routes/Home.tsx`
- Test: `workers/render/test/paused.test.ts`, `packages/content/test/limits.test.ts`

**Interfaces (produced):**
- `startFreeDays(db, workspaceId, now): Promise<string | null>`: sets `free_started_at` once; returns the `freeUntil` ISO for a Free workspace when `beta_unlimited` is off, else null.
- `syncFreePages(env, deps, now)`: for every Free workspace with live pages, starts the count if missing, writes or removes `freeUntil` on its live snapshots, sends the 5-day and 1-day emails once each. Returns `{ paused, reminded }` counts only.
- `isPaused(snapshot, now): boolean` in `packages/renderer`.

- [ ] Tests first: day 30 open, day 31 paused; the paused page shows names and date only, `noindex`, `no-store`; `/_m`, `/_ics`, `/_a` answer 404 and replies and wishes are refused (`paused`); a second publish or a second page keeps the first start; with `beta_unlimited` on nothing pauses; on Plus or Pro nothing pauses and a paused page reopens at the next sync; reminders are sent once.
- [ ] Home card per board FreeEnding ("Open to guests for 5 more days", the end date, "Keep it open: choose Plus", "What guests will see").
- [ ] Commit `feat: Free pages are open to guests for 30 days`.

### Task 4: Built for you

**Files:**
- Create: `packages/content/src/build-request.ts` + test, `packages/db/migrations/0020_build_requests.sql`, `packages/db/src/build-queries.ts`, `workers/api/src/routes/builds.ts`, `workers/api/src/admin/builds.ts`, `workers/api/test/builds.test.ts`, `apps/app/src/routes/BuiltForYou.tsx`, `apps/admin/src/routes/Builds.tsx`, `e2e/built-for-you.mjs`
- Modify: `packages/db/src/schema.ts`, `packages/db/src/queries.ts` (`getEventForUser` also accepts the assigned builder), `workers/api/src/app.ts` (audit of build access), `workers/api/src/email.ts`, the account's More screen and routes, admin navigation and roles, `apps/site` pricing (the add-on card, sample price), `CLAUDE.md` (id prefix `bld_`)

**Interfaces (produced):**
- `BuildRequestSchema`: `{ occasion, primary, secondary?, date, functions (text, up to 2000), about? (up to 1000), design ('choose' or a design id) }`; `BUILD_STATUSES = ['new', 'building', 'with_couple', 'done']`.
- Couple: `POST /v1/builds` (creates the request and a draft page; one open request per account), `GET /v1/builds`, `POST /v1/builds/:id/changes { text }`.
- Admin (`builds.manage`: super admin, support, designer): `GET /admin/builds`, `POST /admin/builds/:id/start` (assigns the caller), `/ready` (emails the couple), `/done`.
- Access: the assigned staff member, signed in to the account with the same email, is an editor of that one page while the request is `building` or `with_couple`. Every request they make to that page writes an audit row (`build.open` or `build.change`).

- [ ] Tests first: a request makes a draft page in the couple's account; a second open request is refused; staff not assigned get 404 on the page; the assigned one can save the draft and the audit log has rows; after `done` they get 404; the couple's change note moves `with_couple` back to `building`; nothing in logs or audit detail holds names or the couple's words.
- [ ] Screens per boards BuiltForYou(Phone) and AdminBuilds. The price is a sample from the site's content; the payment button says "Send to our team" until Part 9.
- [ ] Commit `feat: Built for you`.

### Task 5: Docs and full check

- [ ] `pnpm verify`, template checks, `check:ui`, `check:seo`, `check:size`, the new e2e files and `account-shell`, `try-first`.
- [ ] Update `docs/status.md`, `docs/02-data-model.md`, `docs/03-api.md` if present, `docs/04-design-system.md`, the roadmap (Part 8d steps 3, 8, 9 done).
- [ ] Commit `docs: Part 8d plan B done` and push.
