# Four More Designs (Chapel, Ring, Little star, Forever) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the four designs the owner approved on the canvas (29 Nov 2026) as templates that pass the checker, plus the anniversary question "Which year did you marry?" that Forever's big number needs.

**Architecture:** The four designs join the shared section family from the six-designs plan (`packages/template-kit/family/`): each has its own cover, words (`sections/_words.liquid`), palettes and CSS; every other section is synced by `pnpm template:family`. The year is a new optional content field `people.marriedYear` (schema first, then API, then app, then renderer filters `years_together` and `ordinal`).

**Tech Stack:** LiquidJS templates, `@linksmyevent/motion` presets (`count-up`, `twinkle`, `soft-zoom`, `float`, `sway`), Zod content schema, Hono API, React couple app, Vitest, Playwright e2e.

**Spec:** the approved boards on the design canvas (https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP, Guest pages, second row): `GuestChapel`, `GuestRing`, `GuestLittleStar`, `GuestForever` `.dc.html` (Task 3 copies them into `docs/design/canvas/`), and the owner's answer: "Approved, add the year question and build them". Previous plan for the pattern: `docs/superpowers/plans/2026-11-28-six-designs.md`.

## Global Constraints

- CLAUDE.md rules: schema first, then API, then UI; plain words ("Which year did you marry?"); phone first; touch targets ≥ 44 px; contrast 4.5:1 for text; reduced motion turns animation off; never log guest names or phones.
- Every design passes all ten checker checks: `CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check templates/<id>`.
- Template ids, tiers, occasions (from the website gallery `apps/site/src/content/templates.ts`, which already lists them):
  `chapel` free (wedding, engagement, anniversary); `ring` premium (engagement); `little-star` free (baby_shower); `forever` premium (anniversary).
- Board colours are each design's first palette, copied exactly; second palettes are new and must pass check 8.
- Decorative ambient motion only through presets in `data-anim`; no `@keyframes`/`animation:` in template CSS (check 5).
- The year question is optional: a couple can skip it, and Forever must still look finished without it.
- Branch `claude/hopeful-maxwell-5yiqh4`; no merge (the owner merges later).

## Review Focus

1. **Anniversary page with no year** → Forever shows a big gold "∞" instead of a number, the invite says "their anniversary" (no ordinal), and no "0 years" anywhere. Test: Task 6 renders `anniversary.json` with `marriedYear` removed and asserts no `0 years`/`0th`.
2. **Year after the celebration, or nonsense (1800, 20021)** → a plain message, never saved. Test: Task 1 schema and API tests.
3. **First anniversary (married last year)** → "1 year", "1st anniversary" (singular). Test: Task 1 `ordinal(1)`; Task 6 template uses "year" when years is 1.
4. **Editing the cover after setup keeps the year** (the cover editor and setup step 2 both rebuild `people`). Test: Task 2 e2e edits the names and checks the year is still there.
5. **Long or Malayalam names on Chapel's one-line names and Ring's ring** → wrap inside 360 px. Test: check 10 with `long-names.json` and `malayalam.json` on every design.

---

### Task 1: "Which year did you marry?" in the content, API and renderer

**Files:**
- Modify: `packages/content/src/schema.ts` (`people.marriedYear` + refinement), `packages/content/src/defaults.ts` (`NewPageInput.marriedYear`, `DEFAULT_LOOK.baby_shower` stays until Task 5), `workers/api/src/routes/events.ts` (`NewEventSchema.marriedYear`), `packages/renderer/src/dates.ts` (`yearsTogether`, `ordinal`), `packages/renderer/src/render.ts` (filters)
- Create: `packages/content/samples/anniversary.json`, `packages/content/samples/engagement.json`, `packages/content/samples/baby-shower.json`
- Test: `packages/content/test/schema.test.ts`, `workers/api/test/couple-app.test.ts`, `packages/renderer/test/render.test.ts`

**Interfaces:**
- Produces: `content.people.marriedYear?: number` (integer); renderer filters `{{ content | years_together }}` → number (0 when unknown or not positive) and `{{ n | ordinal }}` → `"25th"`; `POST /v1/events` accepts `marriedYear`.

