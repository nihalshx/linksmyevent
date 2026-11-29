# Céleste mailbox and calendar menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Céleste, "Add to calendar" opens a Google / Apple / Outlook list, and the reply card comes out of the mailbox when the guest taps it.

**Architecture:** Template-only change in `templates/celeste/` (markup, CSS, the design's own `script.js`). The calendar list is a `<details>` partial used by the countdown and every function. The mailbox is a real button; the card is closed only when JavaScript runs and motion is allowed. Tests render Céleste with `renderLocal` (markup) and drive it in Chromium through `startPreview` (behaviour).

**Tech Stack:** LiquidJS template, CSS, Web Animations in `script.js`, Vitest, playwright-core.

**Spec:** `docs/superpowers/specs/2026-11-29-celeste-mailbox-calendar-design.md`

## Global Constraints

- No change to the content schema, the API, the renderer or other designs.
- Without JavaScript or with reduced motion, the reply card is open and the tap controls are hidden.
- Real `<button>`s with `aria-expanded`; touch targets at least 44 px.
- All ten checks pass (`CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check templates/celeste`); Lighthouse performance ≥ 85.
- Words: "Tap to open", "Reply now", "Add to calendar", "Calendar", "Google Calendar", "Apple Calendar", "Outlook".

## Review Focus

1. **A guest who opens the reminder link ending in `#rsvp`** → the card is already open and in view. Test: Task 2 `opens the card when the link ends in #rsvp`.
2. **A guest with reduced motion** → the card is open, no "Tap to open" or "Reply now". Test: Task 2 `shows the card open with reduced motion`.
3. **A guest without JavaScript** → the card is open; calendar lists still open (native `<details>`). Test: Task 2 `shows the card open without JavaScript`.
4. **Five functions on a 360 px phone with a calendar list open** → no sideways scroll. Test: Task 1 `opens one calendar list at a time` measures `scrollWidth` at 360 px.
5. **Sending a reply after opening the card** → page.js still handles the form (status text appears). Test: Task 2 `opens the card from the mailbox` submits and sees the preview status.

---

### Task 1: Calendar list (Google, Apple, Outlook)

**Files:**
- Create: `templates/celeste/sections/_calendar.liquid`
- Modify: `templates/celeste/sections/countdown.liquid:22`, `templates/celeste/sections/functions.liquid:27`, `templates/celeste/styles.css`, `templates/celeste/script.js`
- Modify: `packages/template-kit/src/check/browser.ts` (export `launch` as `launchBrowser(port?: number)`)
- Test: `packages/template-kit/test/celeste.test.ts`

**Interfaces:**
- Produces: partial `{% render 'sections/_calendar', fn: fn, label: 'Calendar', small: true, content: content %}` → `<details class="cal">` with `<summary class="btn btn-soft[ btn-sm]">label</summary>` and three links: Google (`fn | gcal_url`, new tab), Apple and Outlook (`fn | ics_url`, `download`).
- Produces: `launchBrowser(port?: number): Promise<Browser | null>` from `packages/template-kit/src/check/browser.ts`; and a test helper `celeste(page options)` local to the test file that starts `startPreview('templates/celeste', 0, { quiet: true })` and opens `/render?sample=wedding-5-functions.json`.

- [ ] **Step 1: Failing tests** in `celeste.test.ts`:
  - `offers Google, Apple and Outlook for the date and every function` (renderLocal with `wedding-5-functions.json`): 6 `details.cal` (1 countdown + 5 functions); each has links named exactly Google Calendar / Apple Calendar / Outlook; Google href starts `https://calendar.google.com/calendar/render?`; Apple and Outlook hrefs equal `/_ics/evt_preview/<fn.id>.ics`.
  - `opens one calendar list at a time` (browser, skipped when `launchBrowser()` returns null): open the envelope, click the countdown summary → open; click the first function's summary → countdown closed, function open; press Escape → none open; at 360 px with a list open, `document.documentElement.scrollWidth <= 360`.
- [ ] **Step 2:** `pnpm --filter @linksmyevent/template-kit exec vitest run test/celeste.test.ts` → both FAIL (no `details.cal`).
- [ ] **Step 3:** Partial, CSS (summary without marker, list in normal flow under the button, `.tl-actions .cal[open] { flex-basis: 100% }`), script: one open at a time, close on outside tap and Escape.
- [ ] **Step 4:** Same command → PASS; then the full template-kit suite.
- [ ] **Step 5:** Commit `feat(celeste): Add to calendar offers Google, Apple and Outlook`.

### Task 2: The mailbox opens the reply card

**Files:**
- Modify: `templates/celeste/sections/rsvp.liquid`, `templates/celeste/styles.css`, `templates/celeste/script.js`
- Test: `packages/template-kit/test/celeste.test.ts`
- Docs: `docs/design/templates/celeste.md`

**Interfaces:**
- Consumes: `launchBrowser`, the preview helper (Task 1).
- Produces: markup `.post[data-celeste="post"]` holding the mailbox image, `button.mailbox-hit[aria-expanded][aria-controls="rsvp-card"]` (label "Open the reply card", covers the mailbox), `p.mailbox-tap` "Tap to open", `button.btn.btn-main.post-open` "Reply now", and the card `.lace#rsvp-card[tabindex="-1"]` (no `data-anim`). `.post.is-open` = card shown.

- [ ] **Step 1: Failing tests** (browser):
  - `keeps the card in the mailbox until the guest taps it`: after the envelope, `#rsvp-card` not visible, "Tap to open" and "Reply now" visible, mailbox button `aria-expanded="false"`.
  - `opens the card from the mailbox`: click the mailbox button → card visible, `aria-expanded="true"`, focus inside `#rsvp-card`, "Tap to open" and "Reply now" hidden; fill "Your name", choose an answer, send → `[data-rsvp-status]` not empty.
  - `opens the card with Reply now`: click "Reply now" → card visible.
  - `opens the card when the link ends in #rsvp`: load `…&x#rsvp` → card visible without a tap.
  - `shows the card open with reduced motion` and `shows the card open without JavaScript`: card visible, "Tap to open" and "Reply now" not visible.
- [ ] **Step 2:** Run the test file → the five new tests FAIL.
- [ ] **Step 3:** Markup, CSS (closed state only under `.cel-js` and `prefers-reduced-motion: no-preference`, never with `[data-reduced-motion='true']`), script (shake the mailbox, slide the card up out of it, `aria-expanded`, focus the card, `scrollIntoView`; open on `#rsvp` at load and on `hashchange`; open at once under reduced motion).
- [ ] **Step 4:** Test file → PASS; template-kit suite → PASS; `CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check templates/celeste` → all ten pass.
- [ ] **Step 5:** Look at 390 px (closed, opening, open) and update `docs/design/templates/celeste.md` (mailbox and calendar). Commit `feat(celeste): the reply card comes out of the mailbox`; push; refresh the sample link.
