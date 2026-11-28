# Phase C, step 1: Six new designs — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Couples can choose six new designs beside Royal — Ivory, Marigold, Mehendi (weddings), Kasavu (Onam), Noel (Christmas) and Balloons (birthday) — each matching its approved board and passing the template checker.

**Architecture:** Each design is an ordinary template package in `templates/<id>/` (template.json, layout, 10 sections, styles, SVG ornaments), the same as Royal. The nine sections the six designs share (everything but the cover) are written once in `packages/template-kit/family/` and copied into each design by a sync script, with a test that fails when a copy drifts; each design keeps its own cover, words file (`sections/_words.liquid`), styles and ornaments. Three small shared additions make the boards possible: per-function "Coming / Can't come" replies, a live days/hours/minutes/seconds countdown and a people stepper in the page script, two renderer filters, and three gentle motion presets.

**Tech Stack:** LiquidJS templates rendered by `@linksmyevent/renderer`, page script `workers/render/runtime/page.ts`, `@linksmyevent/motion`, template checker in `@linksmyevent/template-kit`, Vitest (jsdom for motion and page logic), Playwright via the checker.

**Spec:** `docs/superpowers/specs/2026-11-27-new-look-design.md` (build order step 4); roadmap `docs/superpowers/plans/2026-11-27-launch-roadmap.md` (Phase C); template rules `packages/template-kit/template/CLAUDE.md`, `docs/03-template-spec.md`. Boards: `docs/design/canvas/Guest*.dc.html` (open in Chromium).

## Global Constraints

- Each design passes `pnpm template:check templates/<id>` (all checks, including the browser checks, contrast in every palette and weight).
- Event page under 1 MB with sample photos; LCP under 2.5 s on a mid-range Android over 4G (golden rule 5).
- Templates only decide how things look: they read `content.*`, `sections`, `section`, `palette`, `guest`, `runtime`; switching designs never loses a word or photo (golden rule 2).
- Animations only through `data-anim` presets listed in template.json; no `@keyframes` or CSS `animation:` in templates; everything still with `prefers-reduced-motion`.
- Fonts: Cormorant Garamond only inside wedding templates and the boards that use it (Ivory, Mehendi, Kasavu, Noel); Inter Tight for everything else; loaded through `fontQuery`.
- Touch targets ≥ 44 px, text contrast ≥ 4.5:1 in every palette, phone first (360–390 px), good at 768 and 1280 px.
- Never `| raw` on anything a couple typed. No new dependencies in the event page.
- Premium: Mehendi (and Royal, already). Ivory, Marigold, Kasavu, Noel, Balloons are free (owner may change the list later).
- The board's "Questions? Call the family / WhatsApp us" block needs a phone number the content schema does not have; it is **not** built in this step (no schema change here). A couple's WhatsApp link from the Links section shows as a pill button instead.
- Every footer shows "Made with Linksmyevent" when `runtime.showBadge` is true, and "Report this page".

## Review Focus

1. **Very long names and Malayalam/Hindi text on the big covers** (72 px display names) → wrap inside the screen at 360 px, never overflow. Test: the checker's browser checks render `long-names.json` and `malayalam.json` at 360 px; Task 9 adds an explicit sideways-scroll assertion to them.
2. **One function, or eight** → the reply card shows one row or eight rows, the functions kicker reads naturally ("One day, one function"), and the countdown counts to the right moment. Test: Task 1 unit tests for `day_count`, `number_words` and `countdown_target`; the checker renders `wedding-5-functions.json` and the one-function samples.
3. **The event is today or already over** → the countdown shows 0 and a "Today" / finished state instead of negative numbers. Test: Task 1 `clockParts` unit tests with a past target.
4. **A guest who taps nothing, or "Can't come" everywhere** → a clear "Please answer for each function" message; all "Can't come" sends `attending: "no"` and hides "How many people?". Test: Task 1 `rsvpAnswers` unit tests.
5. **A free-plan page in any new design** → the "Made with Linksmyevent" badge is there. Test: Task 2 adds checker rule "footer shows the badge" (static: `runtime.showBadge` in `sections/footer.liquid`).

---

### Task 1: Shared page abilities (replies per function, live countdown, stepper, filters, presets)