- [ ] **Step 1: Failing tests.**
  - schema: `accepts the year a couple married` (`marriedYear: 2002`, `mainDate: '2027-05-01'` → success); `rejects a year after the celebration` (2028 → message `The year you married can’t be after the celebration.` at path `people.marriedYear`); `rejects a year that is not real` (1800 and 20021 → `Please check the year you married.`).
  - samples list: add `anniversary.json`, `baby-shower.json`, `engagement.json` to "has the sample files the template checker needs".
  - API: `keeps the year an anniversary couple married` (POST anniversary with `marriedYear: 2002` → `event.content.people.marriedYear === 2002`); `explains a year after the celebration` (2030 with mainDate 2027-05-01 → 400, same message).
  - renderer: `years_together` (2002 + 2027-05-01 → 25; none → 0; 2027 → 0), `ordinal` (1 1st, 2 2nd, 3 3rd, 4 4th, 11 11th, 12 12th, 13 13th, 21 21st, 22 22nd, 25 25th, 101 101st, 111 111th).
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/content test && pnpm --filter @linksmyevent/renderer test && pnpm --filter @linksmyevent/api test` → FAIL on the new tests.
- [ ] **Step 3: Implement.**
  - `marriedYear: z.number().int().min(1900, msg).max(2100, msg).optional()` with `msg = 'Please check the year you married.'`; the "after" rule in the existing `superRefine` (compare with `Number(mainDate.slice(0, 4))`).
  - `NewEventSchema.marriedYear: z.number().int().optional()`; pass to `defaultContent`, which sets `people.marriedYear`. `createEvent` already validates the content and the route already turns its `content_invalid` error into a 400 with the schema's message, so no extra check is needed.
  - `yearsTogether(content): number` and `ordinal(n: number): string` in `dates.ts`; register `years_together` and `ordinal`.
  - Samples (valid, publish-ready, all ten sections listed):
    - `anniversary.json`: Joseph & Mary, `marriedYear` 2002, mainDate 2027-05-01, Kochi, functions "Thanksgiving Mass" (10:00, St. Francis Church, Fort Kochi, notes "Seats are open, come early") and "Family lunch" (12:30, Old Harbour Hotel), look `forever`/`gold`.
    - `engagement.json`: Divya & Rohan, 2027-10-03, Mumbai, "Ring ceremony" 18:30 and "Dinner and dancing" 20:00 at The Leela, look `ring`/`lilac`.
    - `baby-shower.json`: title "Sneha’s baby shower", primary Sneha, secondary Karan, 2027-06-20, Pune, tagline "Games, sweets and lots of blessings.", "Godh bharai" 11:00 (dress code "Wear something yellow") and "Lunch" 13:00, look `little-star`/`sky`.
- [ ] **Step 4: Run** the Step 2 command → PASS. Also `pnpm --filter @linksmyevent/template-kit test` (samples feed the checker).
- [ ] **Step 5: Commit** `feat(content): the year a couple married, for anniversary pages`.

### Task 2: Ask the year in setup and the cover editor

**Files:**
- Modify: `apps/app/src/routes/setup/Setup.tsx` (`NamesStep`), `apps/app/src/routes/EditSection.tsx` (cover form)
- Create: `e2e/anniversary-setup.mjs`; Modify: `package.json` (script `e2e:anniversary`)

**Interfaces:**
- Consumes: `people.marriedYear`, `POST /v1/events { marriedYear }` (Task 1).

- [ ] **Step 1: Failing e2e** `e2e/anniversary-setup.mjs` (same sign-in as `couple-flow.mjs`, own email): choose "Anniversary"; names Joseph / Mary; field labelled `Which year did you marry? (optional)` exists only for anniversaries; type 2030 with main day 2027-05-01 → the message `The year you married can’t be after the celebration.` shows and the step stays; type 2002 → continues to functions; `GET /v1/events/:id` has `marriedYear: 2002`; open `/page/cover`, the field shows 2002, change "Name" and save → `marriedYear` still 2002. Run: `node e2e/with-stack.mjs node e2e/anniversary-setup.mjs` → FAIL (no field).
- [ ] **Step 2: Implement.** Numeric `TextField` (`inputMode="numeric"`, `maxLength={4}`, placeholder `2002`) under the names, only when `occasion === 'anniversary'`; send/save as a number; keep it when step 2 rebuilds `people`; same field in the cover editor for anniversaries (empty clears it). Show the API's message under the field.
- [ ] **Step 3: Run** the e2e → PASS; `pnpm --filter @linksmyevent/app typecheck` and lint pass.
- [ ] **Step 4: Commit** `feat(app): ask anniversary couples which year they married`.

### Task 3: Chapel (church wedding, free)

**Files:**
- Copy the four approved boards from the canvas copy into `docs/design/canvas/` (`GuestChapel`, `GuestRing`, `GuestLittleStar`, `GuestForever` `.dc.html`).
- Modify: `packages/template-kit/src/family.ts` (`FAMILY_MEMBERS` += `chapel`, `ring`, `little-star`, `forever`), `packages/template-kit/test/family.test.ts`
- Create: `templates/chapel/` (`template.json`, `layout.liquid` copied from Ivory, `sections/cover.liquid`, `sections/_words.liquid`, `styles.css`)

- [ ] **Step 1:** family test asserts the ten members; run → FAIL; update `FAMILY_MEMBERS` → PASS.
- [ ] **Step 2: Build Chapel to board `GuestChapel`:**
  - Cover: pointed church window (SVG arch path from the board) with the cover photo clipped inside (`soft-zoom`), white tracery (three pointed lights, four-lobed rose), thin outer outline in `--ornament`; no photo → the board's grey-blue gradient. Then kicker (`people.hosts` or "Together with their families"), names on one line in Cormorant 46 px with italic `&` in `--flourish`, a 56 px rule, invite by occasion ("celebrate their wedding / engagement / anniversary"), date, city.
  - Palettes: `dove` (board: bg #FFFFFF, ink #1F2430, muted #586172, accent #3D4659, soft #EEF2F7, card #F7F9FC, line #E2E7EE, ornament/flourish #5B6578) and `blush` (new).
  - Words: countdown "Until we say I do" (wedding) / "Until our engagement" / "Until our anniversary"; functions kicker "The day" or "{N} days"; heading "Order of the day"; reply "Will you join us?" / "It would mean a lot to have you there."; footer names / "With love and gratitude".
- [ ] **Step 3: Run** `pnpm template:family` then `CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check templates/chapel` → all ten pass; compare with `GuestChapel` at 390 px (wedding sample) and fix differences.
- [ ] **Step 4: Commit** `feat(templates): Chapel`.

### Task 4: Ring (engagement, premium)

- [ ] Same steps for `templates/ring`, board `GuestRing`: cover photo inside a gold conic ring (14 px band, white inner border) under a faceted diamond and setting (SVG), sparkles with `data-star` inside a `twinkle` group, lilac glow; kicker "We said yes!" in `--accent`; names one line 50 px with italic `&`; "are getting engaged"; date; city; hosts line (if any) under the city. Palettes `lilac` (board: bg #F7F5FF, ink #241A3A, muted #5A4F73, accent #5E48B3, soft #EAE2FA, line #E4DCF6, ornament #7A63C9) and `rose` (new). Words: countdown "Until we make it official"; functions kicker "One day"/"{N} days", heading "The plan"; reply "Will you be there?" / "It won’t be the same without you."; footer names / "Thank you for being part of our story". Check with `engagement.json`. Commit `feat(templates): Ring`.

### Task 5: Little star (baby shower, free)

- [ ] Same steps for `templates/little-star`, board `GuestLittleStar`: sky art block (moon crescent via SVG mask, a star hanging from it with `sway`, small gold stars in a `twinkle` group, three clouds with `float`), kicker "A little star is on the way" in `--accent`, `content.title` as the big Inter Tight headline (54 px, −0.05 em), tagline, date between two small gold stars, city, round cover photo (if any). Palettes `sky` (board: bg #F3FAFD, ink #16303A, muted #4A6470, accent #2B7393, soft #DCEEF5, line #D2E7EF, ornament #3E8FB0) and `mint` (new). Words: countdown "The shower is in" (birthday: "The party starts in"); functions kicker "When and where", heading "The celebration"; reply "Will you come?" / "Tell us how many are coming."; footer "With love, {names}" / hosts or "See you at the shower!". `DEFAULT_LOOK.baby_shower` → `little-star`/`sky` (the launch test from the six-designs plan guards it). Check with `baby-shower.json`. Commit `feat(templates): Little star`.

### Task 6: Forever (anniversary, premium)

- [ ] **Step 1: Failing renderer test** `forever shows the years when known and ∞ when not`: render `templates/forever` with `anniversary.json` → contains `>25<`, `25th anniversary`, `Together since 2002`; with `marriedYear` deleted → contains `∞`, `their anniversary`, and does not match `/\b0 years|0th\b/`; with `marriedYear` 2026 → `1 year` and `1st anniversary`. (Put it in `packages/template-kit/test/forever.test.ts` using the same renderer the checker uses.)
- [ ] **Step 2:** build to board `GuestForever`: kicker "Together since {year}" (or hosts / nothing), the big gold number (`data-anim="count-up"`, Cormorant 200 px, gold gradient text, `aria-label="{N} years"`) or a big gold `∞` (`aria-hidden`), "years"/"year" italic, names one line 50 px, invite with `{{ years | ordinal }}`, date, city, gold double-framed photo. Palettes `gold` (board: bg #FFF8F2, ink #2B1C12, muted #6B5546, accent #B23A0A, soft #FFE9DF, line #F3DCCD, ornament #C2410C, number gradient #E9BE63→#9C6A1C, "years" #8A5A12) and `pearl` (new, silver number). Words: countdown "Counting down to our day"; functions kicker "The day"/"{N} days", heading "Join us"; reply "Will you join us?" / "It would mean a lot to have you there."; footer names / "{N} years and counting" (or "With love").
- [ ] **Step 3:** test → PASS; checker all ten; compare with the board using `anniversary.json`. Commit `feat(templates): Forever`.

### Task 7: Launch set of eleven, verify everything

- [ ] **Step 1:** the couple-flow switch stage reads the design list from `templates/*/template.json` instead of a fixed seven.
- [ ] **Step 2: Run everything:** all eleven `pnpm template:check`; `pnpm -r test`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`; `node e2e/with-stack.mjs node e2e/couple-flow.mjs` (switches through all eleven); `node e2e/with-stack.mjs node e2e/anniversary-setup.mjs`.
- [ ] **Step 3:** visual check of the four at 390 and 1280 px beside their boards, both palettes.
- [ ] **Step 4: Docs:** `docs/04-design-system.md` templates table (eleven rows, defaults), `docs/design/canvas/README.md` (four new boards), `packages/template-kit/template/CLAUDE.md` (filters `years_together`, `ordinal`), content field doc wherever `people.hosts` is documented.
- [ ] **Step 5: Commit and push** `feat(templates): Chapel, Ring, Little star and Forever in the launch set`.
