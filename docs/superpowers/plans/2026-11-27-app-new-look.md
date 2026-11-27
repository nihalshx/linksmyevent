# Phase B: New look for sign-in, the couple app and admin — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The couple app (sign-in, setup, Home, Guests, My page, Photos, Share, More) and admin wear the approved new look on phone and computer, with no new features and nothing slower.

**Architecture:** One set of tokens, fonts and base components in `packages/ui` carries the new look into the app and admin; each app screen then changes its markup and CSS to match its canvas board; sign-in gets pre-rendered art (dotted hand, two real phones) as small WebP files. A shared Playwright look check (`e2e/lib/look.mjs`) runs inside the existing couple and admin end-to-end flows, so every screen is checked with real data.

**Tech Stack:** React 19 + Vite + React Router + TanStack Query (unchanged), `packages/ui` CSS, Playwright for checks, Vitest for `packages/ui`. No new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-11-27-new-look-design.md` (build order steps 2, 3, 5); roadmap `docs/superpowers/plans/2026-11-27-launch-roadmap.md` (Phase B). Screens: `docs/design/canvas/*.dc.html` (open in Chromium; see its README).

## Global Constraints

- Tokens (spec table): ink `#231815`, muted `#5F534D`, primary `#C2410C` hover `#A93A0A`, accent `#FF8A3D`, logo gradient `#FF9A2E → #FF6600 → #E04500`; peach `#FCE6CC`, sky `#D7ECF0`, mint `#DDF0E3`, lilac `#EAE2FA`, section `#FFF1E6`, mint section `#F4F9F5`; surface `#FBF8F5` / `#F4EEE9`, lines `#F0E6DF`, white `#FFFFFF`. Status: coming `#DDF0E3` on `#1F5A37`, waiting `#FFF0D1` on `#7A4A00`, not coming `#F7E3E3` on `#8A2B2B`. WhatsApp button `#107C41` (hover `#0C6A37`), from the boards.
- Font: Inter Tight 400–800 for everything. Cormorant Garamond only inside wedding templates and their small previews (design picker), never in app chrome.
- Shape: buttons and chips are pills (999 px), 44–58 px tall, weight 600; cards 22–30 px radius; touch targets ≥ 44 px. Headings weight 500, letter-spacing −0.04 to −0.045 em.
- Light theme only. Motion: CSS only in the apps; all of it off under `prefers-reduced-motion: reduce`.
- No new features (spec non-goal). Canvas pieces from later phases (plan card, co-editors, own domain, page password, language, guest import, photo albums per function, "Latest replies" times) are left out; no sample data is ever shown as real.
- No "beta" wording anywhere in the app or admin UI.
- Plain words (golden rule 8). Contrast 4.5:1 for text. Real `<button>`, `<a>`, `<label>`.
- App first-screen JS under 200 KB gzip (`docs/06-seo-performance.md`; 122 KB today). Sign-in art: phones WebP ≤ 120 KB, loaded only at ≥ 1024 px; hand WebP ≤ 40 KB.
- Admin: restyle through tokens plus spot fixes only; the ink sidebar stays (staff must always know they are in admin).

## Review Focus

1. **Long names and long links at 320 px** (e.g. "Anjali Krishnamoorthy & Vishnuvardhan Nair", a 30-character slug) → text wraps, no sideways scroll, buttons stay inside the screen. Test: Task 8 renames the couple to long names and runs the sideways check at 320 px on Home, My page, Share and More.
2. **Reduced motion** → no animation runs anywhere in the app (screen rise, sheets, sign-in art). Test: `checkLook` with `reducedMotion: 'reduce'` asserts `document.getAnimations()` has nothing running 1 s after load (Task 1 helper, used on sign-in in Task 2 and every screen in Task 8).
3. **Keyboard users** → sign-in buttons, tab bar, sidebar, sheet and toggles reachable with Tab, visible focus ring (outline not `none`), Escape closes the add-guest sheet. Test: Task 2 (sign-in), Task 5 (sheet Escape), Task 6 (toggles).
4. **Phones on slow networks** → the sign-in phone art is never downloaded below 1024 px. Test: Task 2 records requests at 390 px and asserts none ends in `/signin/phones.webp`.
5. **Admin readability** → no admin text below 4.5:1 contrast after the restyle. Test: Task 7 runs `checkContrast` on every admin screen in `e2e/admin-flow.mjs`.

## Running the end-to-end checks

`node e2e/with-stack.mjs <command…>` (Task 1) runs `pnpm dev:data`, starts the API (8787), render (8788), app (5173) and admin (5174) dev servers with the API log in `.wrangler/e2e-api.log`, waits for all four ports, runs the command with `API_LOG` set, stops the servers and exits with the command's code. Every task's test command below uses it.

---

### Task 1: Shared tokens, fonts, logo and the look check

**Files:**
- Modify: `packages/ui/tokens.css`, `packages/ui/base.css`, `packages/ui/src/Icon.tsx` (move `Logo` out), `packages/ui/src/index.ts`, `apps/site/src/styles/global.css` (drop the overrides now in tokens.css), `apps/app/index.html`, `apps/admin/index.html`, `apps/app/package.json` + `apps/admin/package.json` (`fonts` script), `apps/app/src/styles/app.css` (hard-coded colours → tokens), `e2e/couple-flow.mjs`, `package.json` (`e2e:stack`)
- Create: `packages/ui/src/Logo.tsx`, `packages/ui/test/tokens.test.ts`, `e2e/lib/look.mjs`, `e2e/with-stack.mjs`, `apps/app/public/fonts/inter-tight-latin-wght-normal.woff2`, same in `apps/admin/public/fonts/`
- Delete: `apps/*/public/fonts/plus-jakarta-sans-latin-var.woff2`

**Interfaces:**
- Produces tokens (CSS custom properties on `:root`, used by every later task): `--font-sans`, `--ink`, `--muted`, `--primary`, `--primary-hover`, `--primary-dark` (= hover, kept for old call sites), `--accent`, `--peach`, `--sky`, `--mint`, `--lilac`, `--section`, `--mint-section`, `--surface`, `--surface-2`, `--line`, `--line-strong` (`#E4D9D3`), `--white`, `--whatsapp` (`#107C41`), `--whatsapp-hover` (`#0C6A37`), `--coming-bg/--coming-ink`, `--waiting-bg/--waiting-ink`, `--no-bg/--no-ink`, `--radius-btn: 999px`, `--radius-card: 24px`, `--radius-pill`, `--shadow-float`, the type scale and `--ease-out`. Old names still used by apps (`--mint-accent`, `--warn-*`, `--danger-*`) are mapped to the new palette in tokens.css, not left undefined.
- Produces `Logo({ size?: number; label?: string }): JSX.Element` from `@linksmyevent/ui` — the hand-drawn "me" mark (paths and gradient from `apps/site/src/components/Logo.astro`), `size` = height in px (default 32), `aria-hidden` unless `label` is given.
- Produces base classes: `.btn` (pill, min-height 52 px, weight 600), `.btn-primary`, `.btn-dark` (ink), `.btn-secondary` (surface-2), `.btn-whatsapp`, `.btn-sm` (44 px), `.btn-lg` (56 px), `.btn-block`; `.card` (white, 1 px `--line`, radius 24 px); `.pill` + `.pill-coming|.pill-waiting|.pill-no|.pill-draft`; `.chip` (pill, 44 px).
- Produces `e2e/lib/look.mjs`:
  - `checkLook(page, where: string, opts?: { width?: number }): Promise<string[]>` — problems found: body font not Inter Tight; any element whose computed font-family starts with "Plus Jakarta"; a visible `.btn-primary` whose background is not `rgb(194, 65, 12)` or whose border-radius is under 22 px; sideways scroll (`scrollWidth > innerWidth`); a visible `button`, `a.btn`, `[role=tab]` or `input` under 44 px tall (inline text links inside `p` are skipped); the word "beta" (case-insensitive) in `body.innerText`. Each problem is prefixed with `where`.
  - `checkContrast(page, where): Promise<string[]>` — every visible text node's colour against its nearest opaque background (walking up the tree), ratio < 4.5 is a problem (≥ 24 px or ≥ 18.66 px bold: < 3).
  - `checkStill(page, where): Promise<string[]>` — under reduced motion, `document.getAnimations().filter(a => a.playState === 'running')` must be empty.
