# Plan limits in one place Implementation Plan

> **Note, 20 Dec 2026:** the owner removed the Pro plan, the photo album after the day and face search. What this
> document says about them is history; see `docs/status.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Free, Plus and Pro each have one list of limits, and every limit is checked on the server through it (build roadmap Part 9, step 1).

**Architecture:** `packages/content/src/limits.ts` holds one table, `PLAN_LIMITS`, and `planLimits(planId, limitsOff)`. The API reads it through one helper, `limitsFor(db, workspaceId)` in `workers/api/src/entitlements.ts`, which also knows the `beta_unlimited` switch. Every route that checked `planId` or the switch itself now asks that helper. Two limits the website promises but nothing checks yet are added: Free's 2 functions and the password page (Plus and Pro).

**Tech Stack:** TypeScript, Hono on Workers, D1 + Drizzle, Vitest, React (account).

**Spec:** `docs/02-data-model.md` ("Plan limits"), `docs/phase-2-launch.md` 2.1, roadmap `docs/superpowers/plans/2026-11-30-build-roadmap.md` Part 9 step 1. Payments (steps 2 to 5) get their own plan once Linksmyevent has its own Razorpay account.

## Global Constraints

- Limits are enforced on the server; the account only shows locks (golden rule 3).
- The limits, word for word from the data model:

  | Limit | Free | Plus | Pro |
  | --- | --- | --- | --- |
  | Live pages | 1 | 3 | 10 |
  | Functions per page | 2 | unlimited | unlimited |
  | Replies per page | 50 | unlimited | unlimited |
  | Open to guests | 30 days | always | always |
  | Premium designs | no | yes | yes |
  | Own domain | no | yes | yes |
  | Badge | shown | hidden | hidden |
  | Password page | no | yes | yes |
  | Helpers | 0 | 1 | 5 |
  | Photo album | no | no | yes |

- While `beta_unlimited` is on, behaviour stays exactly as today: nothing is limited, the album is open, and the badge still follows the plan.
- API errors are `{ error: { code, message } }`; plain words; never log guest data.
- Nothing is taken away from a page that already has it: a password set earlier keeps working and can be removed; a page already live with a premium design keeps it.
- Music is on every plan (the data model lists no music limit; my call, see Rulings).

## Review Focus

- An unknown or empty `planId` in the database behaves as Free, never as unlimited.
- A Free page that is already live with 3 functions (made while the switch was on) can still be edited and saved; only going live or publishing again is refused, with words that say how to fix it.
- Removing a password always works on Free.
- A helper (not the owner) sees the same limits as the owner of the account the page belongs to, not the limits of their own account.
- Turning `beta_unlimited` on again lifts every limit at once, the two new ones included.

---

### Task 1: The table

**Files:**
- Modify: `packages/content/src/limits.ts`
- Test: `packages/content/test/limits.test.ts` (add to it if it exists)

**Interfaces:**
- Produces:
  ```ts
  export type PlanId = 'free' | 'plus' | 'pro'
  export interface PlanLimits {
    livePages: number | null      // null = no limit
    functions: number | null
    replies: number | null
    openDays: number | null
    helpers: number | null
    premiumDesigns: boolean
    ownDomain: boolean
    passwordPage: boolean
    album: boolean
    badge: boolean
  }
  export const PLAN_LIMITS: Record<PlanId, PlanLimits>
  export function isPlanId(v: unknown): v is PlanId
  /** The limits for a plan. Anything that is not a plan we know is Free. `limitsOff` (the beta switch) lifts every limit; the badge still follows the plan. */
  export function planLimits(planId: string | null | undefined, limitsOff?: boolean): PlanLimits
  ```
  `FREE_REPLY_LIMIT` and `FREE_OPEN_DAYS` stay exported and are the values the table uses.

- [ ] **Step 1: Failing tests**

```ts
it('holds the limits the website promises', () => {
  expect(PLAN_LIMITS.free).toEqual({ livePages: 1, functions: 2, replies: 50, openDays: 30, helpers: 0,
    premiumDesigns: false, ownDomain: false, passwordPage: false, album: false, badge: true })
  expect(PLAN_LIMITS.plus).toEqual({ livePages: 3, functions: null, replies: null, openDays: null, helpers: 1,
    premiumDesigns: true, ownDomain: true, passwordPage: true, album: false, badge: false })
  expect(PLAN_LIMITS.pro).toEqual({ ...PLAN_LIMITS.plus, livePages: 10, helpers: 5, album: true })
})
it('treats a plan it does not know as Free', () => {
  for (const p of [undefined, null, '', 'business', 'PRO']) expect(planLimits(p)).toEqual(PLAN_LIMITS.free)
})
it('lifts every limit while limits are off, and keeps the badge of the plan', () => {
  expect(planLimits('free', true)).toEqual({ livePages: null, functions: null, replies: null, openDays: null,
    helpers: null, premiumDesigns: true, ownDomain: true, passwordPage: true, album: true, badge: true })
  expect(planLimits('pro', true).badge).toBe(false)
})
```

- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/content test -- limits`; expect FAIL (`PLAN_LIMITS` not exported).
- [ ] **Step 3:** Implement in `limits.ts`.
- [ ] **Step 4:** Run again; expect PASS.
- [ ] **Step 5:** Commit `feat: one table of plan limits`.

### Task 2: The API asks one helper

