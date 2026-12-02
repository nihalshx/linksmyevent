# Studio Visual Editor and Design Team (Part 8a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Our design team changes a design's look without code (colours, font, size, space and alignment per part,
with an animation picker that waits for the licence question), and the super admin invites designers and lead
reviewers.

**Architecture:**
- **Look file.** A design package may hold `look.json`: changes per *part*. A part is an element the design marks
  `data-part="<id>"` and lists in `template.json` `parts`.
  - The renderer turns `look.json` into one `<style id="lme-look">` after the design's CSS, and loads the look's
    fonts. Look animations go out as a small JSON list that the guest page script turns into `data-anim`
    attributes before it runs the presets.
- **Studio editor.**
  - Admin → Designs → "Edit the look" opens the editor on the live version.
  - "Save and check" keeps one draft per design (`design_looks`) and re-runs the server checks on the package
    with the look.
  - "Send for review" saves a new patch version in review, exactly like an upload; the existing Publish makes
    it live.
  - The preview is the real page, rendered by the API with the draft look, in a sandboxed frame.
- **Design team.**
  - Roles `designer` (uploads and edits looks; can't publish) and `lead_reviewer` (also publishes).
  - The super admin invites by work email (`staff_invites`, 7 days), changes roles and removes people
    (`staff.removedAt`).
  - The invitee signs in to admin with that email, accepts, then sets up 2-step login.

**Tech Stack:** Hono + D1 + KV (API Worker), LiquidJS renderer, React admin, Vitest, Playwright.

**Spec:**
- `docs/superpowers/plans/2026-11-30-build-roadmap.md` Part 8, items 1–3.
- Boards StudioEditor and StudioTeam on https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP.
- `docs/phase-3-grow.md` 3.5–3.7, `docs/03-template-spec.md`, `docs/05-decisions-and-risks.md` (GSAP licence).

## Decisions

- **The look file** (`look.json`, `LookSchema` in `packages/renderer/src/look.ts`):
  `{ "v": 1, "parts": { "<partId>": LookPart } }`.
  - `LookPart` has optional fields:
    - `bg`, `ink`, `accent`, `line` (hex colours);
    - `font` (an id from `LOOK_FONTS`);
    - `size` (whole px, 12–120) and `space` (whole px, 0–80);
    - `align` (`left` | `center` | `right`);
    - `anim` (`{ preset, delay, strength }`).
  - `anim.preset` is one of `fade-on-scroll` ("Fade up"), `rise-by-word` ("Words appear") and `float`
    ("Gentle float"); "None" means no `anim`. `delay` is 0–3 s in 0.1 steps. `strength` is `gentle` | `normal` |
    `bold` ("Soft", "Medium", "Strong").
- **The board's words.** The board's "Letters appear / One letter after another" becomes "Words appear / One word
  after another": our preset moves words, and no new preset is added.
- **`LOOK_FONTS`**, approved Google Fonts. Each entry is `{ id, name, family, query }`:

  | id | name |
  | --- | --- |
  | `cormorant-italic` | Cormorant Garamond, italic |
  | `pinyon-script` | Pinyon Script |
  | `playfair` | Playfair Display |
  | `great-vibes` | Great Vibes |
  | `marcellus` | Marcellus |
  | `fraunces` | Fraunces |
  | `inter-tight` | Inter Tight |
  | `noto-serif-malayalam` | Noto Serif Malayalam |
- **Parts.** `template.json` gets `parts: [{ id, name }]` (at most 24; id `^[a-z0-9-]{1,30}$`; name ≤ 40). Each
  listed part must appear as `data-part="<id>"` in some design file. A design without parts can't be edited in the
  studio ("This design has no parts to edit yet. Add data-part markers in code.").
- **CSS for a part.** `[data-part="<id>"]{…}`, every declaration `!important`, so the look wins over the design's
  own rules:

  | Field | CSS |
  | --- | --- |
  | `bg` | `--bg:X; background-color:X` |
  | `ink` | `--ink:X; color:X` |
  | `accent` | `--accent:X` |
  | `line` | `--line:X; border-color:X` |
  | `font` | `font-family:'<family>', <fallback>` |
  | `size` | `font-size:min(Npx, N/3.9vw)` (rounded to 2 places): the size set is the size on a 390 px phone; narrower phones scale it down |
  | `space` | `padding:Npx` |
  | `align` | `text-align:X` |

  If the couple chose a font choice (Part 5), the look's fonts are left out, so the couple's choice still works.
- **Checks for a look.**
  - The API builds the package (the base version's files with `look.json` and the new version number). It re-runs
    checks 1–6 and 8 with the same server checker.
  - Check 8 also covers the look: for each part with `ink`, the contrast of `ink` against the part's `bg` (or
    else against every palette's `--bg`) must be at least 4.5:1. If it isn't: "Names: the words are hard to read
    on this background (2.1:1; needs 4.5:1)."
  - Checks 7, 9 and 10 are carried from the base version's stored report (`template_versions.checkReport`) and
    marked "From version 1.2.0". With no stored report they show "Not on file for version 1.2.0" and don't pass,
    so a look can't be sent. The editor shows "N of 10 checks passed".
- **Versions.**
  - One draft per design (`design_looks`), always on the design's live version (`currentVersion`).
  - "Send for review" saves version = the next patch after the design's highest version (1.2.0 → 1.2.1) with
    `saveDesignVersion`, under the same `uploadProblem` rules. The bundle goes to KV `tpl:<id>@<version>`.
  - If the live version changed since the draft was saved, sending refuses (409): "The design changed since this
    look was made. Open the editor again to carry your changes over."
  - Opening the editor again re-bases the draft on the live version, drops parts the live version no longer has,
    and lists them.
- **Animations wait for the licence.** The Animation tab and `anim` in a look are allowed only when the feature
  flag `studio_animations` is on (off by default).
  - The owner turns it on after GSAP's written permission or the switch to Motion
    (`docs/05-decisions-and-risks.md`).
  - With the flag off, the API refuses a look with `anim` (400 "Animations aren’t switched on yet.").
  - Guest pages run look animations with the existing engine, never under reduced motion.
- **Roles and permissions.** New staff role `lead_reviewer`. The `PERMISSIONS` map becomes:

  | Permission | Roles |
  | --- | --- |
  | `templates.read` | `super_admin`, `designer`, `lead_reviewer` |
  | `templates.upload` (new) | `super_admin`, `designer`, `lead_reviewer` |
  | `templates.look` (new) | `super_admin`, `designer`, `lead_reviewer` |
  | `templates.publish` | `super_admin`, `lead_reviewer` (no longer `designer`, per the board) |
  | `team.manage` (new) | `super_admin` |

  `overview.read` and `feedback.read` also include `lead_reviewer`. The upload route moves from
  `templates.publish` to `templates.upload`.
- **The design team** (Admin → People → "Design team" tab; only `team.manage` sees it):
  - The list shows people with role `designer` or `lead_reviewer` (Active), plus pending invites ("Invite sent").
  - "Invite a designer" takes a work email and a role. The emailed link works for 7 days and opens
    `${ADMIN_ORIGIN}/join?t=<token>`. Only a SHA-256 of the token is stored.
  - "Change role" on an active person offers Designer, Lead reviewer, or "Remove from the team"
    (sets `staff.removedAt`). A pending invite has "Cancel invite".
  - A removed person's sessions are refused by the admin guard.
  - Accepting needs a sign-in with the invited email. It creates the staff row (`twoFactorEnabled` false), then
    the existing 2-step setup follows.
  - **Owner step:** Cloudflare Access must let the designer's email in.
- **Not in this plan:** the phase file's "photos in the template's own assets" and "section order defaults". They
  are not on the approved board.

## Global Constraints

- Plain words in every message and label; touch targets ≥ 44 px; real buttons, labels and dialogs.
- No new dependency. Fonts only from `LOOK_FONTS`, loaded from Google Fonts (already allowed on event pages).
- Look CSS is generated only from validated values; it never contains `<`, and part ids match `^[a-z0-9-]{1,30}$`.
- Audit entries hold ids only: `template.look_save`, `template.look_submit`, `team.invite`, `team.role`,
  `team.remove`, `team.cancel_invite`, `team.join`.
- Event pages keep their weight budget; the look adds one `<style>` and at most one font request.
- IDs: `sti_` (staff invite). Never log emails or tokens.

## Review Focus

1. **A look colour that makes words hard to read** (against its part's background, or any palette's background).
   "Save and check" shows the failed check in plain words, and "Send for review" refuses. *Tasks 1 and 4 tests.*
2. **CSS smuggled through a look** (`"#fff;}</style><script>"`, a font name, a part id like `x"]{}`). The schema
   rejects it; `lookCss` output never holds `<` and only its own rules. *Task 1 test.*
3. **A new live version after a look draft was saved.** Sending refuses in plain words; reopening re-bases and
   lists the dropped parts. *Task 4 test.*
4. **A designer presses Publish, or a removed team member keeps an old session.** 403 in plain words. *Tasks 4
   and 6 tests.*
5. **An invite link that is expired, used twice, or opened while signed in with another email.** It is refused in
   plain words, and no staff row is made. *Task 6 test.*

---

### Task 1: The look file and its checks

**Files:**
- Create: `packages/renderer/src/look.ts`. Export from `packages/renderer/src/index.ts`.
- Modify:
  - `packages/renderer/src/manifest.ts`: `parts`.
  - `packages/template-kit/src/check/static.ts`: package check, so `look.json` is valid and parts exist.
  - `packages/template-kit/src/check/contrast.ts`: look colours.
- Test: `packages/renderer/test/look.test.ts`, `packages/template-kit/test/look-check.test.ts`

**Interfaces:**
- Produces:
  - `LookSchema`, `type Look`, `type LookPart`, `LOOK_FONTS`, `LOOK_ANIMS` (`['fade-on-scroll', 'rise-by-word',
    'float']`) and `PartSchema` (in manifest).
  - `lookCss(look: Look, opts: { fonts: boolean }): string`.
  - `lookFontQuery(look: Look): string`: the Google css2 `family=` spec, `''` when none.
  - `lookAnims(look: Look): { part: string; preset: string; delay: number; strength: string }[]`.
  - `readLook(bundle: TemplateBundle): Look | null`: parses `files['look.json']`, null when absent.
    Lenient: unknown parts are dropped.
  - The checker fails check 1 for an invalid `look.json` or a part with no `data-part`. It fails check 8 for look
    contrast, with message `"<Part name>: the words are hard to read on this background (X:1; needs 4.5:1)."`

- [ ] **Step 1: Write failing tests.**
  - `lookCss` for `{ names: { ink: '#3A2A10', size: 70, align: 'center', font: 'pinyon-script' } }` contains
    `[data-part="names"]{--ink:#3A2A10 !important;color:#3A2A10 !important;font-family:'Pinyon Script',`,
    `font-size:min(70px,17.95vw) !important` and `text-align:center !important`.
  - With `fonts: false` there is no `font-family`.
  - `LookSchema` rejects:
    - `ink: '#fff;}</style><script>'`;
    - part id `x"]{}`;
    - `size: 500`;
    - `font: 'comic-sans'`;
    - `anim.preset: 'curtain-reveal'`.
  - `lookCss` output never contains `<` for any valid look (property test over the fields).
  - `lookFontQuery` gives `family=Pinyon+Script` for that look, and `''` without fonts.
  - Checker:
    - a design whose `template.json` lists `parts: [{id:'names'}]` with no `data-part="names"` fails check 1;
    - a look with `ink` `#EEEEEE` on palette `--bg` `#FFFFFF` fails check 8 with the message above;
    - a valid look passes.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/renderer test look` and `pnpm --filter @linksmyevent/template-kit test look-check`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run both again. Expected: PASS.
- [ ] **Step 5:** Commit `feat(renderer): the look file and its checks`.

### Task 2: Pages wear the look

**Files:**
- Modify:
  - `packages/renderer/src/render.ts` (`headHtml`): the look fonts join the font link. `<style id="lme-look">`
    follows `lme-shared`. `<script type="application/json" id="lme-look-anim">` is added when there are
    animations, with `<` escaped.
  - `workers/render/runtime/page.ts`: before `scan()`, apply the look's animations.
- Create: `workers/render/runtime/look.ts` (`lookAnimAttrs(json: string)`).
- Test: `packages/renderer/test/render.test.ts` (extend), `workers/render/test/page-logic.test.ts` (extend)

**Interfaces:**
- Consumes: Task 1 `readLook`, `lookCss`, `lookFontQuery`, `lookAnims`.
- Produces: `lookAnimAttrs(json: string): { part: string; anim: string; delay: string; strength: string }[]`.
  - Invalid JSON gives `[]`.
  - Entries with an unknown preset or a bad part id are skipped.
  - The page sets `data-anim`, `data-anim-delay` and `data-anim-strength` on each `[data-part="<part>"]`.

- [ ] **Step 1: Write failing tests.**
  - A bundle with `look.json` renders a page whose head has `<style id="lme-look">` after `lme-shared`, and the
    font link includes `Pinyon+Script`.
  - With `content.look.fonts` set to a font choice, the look CSS has no `font-family`.
  - A look with `anim` renders `lme-look-anim`, and its JSON round-trips.
  - Without a look nothing changes: an existing snapshot test still passes.
  - `lookAnimAttrs('[{"part":"names","preset":"rise-by-word","delay":0.4,"strength":"gentle"}]')` gives
    `[{ part:'names', anim:'rise-by-word', delay:'0.4', strength:'gentle' }]`.
  - `lookAnimAttrs('nonsense')` and an entry with `preset:'evil'` give `[]`.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/renderer test render` and `pnpm --filter @linksmyevent/render test page-logic`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run both, then `pnpm --filter @linksmyevent/template-kit test` (the runtime size guard `RUNTIME_GZIP`). Expected: PASS.
- [ ] **Step 5:** Commit `feat: event pages wear the design's look`.

### Task 3: Parts in Simple and Céleste

**Files:**
- Modify:
  - `packages/template-kit/template/` (Simple, id `starter`): `template.json` `parts` and version `1.2.0`;
    `data-part` on the cover's line above the names, names, date and place, and on the functions, reply and
    footer sections.
  - `templates/celeste/`: `template.json` `parts` and version `1.2.0`; `data-part` per the board (envelope,
    cover, line above the names, names, date, place, frame, save the date, the celebrations, dress code, moments,
    reply); `check-report.json` regenerated with `pnpm check`.
- Test: `packages/template-kit/test/look-check.test.ts` (extend)

**Interfaces:**
- Produces: part ids, used by the editor, e2e and docs:
  - Céleste: `envelope`, `cover`, `above-names`, `names`, `date`, `place`, `frame`, `save-the-date`,
    `celebrations`, `dress-code`, `moments`, `reply`.
  - Simple: `above-names`, `names`, `date`, `place`, `celebrations`, `reply`, `footer`.

- [ ] **Step 1: Write the failing test:** both packages list parts, and each part id appears as `data-part` in their files.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/template-kit test look-check`. Expected: FAIL.
- [ ] **Step 3:** Add the markers and parts, bump both versions, run `pnpm check` in `templates/celeste` (it writes the report) and the Simple check.
- [ ] **Step 4:** Run the test and `pnpm --filter @linksmyevent/template-kit test`. Expected: PASS. The pages look the same (markers only).
- [ ] **Step 5:** Commit `feat(templates): parts to edit in Simple and Céleste`.

### Task 4: The look API

**Files:**
- Modify:
  - `packages/db/src/schema.ts`: `design_looks`; migration `0012_design_looks.sql`. The table has templateId
    (primary key), baseVersion, look (json), report (json), updatedBy (staff id) and updatedAt.
  - `packages/db/src/admin-queries.ts`: `getDesignLook`, `saveDesignLook`, `deleteDesignLook` and
    `highestVersion(db, templateId)`.
  - `workers/api/src/admin/routes.ts`: `PERMISSIONS` per Decisions, and the upload's guard set to
    `templates.upload`.
- Create: `workers/api/src/admin/looks.ts` (`registerLookRoutes`).
- Test: `workers/api/test/admin-look.test.ts`, `workers/api/test/admin-designs.test.ts` (the designer can no longer publish)

**Interfaces:**
- Consumes: Task 1 `LookSchema`, `readLook`; `checkUpload`, `bundleFromFiles`, `uploadProblem` and
  `saveDesignVersion` (template-kit/server, db); `renderEventPage`.
- Produces the routes. All need `templates.look`, except where noted.
  - `GET /v1/admin/templates/:slug/look` →
    `{ design: { slug, name, version }, parts, fonts, animations: boolean, look, report, dropped: string[] }`.
    `animations` is the `studio_animations` flag.
  - `PUT /v1/admin/templates/:slug/look` with `{ look }`. It saves on the live version, runs the checks and
    answers `{ look, report: { passed, checks } }`. It answers 400 when `anim` is used with the flag off.
  - `POST /v1/admin/templates/:slug/look/preview` with `{ look, palette?, highlight? }` → HTML.
    - The page is the wedding sample with the draft look; the highlight is an outline on `[data-part]`.
    - Response headers are `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
  - `POST /v1/admin/templates/:slug/look/submit` →
    `{ design: { id, version: '1.2.1', status } }`.
    - 409 if the draft is missing, failed, or not on the live version.
    - On success the draft is cleared.

- [ ] **Step 1: Write failing tests.** The setup gives Simple (`starter`, 1.2.0 in the test API) a `template_versions`
  row with a passing report.
  - A designer saves a look on Simple: 200, and `report.passed` is true with 10 checks, three marked
    "From version 1.2.0".
  - Without a stored report, the three show "Not on file for version 1.2.0", `passed` is false, and submit gives
    409.
  - A failing contrast look gives `passed: false` with the plain message, and submit gives 409.
  - The preview HTML contains `id="lme-look"`.
  - Submit makes `starter@1.2.1` in review (KV bundle has `look.json`; `template_versions` row); the live version
    is still 1.2.0.
  - The designer's Publish gives 403 "Your role can’t do this. Ask a super admin.". A `lead_reviewer`'s Publish
    gives 200.
  - After a new live version, submit gives 409 with the message, and GET lists `dropped` parts.
  - `anim` with the flag off gives 400 "Animations aren’t switched on yet."; with the flag on, 200.
  - A `support` staff member gives 403.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run admin-look admin-designs`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): the studio's look drafts, checks and review`.

### Task 5: The studio editor screen

**Files:**
- Create: `apps/admin/src/routes/StudioEditor.tsx` at `/designs/:slug/look` (board StudioEditor).
- Modify:
  - `apps/admin/src/main.tsx` (route);
  - `apps/admin/src/routes/Designs.tsx` ("Edit the look" per published design, for `templates.look`);
  - `apps/admin/src/admin.css`.

**Interfaces:**
- Consumes: Task 4 routes.

- [ ] **Step 1: Build the screen** to the board.
  - The top bar has:
    - "Studio · <name>";
    - "Version <live> · your changes are a look file on top of the design";
    - the checks count;
    - Undo (a stack of looks), "Save and check" and "Send for review" (enabled when the last check passed and
      nothing changed since).
  - Left: the Parts list (buttons; the chosen one has `aria-pressed`).
  - Middle: the preview (`<iframe sandbox="allow-scripts" srcDoc>`), refreshed 300 ms after a change. Phone,
    Tablet and Computer set 390, 768 and 1280 px.
  - Right: tabs Look and Animation (Animation only when `animations`), "Selected: <part>".
  - Look controls:
    - Colours: Background, Words, Accent, Lines (each a colour input with "Clear");
    - Font: a select with "As designed" and `LOOK_FONTS`;
    - "Size N px" and "Space around N px": number inputs with − and + buttons;
    - "Line up": Left, Centre, Right.
  - Animation controls:
    - Fade up / Words appear / Gentle float / None, each with its line;
    - "Starts after N s", and Strength: Soft, Medium, Strong;
    - "Play it" (reloads the preview);
    - the note "Always off for guests whose phone asks for less motion."
  - Failed checks list their messages.
  - "Send for review" says "Sent for review as version 1.2.1. A lead reviewer publishes it in Designs."
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/admin typecheck` and `pnpm --filter @linksmyevent/admin build`. Expected: PASS.
- [ ] **Step 3:** Commit `feat(admin): the studio visual editor`.

### Task 6: Design team accounts

**Files:**
- Modify:
  - `packages/db/src/schema.ts`: `STAFF_ROLES` adds `lead_reviewer`; `staff.removedAt`; table `staff_invites`
    (id `sti_`, email, role `designer|lead_reviewer`, tokenHash unique, invitedBy, expiresAt, acceptedAt,
    createdAt). Migration `0013_design_team.sql`.
  - `packages/db/src/admin-queries.ts`: `getStaffRow` ignores removed staff; team queries.
  - `packages/content/src/ids.ts`: `sti`.
  - `workers/api/src/email.ts`: `staffInviteEmail(to, role, url)`.
  - `workers/api/src/admin/routes.ts`: the guard lets `/v1/admin/team/accept` through without a staff row.
- Create:
  - `workers/api/src/admin/team.ts`;
  - `apps/admin/src/routes/Join.tsx` (`/join`);
  - `apps/admin/src/routes/People.tsx` tab "Design team" (board StudioTeam).
- Test: `workers/api/test/admin-team.test.ts`

**Interfaces:**
- Produces:
  - `GET /v1/admin/team` → `{ members: [{ staffId, name, email, role }], invites: [{ id, email, role, expiresAt }] }`.
  - `POST /v1/admin/team/invites` `{ email, role }` → 201. An email already on the team gives 409 "This person is
    already on the team."; a second pending invite to the same email replaces the first.
  - `DELETE /v1/admin/team/invites/:id`.
  - `PATCH /v1/admin/team/:staffId` `{ role }` (designer ↔ lead_reviewer only).
  - `DELETE /v1/admin/team/:staffId` (sets `removedAt`; never a super admin).
  - `POST /v1/admin/team/accept` `{ token }` → `{ ok: true }`.
  - All need `team.manage`, except accept.

- [ ] **Step 1: Write failing tests.**
  - The super admin invites `joel@linksmyevent.com` as designer: the email's link holds a token; the stored hash
    is not the token.
  - Joel signs in at the admin origin and accepts:
    - a staff row with role `designer`;
    - 2-step required next (403 `two_step_required` on `/v1/admin/templates`).
  - Accepting refuses:
    - a second time: 410 "This invite was already used.";
    - after 7 days: 410 "This invite has expired. Ask for a new one.";
    - signed in as another email: 403 "This invite is for another email address. Sign in with that one."
  - In every refused case, no staff row is made.
  - Change role to `lead_reviewer` → `/v1/admin/me` `can['templates.publish']` true.
  - Remove → the old session gets 403 `not_staff` everywhere.
  - A designer calling `/v1/admin/team` gets 403.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run admin-team`. Expected: FAIL.
- [ ] **Step 3:** Implement the API, then the People tab (table: Person, Role, Status, Actions; "Invite a designer" with Work email and the two role cards; "The invite works for 7 days.") and `/join` (sign in if needed, accept, then the 2-step setup).
- [ ] **Step 4:** Run the test, `pnpm --filter @linksmyevent/admin typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: design team accounts (designer and lead reviewer)`.

### Task 7: e2e, docs and the final review

**Files:**
- Create: `e2e/studio-look.mjs` (`pnpm e2e:studio-look`).
- Modify:
  - `packages/db/scripts/seed-sql.ts`: each seeded design also gets its `template_versions` row, with the
    folder's `check-report.json` as the report, so the local studio can carry checks 7, 9 and 10.
  - `docs/status.md`, `docs/03-template-spec.md` (look file and parts), `docs/02-data-model.md`,
  `docs/04-design-system.md`, `docs/07-launch.md` (section K: Cloudflare Access for designers; the
  `studio_animations` flag waits for the licence).

- [ ] **Step 1: Write `e2e/studio-look.mjs`.**
  - The seeded super admin signs in (`e2e/lib/staff.mjs`) and opens Designs → Céleste → "Edit the look".
  - Choose Names; set Words to `#5A2A10` and Size 64; "Save and check" → "10 of 10 checks passed"; "Send for
    review" → the message.
  - In Designs, publish 1.2.1.
  - The page server's demo of `celeste@1.2.1` has `#lme-look` with `#5A2A10`.
- [ ] **Step 2:** Run `node e2e/with-stack.mjs node e2e/studio-look.mjs`. Expected: "Studio look passed".
- [ ] **Step 3:** Run `pnpm test && pnpm typecheck && pnpm lint`, and e2e `studio` (upload) and `couple-flow`. Expected: green.
- [ ] **Step 4:** Docs; final self-review; push.