- Produces `e2e/with-stack.mjs` as described in "Running the end-to-end checks".

- [ ] **Step 1: Write the failing unit test** `packages/ui/test/tokens.test.ts` (reads the CSS files as text):
  - `uses the new colours`: tokens.css contains `--ink: #231815`, `--muted: #5f534d`, `--primary: #c2410c`, `--primary-hover: #a93a0a`, `--surface: #fbf8f5`, `--line: #f0e6df`, `--whatsapp: #107c41`, `--coming-ink: #1f5a37`, `--waiting-ink: #7a4a00`, `--no-ink: #8a2b2b` (compare lower-case).
  - `pill buttons`: tokens.css contains `--radius-btn: 999px`.
  - `Inter Tight only`: `--font-sans` value starts with `'Inter Tight'`; neither tokens.css nor base.css contains `Jakarta`.
  - `every var() in base.css is defined in tokens.css` (regex both files).
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/ui test` → FAIL (old green tokens).
- [ ] **Step 3: Write `e2e/lib/look.mjs` and `e2e/with-stack.mjs`, and call the checks in the flows:** in `couple-flow.mjs` call `checkLook` after sign-in, each setup step, Home, Guests, Photos, My page, Share and each desktop page, and `checkContrast` on Home, Guests and My page. Push problems through `fail()`. (Admin gets its checks in Task 7.)
- [ ] **Step 4: Run** `node e2e/with-stack.mjs node e2e/couple-flow.mjs` → FAIL with "body font is not Inter Tight" and "primary button is rgb(14, 122, 85)".
- [ ] **Step 5: Implement** tokens.css (values above), base.css (Inter Tight `@font-face` from `/fonts/inter-tight-latin-wght-normal.woff2` with the size-matched fallback copied from the site; headings 500 / −0.04 em; buttons, cards, pills, chips as in Interfaces; focus ring `3px solid var(--ink)`, offset 2 px), `Logo.tsx`, fonts copied from `apps/site/node_modules/@fontsource-variable/inter-tight/files/` by each app's `fonts` script, `index.html` preload of the new font and `theme-color` `#FBF8F5` (admin keeps `#231815` for its ink sidebar). Remove the site's duplicated `:root` overrides so the site reads the same tokens; keep its type-scale overrides.
- [ ] **Step 6: Run** `pnpm --filter @linksmyevent/ui test` → PASS; `node e2e/with-stack.mjs node e2e/couple-flow.mjs` → "Couple flow passed" with the look and contrast checks on every screen (fix any touch target or contrast problem the new base styles leave in old screens here, with the smallest CSS change); site `pnpm test && pnpm build && node scripts/check-site.mjs && node scripts/check-ui.mjs` (in `apps/site`) → still pass.
- [ ] **Step 7: Commit** `feat(ui): new-look tokens, Inter Tight, me logo and a look check for the apps`.