**Files:**
- Create: `workers/api/src/entitlements.ts`
- Modify: `workers/api/src/album/access.ts`, `workers/api/src/routes/domains.ts`, `workers/api/src/routes/helpers.ts` (drop `HELPER_LIMIT`), `workers/api/src/routes/events.ts` (drop `LIVE_EVENT_LIMIT`, `plusOpenFor` reads the helper), `workers/api/src/routes/public-rsvp.ts`, `workers/api/src/free/days.ts`, `workers/render/src/app.ts` (badge), and any test or app file that imported the dropped constants
- Test: `workers/api/test/entitlements.test.ts`

**Interfaces:**
- Consumes: `planLimits`, `PlanLimits`, `PLAN_LIMITS` (Task 1).
- Produces:
  ```ts
  /** The limits of the account a page belongs to, with the beta switch applied. */
  export async function limitsFor(db: DB, workspaceId: string): Promise<PlanLimits>
  ```
  `plusOpenFor(db, workspaceId)` keeps its name and returns `(await limitsFor(db, workspaceId)).premiumDesigns`.
  `public-rsvp.ts` uses `planLimits(snapshot.plan, flag).replies` (null = no limit). `free/days.ts` uses `planLimits(planId).openDays`. The page server uses `planLimits(snapshot.plan).badge`.

- [ ] **Step 1: Failing test** (`entitlements.test.ts`, with the API test database helpers the other tests use)

```ts
it('gives the limits of the account’s plan', async () => {          // workspace on 'plus', switch off
  expect(await limitsFor(db, ws)).toEqual(PLAN_LIMITS.plus)
})
it('is Free for an account whose plan we do not know', async () => { // plan_id set to 'business' by SQL
  expect(await limitsFor(db, ws)).toEqual(PLAN_LIMITS.free)
})
it('is Free for an account that does not exist', async () => {
  expect(await limitsFor(db, 'wsp_missing')).toEqual(PLAN_LIMITS.free)
})
it('lifts the limits while the beta switch is on', async () => {
  expect((await limitsFor(db, ws)).livePages).toBeNull()
})
```

- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api test -- entitlements`; expect FAIL (no module).
- [ ] **Step 3:** Implement `limitsFor`, then move each call site to it. No behaviour changes: the existing tests for live pages, premium designs, domains, helpers, the album, replies and Free's 30 days must stay green untouched (only imports of the dropped constants change).
- [ ] **Step 4:** Run `pnpm --filter @linksmyevent/api test` and `pnpm --filter @linksmyevent/render test`; expect PASS. `grep -rn "planId ===\|planId !==\|planId ??" workers/api/src` shows no plan check outside `entitlements.ts` and `free/days.ts`'s snapshot sync.
- [ ] **Step 5:** Commit `refactor: every plan check goes through one helper`.

### Task 3: Free's 2 functions and the password page

**Files:**
- Modify: `workers/api/src/routes/events.ts` (`publishEvent`, `PUT /v1/events/:id/password`, `eventView`)
- Modify: `apps/app/src/routes/PageSettings.tsx`, `apps/app/src/routes/EditSection.tsx`, the event type in `apps/app/src` that mirrors `eventView`
- Test: `workers/api/test/plan-limits.test.ts`

**Interfaces:**
- Consumes: `limitsFor` (Task 2).
- Produces: `eventView` gains `limits: { functions: number | null; passwordPage: boolean }`.
- Errors (exact words):
  - publish with more functions than the plan allows: `403`, code `limit_reached`, "Free pages have 2 functions. Remove one, or choose Plus to keep them all."
  - set a password without the plan: `403`, code `plan`, "A password page comes with Plus and Pro."

- [ ] **Step 1: Failing tests** (switch off unless said)

```ts
it('refuses to publish a Free page with 3 functions', ...)            // 403 limit_reached, page stays draft
it('publishes a Free page with 2 functions', ...)                      // 200
it('publishes a Plus page with 5 functions', ...)                      // 200
it('still saves the draft of a live Free page that has 3 functions', ...) // PUT content 200; publish again 403
it('publishes 3 functions on Free while the beta switch is on', ...)   // 200
it('refuses a password on Free', ...)                                  // 403 plan; hasPassword stays false
it('sets a password on Plus', ...)                                     // 200, hasPassword true
it('lets Free remove a password it already has', ...)                  // set while on Plus, plan back to free, PUT null → 200
it('tells the account its limits', ...)  // Free: { functions: 2, passwordPage: false }; a helper of a Plus account sees { functions: null, passwordPage: true }
```

- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api test -- plan-limits`; expect FAIL on each new rule.
- [ ] **Step 3:** Implement. In `publishEvent` the function check sits right after `publishProblems`, before the live-page check.
- [ ] **Step 4:** Run the API tests; expect PASS. Fix any older test that published 3 functions on Free with the switch off by turning the switch on in that test's setup only if it was not about limits.
- [ ] **Step 5:** Account: Page settings shows the password row locked with "Comes with Plus and Pro" and a link to `/pricing` when `limits.passwordPage` is false and no password is set (with one set, it shows only Remove). The functions editor shows, when `limits.functions` is a number and the draft has more, one line: "Free pages have 2 functions. Remove one, or choose Plus to keep them all." Real `<a>`, 44 px targets. Check both at 375 px with the app's UI check script.
- [ ] **Step 6:** Commit `feat: Free's 2 functions and the password page are checked on the server`.

### Task 4: Docs

- [ ] `docs/02-data-model.md`: the limits table names `packages/content/src/limits.ts` and `workers/api/src/entitlements.ts`, and gains the album row. Roadmap Part 9 step 1 and `docs/status.md`: done, with what is left (Built for you is paid at checkout: joins the payments plan).
- [ ] Run `pnpm exec prettier --write .` and `pnpm verify`; expect all green.
- [ ] Commit `docs: plan limits in one place`.
