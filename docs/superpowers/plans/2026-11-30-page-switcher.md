# Page Switcher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Couples with two or more pages switch between them from a pill (phone) or the sidebar badge (computer).

**Architecture:** A small store for the remembered page (`useSyncExternalStore`), one `PageSwitcher` component used by `Shell` (pill above every screen on phones, badge button on computers) and by More.

**Tech Stack:** React, TanStack Query, React Router, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-page-switcher-design.md`

## Global Constraints

- Shown only with two or more pages. Words: "Your pages", "Make another page", "Now on <title>", status words Live, Draft, Offline, Memory page, Taken down.
- Pills and buttons at least 44 px tall; real `<button>`s; the current page marked with `aria-current="true"`.
- No API or schema change.
- Commits end with the session's Co-Authored-By and Claude-Session lines.

## Review Focus

1. A remembered page that no longer exists in the list (taken away, or another browser) must fall back to the newest page, never a blank screen. Test in Task 1 (localStorage set to a stale id).
2. Switching while on Guests must show the other page's guests at once, not stale ones. Test in Task 1.

---

### Task 1: The switcher

**Files:**
- Modify: `apps/app/src/lib/queries.ts` (`rememberEvent` notifies; `useCurrentEventId` reads through `useSyncExternalStore`)
- Create: `apps/app/src/components/PageSwitcher.tsx` (`PagePill`, `SidebarPageButton`, `PagesSheet`)
- Modify: `apps/app/src/components/Shell.tsx`, `apps/app/src/routes/More.tsx`, `apps/app/src/styles/app.css`
- Create: `e2e/page-switcher.mjs`; Modify: root `package.json` (`"e2e:pages"`)
- Modify: `docs/status.md`, `docs/04-design-system.md`, `docs/phase-2-launch.md`

**Interfaces:**
- Produces: `rememberEvent(id: string): void` (writes and notifies); `useRememberedEvent(): string | null`; `<PagesSheet open onClose />`; `<PagePill />` (phones, 2+ pages); `<SidebarPageButton />` (wraps `EventBadge`).

- [ ] **Step 1: Write the failing e2e** `e2e/page-switcher.mjs` (sign in and setup as `e2e/guest-import.mjs`): one page → no `.page-pill`; More → "Make another page" → setup an Engagement → ready; the pill reads the engagement title; add guest "Ravi" on Guests; pill → "Your pages" lists both with the engagement `aria-current="true"` → pick the wedding → Home, toast "Now on …wedding"; Guests has no Ravi; switch back → Ravi listed; a stale `lme:event` in localStorage opens the newest page; at 1280 × 800 the sidebar badge opens the same sheet; `checkLook` on the sheet. Run: `node e2e/with-stack.mjs node e2e/page-switcher.mjs` → FAIL (no pill).
- [ ] **Step 2: Implement** as the Interfaces say; the pill is hidden at ≥ 1024 px (the sidebar shows the badge); switching = `rememberEvent(id)`, `navigate('/')`, toast.
- [ ] **Step 3: Run until it passes**, then `pnpm --filter @linksmyevent/app typecheck && pnpm --filter @linksmyevent/app build`, then the couple flow (`node e2e/with-stack.mjs node e2e/couple-flow.mjs`).
- [ ] **Step 4: Docs** (status: 2.13 done, next 2.9; design system: the switcher; phase-2: 2.13 done) **and commit, push.**