### Task 2: Sign-in and code screens

**Files:**
- Modify: `apps/app/src/routes/SignIn.tsx`, `apps/app/src/routes/SignInCode.tsx`, `apps/app/src/styles/app.css` (auth section), `e2e/couple-flow.mjs` (sign-in steps), `e2e/signup-link.mjs` (still passes)
- Create: `apps/app/src/components/SignInArt.tsx`, `apps/app/scripts/make-signin-art.cjs`, `apps/app/public/signin/phones.webp`, `apps/app/public/signin/hand.webp`, `apps/app/art/hand-dots.svg` (source, from `docs/design/canvas/assets/`)

**Interfaces:**
- Consumes: `Logo` (Task 1), tokens, `.btn-dark`, `.btn-secondary`, `.btn-primary`.
- Produces: `SignInArt(): JSX.Element` — the right panel at ≥ 1024 px (laurel heading "Your first page is free", sub "Upgrade only when you need more", phones art, hand art, stats row) and only the hand + stats row below 1024 px.
- Screen copy (exact, from `SignIn.dc.html`): h1 "Every celebration, one beautiful link"; sub "Sign in, or create your page for free. No password to remember."; buttons "Continue with Google", "Continue with email"; terms line "By continuing, you agree to our Terms and Privacy Policy." (links to `https://linksmyevent.com/terms` and `/privacy`); email step h1 "What’s your email?", sub "We’ll send you a 6-digit code. No password needed.", button "Send me a code", note "New here? The same code creates your account. Nothing to fill in twice."; code screen h1 "Check your email", "Type the 6-digit code we sent to {email}.", button "Sign in", "Didn’t get it?" + resend; footer "Need help? hello@linksmyevent.com"; stats "5 min to set up", "1 link for every function", "0 apps for guests".