**Files:**
- Create: `workers/render/runtime/rsvp-answers.ts`, `workers/render/runtime/clock.ts`, `workers/render/test/page-logic.test.ts`
- Modify: `workers/render/runtime/page.ts`, `packages/renderer/src/render.ts` (filters), `packages/renderer/src/dates.ts` (if the helpers belong there), `packages/renderer/test/render.test.ts` (or the existing renderer test file), `packages/motion/src/ids.ts`, `packages/motion/src/presets.ts`, `packages/motion/test/motion.test.ts`, `packages/template-kit/template/CLAUDE.md` (filters, RSVP and presets docs)

**Interfaces:**
- Produces (page script, used by the family RSVP and countdown sections):
  - `rsvpAnswers(form: HTMLFormElement): { attending: 'yes' | 'no'; functions: string[]; missing: string[] }` — reads radios `<input type="radio" name="fn-<functionId>" value="coming|no" data-fn="<functionId>">`; `functions` = ids answered "coming"; `attending` = `'yes'` if any, else `'no'`; `missing` = ids with no answer. Used only when the form has `[data-fn]` radios; forms with an `attending` field keep today's behaviour (Royal).
  - `clockParts(target: number, now: number): { days: number; hours: number; mins: number; secs: number; done: boolean }` — never negative; `done` when `now >= target`.
  - Countdown markup: `<div data-countdown-clock="<ISO>">` containing `[data-unit="days|hours|mins|secs"]`; updated every second; adds `data-done` on the container when finished.
  - Stepper markup: `<div data-stepper>` with `<button type="button" data-step="-1">`, `<input name="guestCount" type="number" min max>`, `<button type="button" data-step="1">`; buttons clamp to min/max and announce through the input (aria-live on the value).
- Produces (renderer filters, documented in `template/CLAUDE.md`):
  - `countdown_target` — `content | countdown_target` → ISO string: the earliest function starting on `mainDate`, else the earliest function, else `mainDate` at 00:00 in `content.timeZone`.
  - `day_count` — `content.functions | day_count` → number of different local dates.
  - `number_words` — `3 | number_words` → `"three"` for 1–10, digits above 10; `| capitalize` is the template's job.
- Produces (motion presets): `sway` (rotate ±3° × strength around the top, 5 s, yoyo, endless), `float` (translateY ±12 px × strength, 6 s, yoyo, endless), `spin-slow` (one turn per 60 s, endless). All respect reduced motion and pause off screen like the other ambient presets.