- [ ] **Step 1: Write the failing checks** in `couple-flow.mjs` sign-in section (replace the old fill/click):
  ```js
  await page.goto(APP)
  await page.waitForURL(/\/signin/)
  if (!(await page.getByRole('heading', { name: 'Every celebration, one beautiful link' }).isVisible())) fail('sign-in heading')
  await page.keyboard.press('Tab') // first stop is "Continue with Google"
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)
  if (ring === 'none') fail('sign-in: no focus ring')
  await page.click('text=Continue with email')
  await page.fill('input[type=email]', email)
  await page.click('text=Send me a code')
  await page.waitForURL(/\/signin\/code/)
  ```
  And a separate block at the top of the run: a fresh 390×844 page records requests on `/signin` and fails if any URL ends with `/signin/phones.webp`; a 1440×900 page asserts the phones and hand images are loaded (`naturalWidth > 0`) and `checkStill` under reduced motion passes.
- [ ] **Step 2: Run** `node e2e/with-stack.mjs node e2e/couple-flow.mjs` → FAIL at "sign-in heading".
- [ ] **Step 3: Generate the art** with `make-signin-art.cjs` (Playwright, like `apps/site/scripts/make-images.cjs`): phones = the Ivory and Marigold covers (`apps/site/src/components/covers/*.html`) in the `tilt-left` and `tilt-right` frames (`apps/site/src/content/phones.ts`), composed as on the board, screenshot with a transparent background at 2×, then encoded to WebP in the page with `canvas.toBlob(…, 'image/webp', 0.82)`; hand = `art/hand-dots.svg` at the board's size × 2, same encoding. Expected: sizes within the Global Constraints budgets (print them).
- [ ] **Step 4: Implement** the screens: a two-column layout at ≥ 1024 px inside a 24 px-inset rounded white frame (as the board), form column centred (max 372 px); "Continue with email" reveals the email step in place (state in the component; `?next`, `?design`, `?plan` kept on every navigation); the code screen keeps one real `<input autocomplete="one-time-code" inputmode="numeric">` (paste and autofill work) styled as six boxes with letter-spacing. Phones art in a `<picture>` whose only `<source media="(min-width: 1024px)">` points at `phones.webp` and whose `<img>` fallback is a 1×1 transparent GIF data URI. Hand floats (CSS, 6 s) only without reduced motion. Turnstile stays where it is.
- [ ] **Step 5: Run** `node e2e/with-stack.mjs node e2e/couple-flow.mjs` → sign-in section passes; `node e2e/signup-link.mjs` against `vite preview` → PASS.
- [ ] **Step 6: Commit** `feat(app): new sign-in with the dotted hand and real phones`.

### Task 3: App shell and Home (phone and computer)

**Files:**
- Modify: `apps/app/src/components/Shell.tsx`, `apps/app/src/routes/Home.tsx`, `apps/app/src/styles/app.css` (shell, home), `e2e/couple-flow.mjs` (Home and desktop sections)
- Create: `apps/app/src/components/EventBadge.tsx`

**Interfaces:**
- Consumes: tokens and base classes (Task 1), `Logo`.
- Produces: `EventBadge({ names: string; occasion: string; date?: string }): JSX.Element` — initials tile (peach, e.g. "A&V") + names + "Wedding, 7 May" (used by the desktop sidebar).
- Shell: phone (< 1024 px) bottom tab bar Home, Guests, My page, Photos, More (white 95 % + blur, top line `--line`, active tab `--primary`, 84 px incl. safe area). Computer (≥ 1024 px) left sidebar 248 px: `Logo` (32 px), `EventBadge`, links Home, Guests, My page, Photos, Share (`/share`), Settings (`/more`); active link on `--section` with `--primary` text. No plan card (Phase D).
- Home (board `AppHome` / `AppHomeDesktop`), real data only: "Hello, {first name}" + h1 "Your {occasion} page"; link card (`--section` background, "Live" pill or the existing not-live state, link, "Share on WhatsApp" + "Copy"); Replies card (big coming number, coming/waiting/not-coming bar and counts; on computer three tinted tiles); a lilac "{n} people haven’t replied" card with "Remind them" (→ `/guests`) only when n > 0; Functions card with days to go and coming per function; "Finish your page" checklist with progress bar (the existing to-do items). Notes from guests stay, restyled. Computer: two columns (main 1fr, side 408 px), header actions "Preview page" + "Share".

- [ ] **Step 1: Write the failing checks** in the Home section of `couple-flow.mjs`: link card background `rgb(255, 241, 230)`; the "Share on WhatsApp" button background `rgb(16, 124, 65)`; heading "Your wedding page"; at 390 px the tab bar is visible, `position: fixed`, has 5 links, and the sidebar is hidden; at 1440 px the sidebar is visible with links named "Share" and "Settings", and the tab bar is hidden.
- [ ] **Step 2: Run** the couple flow → FAIL at the link card background.
- [ ] **Step 3: Implement** Shell, `EventBadge` and Home as in Interfaces; layout from the boards (spacing, radii, type sizes read from the board CSS).
- [ ] **Step 4: Run** the couple flow → Home and desktop checks pass; `checkLook` and `checkContrast` on Home report nothing.
- [ ] **Step 5: Commit** `feat(app): new shell and Home on phone and computer`.

### Task 4: Setup flow and "Your page is ready"