- [ ] **Step 1: Write the failing tests:**
  - `page-logic.test.ts` (jsdom): `rsvpAnswers` — two functions answered coming/no → `{ attending: 'yes', functions: ['fn_a'], missing: [] }`; both "no" → `attending: 'no'`, `functions: []`; one unanswered → `missing: ['fn_b']`. `clockParts(Date.parse('2027-02-14T05:30:00Z'), Date.parse('2027-02-12T04:29:59Z'))` → `{ days: 2, hours: 1, mins: 0, secs: 1, done: false }`; a past target → all 0 and `done: true`.
  - Renderer test: `countdown_target` with functions on and off the main day picks the main-day one; with no functions returns `<mainDate>T00:00` converted from Asia/Kolkata (`2027-02-13T18:30:00.000Z` for `2027-02-14`); `day_count` of three functions over two dates → `2`; `number_words` 1 → `one`, 5 → `five`, 12 → `12`.
  - Motion test: `PRESET_IDS` contains `sway`, `float`, `spin-slow`; under reduced motion `runPreset('sway', [el])` starts no animation (same assertion style as the existing presets).
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/render test && pnpm --filter @linksmyevent/renderer test && pnpm --filter @linksmyevent/motion test` → FAIL (missing functions and presets).
- [ ] **Step 3: Implement** the modules, wire them into `page.ts` (submit uses `rsvpAnswers` when `[data-fn]` exists and stops with "Please answer for each function." if `missing` is not empty; the `[data-when-coming]` sync uses the derived `attending`; one `setInterval` of 1 s drives every countdown clock and stops when all are done), add the filters and presets, and document all of it in `template/CLAUDE.md`.
- [ ] **Step 4: Run** the three test commands → PASS; `pnpm --filter @linksmyevent/template-kit check ../../templates/royal` → still passes (Royal untouched).
- [ ] **Step 5: Commit** `feat(render): per-function replies, live countdown, people stepper, new filters and presets`.

### Task 2: The shared section family and its sync

**Files:**
- Create: `packages/template-kit/family/sections/{countdown,story,functions,rsvp,album,livestream,links,faq,footer,_divider}.liquid`, `packages/template-kit/family/README.md`, `packages/template-kit/src/family.ts`, `packages/template-kit/test/family.test.ts`
- Modify: `packages/template-kit/src/cli.ts` (`family` command), `package.json` (`"template:family"`), `packages/template-kit/src/check/static.ts` (new rule: footer shows the badge), `packages/template-kit/test/check.test.ts`

**Interfaces:**
- Consumes: Task 1 markup contracts and filters.
- Produces: `FAMILY_MEMBERS = ['ivory', 'marigold', 'mehendi', 'kasavu', 'noel', 'balloons'] as const`; `syncFamily(root: string, members = FAMILY_MEMBERS): string[]` copies each family section into `templates/<id>/sections/` (overwriting) and returns the written paths; `familyDrift(root: string): string[]` lists member files that differ from the family. `pnpm template:family` runs `syncFamily`.
- Family sections render words through `{% render 'sections/_words', key: '<key>', content: content %}`; each design supplies `sections/_words.liquid` handling these keys: `countdown_kicker`, `functions_kicker`, `functions_heading`, `story_kicker`, `album_heading`, `rsvp_heading`, `rsvp_sub`, `footer_line`. Family markup uses only class names listed in `family/README.md` (the styling contract), so every design's `styles.css` styles the same hooks.
- Board structure each family section follows (from `Guest*.dc.html`): countdown = kicker + four white boxes (days, hours, mins, secs; `data-countdown-clock` with `countdown_target`); functions = kicker + heading + cards (name, "Friday 13 Feb, 10 am", venue, dress-code chip, "Directions" filled pill + "Calendar" soft pill with icons); story = kicker + heading + text; album = heading + two-column photo grid (`img`/`img_srcset`, lazy); rsvp = card with heading, sub (deadline when set), "Your name", one row per asked function with "Coming" / "Can't come" pills (Task 1 radios), "How many people?" stepper when `askGuestCount`, food and message when asked, "Send my reply"; links = pill buttons (WhatsApp first); footer = names or title, `footer_line`, badge and report link.

- [ ] **Step 1: Write the failing tests:** `family.test.ts` — `syncFamily` into a temp copy writes all nine section files for each member; after editing one member file `familyDrift` lists exactly that file; on the real repo `familyDrift(repoRoot)` is `[]` (this is the guard that keeps copies honest). `check.test.ts` — a fixture footer without `runtime.showBadge` fails the new rule "Footer shows the Linksmyevent badge on free pages".
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/template-kit test` → FAIL.
- [ ] **Step 3: Implement** the family sections, the sync and drift helpers, the CLI command and the checker rule (also passes for Royal, whose footer already has it).
- [ ] **Step 4: Run** the tests → PASS (the real-repo drift test passes trivially until Task 3 creates the first member).
- [ ] **Step 5: Commit** `feat(template-kit): shared section family for the new designs, badge rule`.

### Task 3: Ivory (wedding, free)

**Files:**
- Create: `templates/ivory/{template.json,layout.liquid,styles.css}`, `templates/ivory/sections/{cover,_words}.liquid`, `templates/ivory/assets/*.svg`, family copies via `pnpm template:family`

**Interfaces:**
- Consumes: Task 2 family + styling hooks; Task 1 presets.
- Board: `GuestIvory.dc.html`. Palette "Cream and gold" (board colours: page cream, ink deep brown, accent `#7A4E1D`-ish gold-brown buttons, soft beige chips) plus one alternate palette "Blush" — exact values read from the board's CSS; both pass contrast. Fonts: Cormorant Garamond (names, headings) + Inter Tight. Cover: double-line arch, kicker (`people.hosts` or "Together with our families"), names with italic "and", gold rule, "invite you to celebrate their wedding" (occasion-aware), date in Cormorant, venue/city, arched photo frame (`cover.photo` or a soft placeholder gradient), `draw-in` on the arch. occasions `wedding`, `engagement`, `anniversary`; tier `free`; id `ivory`, version `1.0.0`.

- [ ] **Step 1: Write the failing check:** `pnpm template:check templates/ivory` → FAIL (package missing).
- [ ] **Step 2: Build** the package as above; run `pnpm template:family`.
- [ ] **Step 3: Run** `pnpm template:check templates/ivory` → "✓ Passed"; `pnpm --filter @linksmyevent/template-kit test` (drift) → PASS.
- [ ] **Step 4: Visual check:** preview (`pnpm template:dev templates/ivory`) at 390 px with `wedding-5-functions.json` beside `GuestIvory.dc.html`; same layout, colours, type and spacing; fix differences.
- [ ] **Step 5: Commit** `feat(templates): Ivory`.