**Files:**
- Modify: `apps/app/src/routes/setup/Setup.tsx`, `apps/app/src/components/DesignPicker.tsx` (frame only; design previews keep their own fonts), `apps/app/src/components/FunctionSheet.tsx`, `apps/app/src/components/Feedback.tsx` (comment wording), `apps/app/src/styles/app.css` (setup), `e2e/couple-flow.mjs` (setup section)
- Create: `apps/app/public/brand/me-logo-toplight-draw-once.svg` (owner's file, copied from `docs/design/canvas/assets/`)

**Interfaces:**
- Consumes: tokens, base classes, `Logo`.
- Board `AppSetup`: top row = progress bar (active segment `--primary`, others `--line`) + "{n} of 5"; h1 per step ("What are you celebrating?" …); occasion step = 2-column grid of cards (icon tile tinted per occasion, label), selected card has a 2 px `--primary` border and `--section` background, each a `<button aria-pressed>`; full-width primary "Next"/"Continue" button at the bottom. Ready screen: the draw-once logo (lazy, 120 px wide, static under reduced motion), "Your page is ready" (no Cormorant accent), link card, WhatsApp share, existing feedback card restyled.

- [ ] **Step 1: Write the failing checks** in the setup section: on the first step the text "1 of 5" is visible and the Wedding card has `aria-pressed="true"` after a click with border colour `rgb(194, 65, 12)`; on the ready screen the heading "Your page is ready" contains no element with Cormorant font and the logo `<img>` has `loading="lazy"`.
- [ ] **Step 2: Run** the couple flow → FAIL at "1 of 5".
- [ ] **Step 3: Implement** the setup look as in Interfaces (the step order and fields stay as they are).
- [ ] **Step 4: Run** the couple flow → setup checks pass, `checkLook` on every step reports nothing.
- [ ] **Step 5: Commit** `feat(app): new look for setup and the ready screen`.

### Task 5: Guests and the add-guest sheet

**Files:**
- Modify: `apps/app/src/routes/Guests.tsx`, `packages/ui/src/Sheet.tsx` (look only), `apps/app/src/styles/app.css` (guests, sheet), `e2e/couple-flow.mjs` (guests section)

**Interfaces:**
- Consumes: tokens, `.pill-*`, `.chip`.
- Board `AppGuests`: h1 "Guests" + "{people} people in {families} families"; search field (white, 52 px, radius 18); filter chips All / Coming / Waiting / Not coming with counts (`[role=radio]` or real radios, ink when selected); one white list card, rows = initials avatar (tinted by the first letter), name, "{group}, {n} people", status pill; floating "+ Add guest" primary button above the tab bar on phone (in the header on computer). Headcount, "New from the page" and "Remind on WhatsApp" stay, restyled (remind card lilac as on Home). The sheet: white, radius 28 px top corners, handle bar, title, Escape and the close button both close it and return focus to "Add guest". No Import button (no import feature yet).

- [ ] **Step 1: Write the failing checks**: the status pill for the guest who replied has background `rgb(221, 240, 227)` and colour `rgb(31, 90, 55)`; at 390 px the "Add guest" button is `position: fixed`; opening the sheet then pressing Escape closes it and `document.activeElement` is the "Add guest" button.
- [ ] **Step 2: Run** the couple flow → FAIL at the pill colour.
- [ ] **Step 3: Implement** as in Interfaces.
- [ ] **Step 4: Run** the couple flow → guests checks pass, `checkLook` + `checkContrast` report nothing.
- [ ] **Step 5: Commit** `feat(app): new look for guests and the add-guest sheet`.

### Task 6: My page and the section editor (phone and computer)

**Files:**
- Modify: `apps/app/src/routes/MyPage.tsx`, `apps/app/src/routes/EditSection.tsx`, `apps/app/src/components/Preview.tsx`, `apps/app/src/styles/app.css` (editor), `e2e/couple-flow.mjs` (my page section)
- Create: `apps/app/src/components/SectionList.tsx` (extracted from MyPage)

**Interfaces:**
- Produces: `SectionList({ compact?: boolean }): JSX.Element` — the sections rows (drag handle, tinted icon tile with a count or icon, name, one-line status, toggle); `compact` = the computer editor's left column (name + On/Off pill, current section highlighted).
- Board `AppMyPage` (phone): h1 "My page" + "Preview" (surface pill); design card (mini page preview in a CSS phone, "Design", design name, "Change design"); "Sections" + "Turn a section off to hide it. Drag to change the order."; toggles are real checkboxes (`role="switch"`), 44 px hit area, on = `#2E9C5E`.
- Board `AppEditorDesktop` (≥ 1180 px, route `/page/:section`): three columns — `SectionList compact` + "Change design"; editor ("Editing" + section name, "All changes published" / "Publish changes"); live preview on `--surface-2` with the page in a CSS phone. Below 1180 px the editor stays a single column as today.

- [ ] **Step 1: Write the failing checks**: at 390 px every section toggle has `role="switch"` and a 44 px tall clickable box, Tab reaches one with a visible focus ring; at 1440 px on `/page/cover` the section list, the editor form and the preview are all visible side by side (their bounding boxes do not overlap and share a top within 120 px).
- [ ] **Step 2: Run** the couple flow → FAIL at `role="switch"`.
- [ ] **Step 3: Implement** as in Interfaces.
- [ ] **Step 4: Run** the couple flow → my page checks pass; the edit, preview and publish steps still pass.
- [ ] **Step 5: Commit** `feat(app): new look for My page and the computer editor`.

### Task 7: Photos, Share and QR, More, and admin

**Files:**
- Modify: `apps/app/src/routes/Photos.tsx`, `Share.tsx`, `More.tsx`, `apps/app/src/styles/app.css`; `apps/admin/src/components/Shell.tsx`, `apps/admin/src/routes/Overview.tsx` (drop the Cormorant accent), `apps/admin/src/routes/Feedback.tsx` (copy without "beta"), `apps/admin/src/lib/types.ts` (comment), `apps/admin/src/styles/admin.css` (hard-coded colours → tokens); `e2e/couple-flow.mjs`, `e2e/admin-flow.mjs`

**Interfaces:**
- Boards `AppPhotos`, `AppShare`, `AppMore`, real data only:
  - Photos: h1 + "Only you and your co-editors can add photos. Guests can look, not upload."; storage card (existing usage numbers and bar, accent `#FF6A1A` bar); full-width "+ Add photos" primary; 3-column grid, radius 18 px, "Cover" badge on the cover photo; existing move/delete/cover buttons stay (44 px).
  - Share: back button (44 px round, white); h1 "Share your page"; link card (`--section`) with "Copy link" (white) + "WhatsApp"; "Message" card with the message in a mint bubble; "QR card for print" card (names, QR on white, link) with "Download PDF" (dark, the existing A6 card) and "Download image" (the existing PNG).
  - More: account card (initial, name, email); white list groups with tinted icon tiles and chevrons for the existing rows only; "Sign out" surface pill; "Delete my page and data" text link in `#8A2B2B` if it exists today.
  - Admin: Inter Tight, `Logo` in the ink sidebar, new tokens everywhere, no Cormorant, Feedback intro "What couples tell us after their page goes live: a one-tap rating and notes …" (no "beta").

- [ ] **Step 1: Write the failing checks**: Photos grid items have border-radius ≥ 16 px and the cover has a visible "Cover" badge; Share shows buttons named "Download PDF" and "Download image" and the PDF download still starts with `%PDF-1.4`; More shows "Sign out" as a pill (radius ≥ 22 px); in `admin-flow.mjs` call `checkLook` + `checkContrast` on every screen it visits and assert the sidebar contains the me-mark SVG (`svg path[fill^="url("]`).
- [ ] **Step 2: Run** `node e2e/with-stack.mjs node e2e/couple-flow.mjs` and `node e2e/with-stack.mjs node e2e/admin-flow.mjs` → FAIL (old download labels; admin fonts and logo).
- [ ] **Step 3: Implement** as in Interfaces.
- [ ] **Step 4: Run** both flows → PASS with no look or contrast problems.
- [ ] **Step 5: Commit** `feat(app,admin): new look for photos, share, more and admin`.

### Task 8: Full verification, then merge for staging

**Files:**
- Modify: `e2e/couple-flow.mjs` (final passes), `README.md` (how to run `e2e:stack`), `docs/04-design-system.md` (apps section: shell, sign-in, status pills)

- [ ] **Step 1: Add the final passes** to the end of `couple-flow.mjs`: rename the couple in My page → Cover to "Anjali Krishnamoorthy" and "Vishnuvardhan Nair", publish, then at 320×700 run the sideways check on `/`, `/page`, `/share`, `/more`; at 390×844 with `reducedMotion: 'reduce'` run `checkStill` on every tab.
- [ ] **Step 2: Run everything:** `pnpm -r test`, `pnpm lint`, `pnpm typecheck`, `node e2e/with-stack.mjs node e2e/couple-flow.mjs`, `node e2e/with-stack.mjs node e2e/admin-flow.mjs`, `node e2e/signup-link.mjs` (against `vite preview`), app build with first-screen JS gzip printed (< 200 KB), and the site checks (`apps/site`: test, build, check-site, check-ui) → all pass.
- [ ] **Step 3: Visual check:** screenshots of every app screen at 390 and 1440 px beside the matching board in `docs/design/canvas/`; fix mismatches (same layout, colours, type sizes, spacing within a few pixels; later-phase pieces absent by design).
- [ ] **Step 4: Commit and push** to `claude/hopeful-maxwell-5yiqh4`.
- [ ] **Step 5: Merge for staging** (owner's instruction: merge to staging only after Phase B is complete): open a pull request from `claude/hopeful-maxwell-5yiqh4` to `main` with the repository's PR template, wait for CI to pass, merge it, watch the Deploy workflow's staging run, and check `staging` hosts answer (site home, `/templates`, `/pricing`, app `/signin`, `/signup`). Production is not touched (it waits for real prices).