### Task 4: Marigold (wedding, free)

Same files and steps as Task 3 for `templates/marigold`. Board `GuestMarigold.dc.html`: Inter Tight only (heavy display names), hanging marigold garlands across the top (SVG strings of flowers, `sway` preset), round photo frame with an orange/yellow ring, "Save the date" kicker, "are getting married!", date + city pill. Palette "Marigold" (cream, deep brown ink, burnt-orange buttons, butter chips) plus alternate "Rose". occasions `wedding`, `engagement`; tier `free`. Commit `feat(templates): Marigold`.

### Task 5: Mehendi (wedding, premium)

Same steps for `templates/mehendi`. Board `GuestMehendi.dc.html`: Cormorant + Inter Tight, two leafy vines with red berries framing the names (`sway`), "In the name of love, with our families' blessings" kicker default, italic "and", circular photo frame with a soft green ring, sage page and deep green buttons. Palette "Sage" plus alternate "Henna". occasions `wedding`, `engagement`; tier `premium`. Commit `feat(templates): Mehendi`.

### Task 6: Kasavu (Onam, free)

Same steps for `templates/kasavu`. Board `GuestOnam.dc.html`: festive cover led by `content.title` ("Onam Sadhya"), kicker `people.hosts` (or "{{ people.primary }} invites you to"), tagline below, date in Cormorant, kasavu gold double rules above and below, a pookalam (concentric petal rings SVG, `spin-slow`), olive-gold buttons. Palette "Kasavu" plus alternate "Jasmine". occasions `festive`, `other`; tier `free`. Also create `packages/content/samples/onam.json` (an Onam Sadhya with two functions, Pookalam and Sadhya, valid against the schema) so every design is checked with a festive page. Commit `feat(templates): Kasavu`.

### Task 7: Noel (Christmas, free)

Same steps for `templates/noel`. Board `GuestChristmas.dc.html`: title-led cover ("Christmas dinner"), green wreath with red berries and bow (SVG, `sway` on the bow), small stars falling (`falling-petals`, gentle, star colours via `--petal`), cream page, deep red buttons, Cormorant headings, "Merry Christmas" footer line. Palette "Holly" plus alternate "Snow". occasions `festive`, `other`; tier `free`. Also create `packages/content/samples/christmas.json` (Carols and Dinner on one evening). Commit `feat(templates): Noel`.

### Task 8: Balloons (birthday, free)

Same steps for `templates/balloons`. Board `GuestBirthday.dc.html`: Inter Tight heavy, balloons on strings across the top (`float`), "You're invited!" kicker, title as the big headline ("Ira turns 1"), tagline, date/venue pill, pink page, magenta buttons, footer "Love, {{ hosts or primary }}" with the badge visible on free pages. Palette "Bubblegum" plus alternate "Sky". occasions `birthday`, `baby_shower`; tier `free`. Commit `feat(templates): Balloons`.

### Task 9: Register the launch set and verify everything

**Files:**
- Modify: `packages/db/scripts/seed.ts` (launch set: `royal`, `ivory`, `marigold`, `mehendi`, `kasavu`, `noel`, `balloons`, all published in local data; the old preview-only ids removed), `packages/template-kit/src/check/browser.ts` (sideways-scroll assertion at 360 px for every sample), `packages/template-kit/test/check.test.ts`, `docs/04-design-system.md` (templates table), `docs/design/canvas/README.md` (guest boards)

- [ ] **Step 1: Write the failing test:** browser check fixture — a page wider than 360 px fails the new "No sideways scroll on phones" message (unit-level on the measuring helper).
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/template-kit test` → FAIL; implement; → PASS.
- [ ] **Step 3: Run everything:** `for d in templates/*/; do pnpm template:check "$d"; done` → all pass; `pnpm -r test`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`; `node e2e/with-stack.mjs node e2e/couple-flow.mjs` (setup's design step now lists the seven designs; the flow still picks a design and goes live).
- [ ] **Step 4: Switch test:** in the stack, publish the e2e couple's page in each of the seven designs one after another (API: save `look.templateId` and palette, publish) and confirm the live page shows the same names, functions, story and photo every time.
- [ ] **Step 5: Visual check:** each design at 390 and 1280 px beside its board — weddings with `wedding-5-functions.json`, Kasavu with `onam.json`, Noel with `christmas.json`, Balloons with `birthday.json`; record differences fixed.
- [ ] **Step 6: Commit and push** `feat(templates): six new designs in the launch set`.
