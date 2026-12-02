# Page Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Couples get page settings (photo downloads, names on photos, a password, a "Bigger text" button, "Let Google show my page"), a save-the-date that turns into the full invitation on the same link, a choice of colours and fonts, and page stats.

**Architecture:**
- **Schema first.** Every feature goes into the content schema first (golden rule 1). New fields are optional, so stored drafts and live pages from before keep working without a migration. Small helpers give the defaults.
- **Shared, not per design.** The renderer draws what is shared by every design: the password page, the save-the-date and the robots tag. The guest page script (`workers/render/runtime/page.ts`) adds the shared behaviour: the photo viewer with download, the Bigger text button and the scratch card.
- **Settings apply at once.** They change the live page right away by patching its published snapshot, without publishing other unpublished edits.
- **Password.** The page password is stored hashed outside the content, in D1 and in the snapshot, never in what designs can read.
- **Stats.** Visits are written by the page server to Workers Analytics Engine and read by the API through Analytics Engine's SQL API.

**Tech Stack:** Zod, LiquidJS renderer, Hono Workers (render, API, site), WebCrypto (PBKDF2, HMAC, SHA-256), Workers rate limiting, Workers Analytics Engine, React account app, Vitest, Playwright scripts.

**Spec:**
- `docs/superpowers/plans/2026-11-30-build-roadmap.md` Part 5.
- Boards AccountSettings(Desk), GuestPassword, GuestAlbum, GuestSimple, AccountSaveDate, GuestSaveDate, LookPicker and PageStats.
- `docs/05-decisions-and-risks.md` (GSAP).

## Decisions (the owner can overturn any of them)

1. **Settings apply to a live page at once.** Saving page settings, the password or the save-the-date switch changes what guests see immediately. Other unpublished edits stay unpublished.
2. **The password is stored hashed**, as the roadmap says: PBKDF2-SHA256 with 100,000 rounds and a random salt. So the account cannot show it again, only replace it. The board shows the password in the field; the field here is empty with "A password is set". Guests' typing is compared without capital letters or spaces at the ends ("Marigold" works for "marigold").
3. **Password pages are always hidden from Google.** Photo files keep their unguessable addresses and are not behind the password. Replies need the password.
4. **The save-the-date is opt-in.** A new page still starts as the full invitation. Linksmyevent draws it for every design (the design's colours and fonts), so designs need no new files. The photo strip shows the first four album photos. Replies are closed while it is on.
5. **"Bigger text"** (easy mode on) puts a button on the page. Tapping it makes everything about 20% bigger, and the phone remembers it.
6. **Fonts.** A design may offer up to three font choices besides "As designed". Simple gets "Classic serif" and "Easy for elders to read"; Céleste gets "Easy for elders to read" and "Modern and plain". The design team can change these.
   The opening animation picker appears only for designs that offer more than one opening. None does today, so the GSAP-or-Motion question stays with the owner until one does.
7. **Stats use Workers Analytics Engine.** It is part of Workers and is not billed today; the free plan includes 100,000 visits and 10,000 reads a day.
   - **Owner action:** to switch stats on, create an API token with "Account Analytics: Read" and run `wrangler secret put CF_ANALYTICS_TOKEN` for the API. Until then the stats screen says visit counts will appear once it is switched on, and the reply rate still shows.
   - **People:** a visitor is a hash of their connection, salted with a random value that changes every day and is thrown away after two days. Counts never use cookies or names.
   - **Where visitors came from:**
     - Instagram and Facebook are known from the in-app browser.
     - WhatsApp is known from the `?s=wa` our WhatsApp buttons add, or Android's WhatsApp referrer.
     - Any other referrer is "Other websites"; no referrer is "Direct".
   - **Not counted:** link previews and robots.
   - **"All time"** is the last 90 days, which is as long as Analytics Engine keeps data.

## Global Constraints

- Golden rule 1: schema first, then renderer, then the account. Every new content field is optional and read through a helper with defaults.
- Pages stay within 1 MB (premium 2 MB); `pnpm template:check` passes on Simple and Céleste (`CHROME_PATH=/opt/pw-browsers/chromium`).
- Never log or return a password or its hash. Never log guests' names or phones.
- Guest pages: CSP unchanged (forms post to `'self'`, images `'self' data: blob:`). Reduced motion respected (no scratch animation, the viewer still works).
- Plain words from the boards. Phone first, 44 px targets, real buttons, labels and switches (`role="switch"` like the existing settings).
- New rate limit: render worker `PASS_LIMITER`, namespace `"1004"`, 10 tries per 60 s per IP and page, in dev, staging and production.
- Design versions: Simple and Céleste go to `1.1.0` (their files change); the seed reads `template.json`.
- No new dependencies. No paid services beyond Workers (Analytics Engine is included).
- Commits end with the session's two attribution lines.

## Review Focus

1. **A guest's phone does not keep the password cookie** (private mode, blocked cookies). After a correct password, the page should say why it asks again instead of silently looping. Task 5 tests `?pw=1` without a cookie.
2. **The couple changes the password.** Guests who typed the old one must type the new one. Task 5 tests that a cookie made for the old hash fails.
3. **The save-the-date is switched off while guests still have the cached page.** The next load shows the full invitation. Task 4 tests that a settings change moves the snapshot's `publishedAt`, which is the page cache key.
4. **Pages and drafts made before this part** (no `saveTheDate`, no `indexable`, no `look.fonts`) must render exactly as before. Task 2 renders content without the new fields.
5. **A font choice the current design doesn't offer** (chosen on Céleste, then switched to Simple) falls back to "As designed" without an error. Task 7 tests an unknown `look.fonts`.

---

### Task 1: The content contract

**Files:**
- Modify: `packages/content/src/schema.ts`, `packages/content/src/defaults.ts`, `packages/content/src/index.ts`
- Create: `packages/content/src/page-settings.ts`
- Test: `packages/content/test/page-settings.test.ts`

**Interfaces:**
- Produces:
  - `EventContentSchema` changes:
    - `settings`: `{ showCountdown, easyMode, indexable: z.boolean().optional() }`. The unused `password` field is removed; the hash lives outside content.
    - Top level: `saveTheDate: SaveTheDateSchema.optional()`.
    - `look.fonts`: `z.string().regex(/^[a-z0-9-]{1,40}$/).optional()`.
  - `SaveTheDateSchema` is `z.object({ on: z.boolean(), scratch: z.boolean(), photoStrip: z.boolean(), countdown: z.boolean() })`, with `type SaveTheDate`.
  - `saveTheDateOf(content: EventContent): SaveTheDate` is `{ on: false, scratch: true, photoStrip: true, countdown: true, ...content.saveTheDate }`.
  - `PageSettingsSchema` is `z.object({ allowDownload, watermark, easyMode, indexable: z.boolean(), saveTheDate: SaveTheDateSchema }).partial().strict()`, with `type PageSettings`.
  - `applyPageSettings(content: EventContent, s: PageSettings): EventContent`. It sets:
    - `album.allowDownload` and `album.watermark`
    - `settings.easyMode` and `settings.indexable`
    - `saveTheDate`
  - `PagePasswordSchema` is `z.object({ password: z.string().trim().min(4, 'Use at least 4 letters or numbers.').max(40, 'Use up to 40 letters or numbers.').nullable() })`.
  - `defaultContent` writes `settings.indexable: false` and no `saveTheDate`.

- [ ] **Step 1: Write the failing tests** in `page-settings.test.ts`, using the sample `packages/content/samples/wedding-5-functions.json`:
  - `saveTheDateOf gives the defaults for older pages`: content without `saveTheDate` gives `{ on: false, scratch: true, photoStrip: true, countdown: true }`.
  - `applyPageSettings changes only what it is given`:
    - With `{ allowDownload: true, indexable: true }`, `album.allowDownload` and `settings.indexable` become true.
    - Everything else is `toEqual` the input, except those two paths.
  - `applyPageSettings turns the save-the-date on`: `saveTheDateOf(result).on === true`.
  - `PageSettingsSchema refuses unknown fields`: `{ password: 'x' }` fails (strict).
  - `PagePasswordSchema`:
    - `'abc'` fails with `Use at least 4 letters or numbers.`
    - `'  marigold '` parses to `'marigold'`.
    - `null` passes.
  - `older content still parses`: the sample with `settings.password` removed, and no `saveTheDate` or `indexable`, passes `EventContentSchema`.
- [ ] **Step 2: Run, expect FAIL** — `pnpm --filter @linksmyevent/content test -- page-settings` → missing exports.
- [ ] **Step 3: Implement** the schema changes, `page-settings.ts` and the exports. Typecheck every package (`pnpm typecheck`). Fix any reader of `settings.password` (there is none outside the schema).
- [ ] **Step 4: Run, expect PASS** — `pnpm --filter @linksmyevent/content test` and `pnpm typecheck` are green.
- [ ] **Step 5: Commit** — `feat(content): page settings, save-the-date and font choice in the contract`

### Task 2: The renderer reads the settings

**Files:**
- Modify: `packages/renderer/src/render.ts`, `packages/renderer/src/security.ts`, `packages/renderer/src/dates.ts`
- Modify: `workers/render/src/app.ts` (headers, `hidden` for demo pages)
- Test: `packages/renderer/test/settings.test.ts`, `workers/render/test/render.test.ts`

**Interfaces:**
- Consumes: Task 1's fields and `saveTheDateOf`.
- Produces:
  - `RenderRuntime.hidden?: boolean` keeps the page out of search engines whatever the setting (password, demo).
  - `searchable(content, runtime): boolean` is `content.settings.indexable === true && !runtime.hidden && !runtime.preview && !runtime.demo`.
  - The robots meta is `index, follow` when searchable, else `noindex, nofollow`.
  - `eventPageHeaders({ indexable }: { indexable?: boolean } = {})` sends `X-Robots-Tag: noindex, nofollow` unless indexable.
  - `<html data-easy-button="true">` when `settings.easyMode`. It replaces today's `data-easy="true"`, which the guest's tap now sets.
  - Renderer CSS (one inline `<style id="lme-shared">`):
    - `html[data-easy="true"] body{zoom:1.2}`
    - the `.lme-easy` button and the `.lme-viewer` dialog styles, using the palette's `--bg`, `--ink` and `--accent`
  - The runtime JSON gains:
    - `easyButton: boolean`
    - `album: { allowDownload: boolean, watermark: boolean, line: string, photos: { id: string, src: string, alt: string, w: number, h: number }[] }`
    - Each `src` is `runtime.mediaUrl(ref, 1600)`.
  - `watermarkLine(content): string` (in `dates.ts`) gives `"Anu & Rahul · 14 Feb 2027"`: names joined with " & ", then the main date as `d MMM yyyy` (en-IN, event time zone).

- [ ] **Step 1: Write the failing tests** in `packages/renderer/test/settings.test.ts`, rendering the starter bundle:
  - `pages stay hidden from Google by default`: the HTML has `content="noindex, nofollow"`.
  - `"Let Google show my page" lets search engines in`: with `indexable: true`, the meta is `index, follow`. With the same content plus `hidden: true`, it is back to noindex.
  - `easy mode adds the Bigger text button, not bigger text`: `data-easy-button="true"` is present and `data-easy=` is not.
  - `the album photos reach the page script`: the runtime JSON's `album.photos` has the sample's photo count, `src` ends with `/1600.webp`, and `line` is `"Priya & Rahul · …"`, matching the sample's names.
  - **Review Focus 4:** `pages from before this part render as before`. With content lacking `indexable`, `saveTheDate` and `look.fonts`, the page renders with noindex and no `data-easy-button`.
  - In `workers/render/test/render.test.ts`:
    - `an indexable live page drops the robots header`: a snapshot with `indexable: true` has no `x-robots-tag`.
    - `demo pages stay hidden`: `/_demo/starter` keeps the noindex header and meta.
- [ ] **Step 2: Run, expect FAIL** — `pnpm --filter @linksmyevent/renderer test -- settings` and `pnpm --filter @linksmyevent/render test -- render`.
- [ ] **Step 3: Implement** the renderer and worker changes. The worker passes `{ indexable: searchable(...) }` to the headers and `hidden: true` on `/_demo`.
- [ ] **Step 4: Run, expect PASS** — both packages' tests are green, and `pnpm typecheck` is clean.
- [ ] **Step 5: Commit** — `feat(renderer): Google switch, Bigger text button and album data for the page script`

### Task 3: The guest page script: photo viewer and Bigger text

**Files:**
- Create: `workers/render/runtime/photos.ts`, `workers/render/runtime/easy.ts`
- Modify: `workers/render/runtime/page.ts`
- Test: `workers/render/test/page-logic.test.ts`

**Interfaces:**
- Consumes: the runtime JSON `easyButton` and `album` (Task 2).
- Produces:
  - `photoIndexForSrc(photos: { id: string }[], src: string): number` is the index of the photo whose id appears in `src`, or `-1`.
  - `downloadName(line: string, index: number): string` turns `"Anu & Rahul · 14 Feb 2027"` and `2` into `anu-rahul-3.jpg`.
  - `easyKey(eventId: string): string` is `lme.easy:<eventId>`.
  - `nextEasy(on: boolean): boolean`.
  - In `page.ts`:
    - **Bigger text:** when `easyButton`, a fixed `<button class="lme-easy" aria-pressed>` "Aa Bigger text" toggles `html[data-easy]` and remembers it in `localStorage`, guarded by try/catch.
    - **Photo viewer:** a click on an image inside `#album` whose src matches a photo opens `<dialog class="lme-viewer" aria-label="Photos">`. It has:
      - the 1600 px image
      - "`n` of `N`"
      - Back and Next buttons (also ← and →), Close, and Escape
      - the names line on the photo when `watermark`
      - Download when `allowDownload`
    - **Download:** draws the photo on a canvas, adds the names line in the bottom-right corner when `watermark`, and saves a JPEG as `downloadName`. Without the names line it uses a plain `<a download>`.

- [ ] **Step 1: Write the failing tests** in `page-logic.test.ts`:
  - `photoIndexForSrc finds the photo in a page or preview address`: `'/_m/evt_1/med_b/800.webp'` gives 1; `'https://api/…/med_b/400.webp?exp=1&sig=x'` gives 1; an unknown address gives -1.
  - `downloadName`: `('Anu & Rahul · 14 Feb 2027', 2)` gives `'anu-rahul-3.jpg'`; `('', 0)` gives `'photo-1.jpg'`.
  - `easy`: `easyKey('evt_1')` is `'lme.easy:evt_1'`, and `nextEasy(false)` is `true`.
- [ ] **Step 2: Run, expect FAIL** — `pnpm --filter @linksmyevent/render test -- page-logic`.
- [ ] **Step 3: Implement** the modules and the `page.ts` wiring. Build with `node workers/render/scripts/build-runtime.mjs`.
- [ ] **Step 4: Run, expect PASS** — `pnpm --filter @linksmyevent/render test` is green and the runtime builds. The UI is covered by Task 8's e2e.
- [ ] **Step 5: Commit** — `feat(render): photo viewer with download and names, and the Bigger text button`

### Task 4: The API saves settings and changes the live page at once

**Files:**
- Modify: `workers/api/src/routes/events.ts`; `packages/db/src/queries.ts` if a helper is needed
- Test: `workers/api/test/page-settings.test.ts`

**Interfaces:**
- Consumes: `PageSettingsSchema` and `applyPageSettings` (Task 1).
- Produces: `PUT /v1/events/:id/settings` (editor) with a `PageSettings` body.
  - It saves `applyPageSettings(draft, body)` to the draft.
  - When the page is live, it writes the live snapshot with `content: applyPageSettings(snapshot.content, body)` and `publishedAt: now`, which is the new edge cache key.
  - When the draft had no other unpublished changes before, the event's `publishedAt` becomes its new `updatedAt`, so "unpublished changes" stays off.
  - It answers `{ event: EventView }`.
  - `liveSnapshotPatch(env, eventId, patch: (s: PublishedSnapshot) => PublishedSnapshot): Promise<boolean>` is a shared helper in `events.ts`; Task 5 reuses it.

- [ ] **Step 1: Write the failing tests** (`testApi`):
  - `settings reach the draft of a page that is not live`: `allowDownload` is true in `GET /v1/events/:id`.
  - `settings change the live page at once, and only them`:
    - Publish, then save a story edit as a draft without publishing, then `PUT settings { easyMode: true }`.
    - The KV snapshot's `content.settings.easyMode` is true, its `content.story` is unchanged (the draft edit did not go live), and `publishedAt` changed (**Review Focus 3**).
  - `a settings change alone leaves no unpublished changes`: publish, then `PUT settings`, and `hasUnpublishedChanges` is false.
  - `save-the-date on and off reach the live page`: `saveTheDate.on` in the snapshot toggles.
  - `settings need an editor`: a viewer co-editor gets 404, as for `PUT content`; an unknown field gets 400.
- [ ] **Step 2: Run, expect FAIL** — `pnpm --filter @linksmyevent/api test -- page-settings` → 404.
- [ ] **Step 3: Implement** the route and `liveSnapshotPatch`.
- [ ] **Step 4: Run, expect PASS** — `pnpm --filter @linksmyevent/api test` is green.
- [ ] **Step 5: Commit** — `feat(api): page settings change the live page at once`

### Task 5: The page password

**Files:**
- Create: `packages/renderer/src/password.ts`, `packages/renderer/src/gate.ts`, `packages/db/migrations/0005_*.sql` (generated)
- Modify:
  - `packages/db/src/schema.ts` (`events.passwordHash`) and `packages/db/src/queries.ts`
  - `packages/renderer/src/publish.ts` (`passwordHash?` in the snapshot) and `packages/renderer/src/index.ts`
  - `workers/api/src/routes/events.ts`: publish carries the hash; `PUT /v1/events/:id/password`; `hasPassword` in `eventView`.
  - `workers/render/src/app.ts`, `workers/render/src/env.ts`, `workers/render/wrangler.toml` (PASS_LIMITER in three places)
  - `apps/site/worker/route.ts` (`_pass`)
- Test: `packages/renderer/test/password.test.ts`, `workers/api/test/page-settings.test.ts`, `workers/render/test/password.test.ts`, `apps/site/worker/route.test.ts`

**Interfaces:**
- Consumes: `PagePasswordSchema` (Task 1); `liveSnapshotPatch` (Task 4).
- Produces:
  - `hashPagePassword(password: string): Promise<string>` returns `pbkdf2$100000$<salt b64>$<hash b64>`.
    - The input is normalised with `normalisePassword(p) = p.trim().toLowerCase()`.
  - `checkPagePassword(password: string, stored: string): Promise<boolean>` is constant-time.
  - `passCookieName(eventId) = 'lme_pass_' + eventId`.
  - `makePassCookie(stored: string, eventId: string, exp: number): Promise<string>` returns `<exp>.<hex HMAC-SHA256(key = stored, msg = eventId + '.' + exp)>`.
  - `checkPassCookie(stored, eventId, value, now = Date.now()): Promise<boolean>`.
  - `renderPasswordPage({ bundle, content, runtime, error, noCookie }): string` (`gate.ts`). It uses the palette vars and the design's fonts and is noindex. It shows:
    - the date (`date_local` long), the names, "This page has a password", "It came with your invitation."
    - a form `method="post" action="/_pass"` with a hidden `e` field and the labelled "Password" field, plus "Open the page"
    - "You type it once. This phone remembers it."
    - error: "That’s not the password. Check your invitation, or ask {first names joined by ' or '}."
    - noCookie: "Your phone didn’t keep the password. Allow cookies for this page, or type it each time."

    It shows nothing else of the page.
  - **API**
    - `PUT /v1/events/:id/password` (owner role) with body `PagePasswordSchema`. It stores `hashPagePassword(p)` or null, and patches the live snapshot's `passwordHash`.
    - `eventView` gains `hasPassword: boolean`. Neither the hash nor the password is ever in a response.
  - **Render worker**
    - **The page:** if `snapshot.passwordHash` and the cookie fails, it answers 401 with the password page, `no-store`, `noindex`, and `noCookie` when the URL has `pw=1`.
    - **Protected pages:** they are served `Cache-Control: private, max-age=60` and always noindex (`hidden: true`).
    - **`POST /_pass`:**
      - `PASS_LIMITER` key `` `${ip}:${eventId}` `` gives 429 with the password page.
      - A right password sets `lme_pass_<id>` (`HttpOnly; SameSite=Lax; Path=/; Max-Age=15552000`, plus `Secure` on https) and answers 303 to the page URL with `?pw=1`.
      - A wrong one answers 401 with the error.
    - **`POST /_rsvp`** on a protected page without a good cookie gets 403 `{ error: { code: 'password', message: 'Please open the page with its password first.' } }`.
  - **Site worker:** `_pass` is in `EVENT_PAGE_PATHS`.

- [ ] **Step 1: Write the failing tests.**
  - **Renderer** (`password.test.ts`):
    - `the right password opens, a wrong one doesn't`: hash `'marigold'`; `' Marigold '` is true; `'marigolds'` is false.
    - `two hashes of one password differ` (random salt).
    - `the cookie works until it ends`: valid now, false after `exp`.
    - **Review Focus 2:** `a cookie for the old password fails after a change`.
    - `a forged cookie fails`.
    - `the password page shows no part of the page`: the sample's venue names are absent; the names and the form are present; the error text names the couple.
  - **API:**
    - `a password is stored hashed and never sent back`: the D1 `password_hash` starts with `pbkdf2$`; responses contain no `pbkdf2` and no password; `hasPassword` is true.
    - `a live page gets the password at once`: the snapshot has `passwordHash`.
    - `the password can be removed`: null.
    - `a short password is refused`: 400 with the message.
    - `only the owner sets it`: an editor co-editor gets 404 (`eventFor(c, 'owner')`).
  - **Render worker** (`password.test.ts`):
    - `a password page asks first`: 401, the form, `cache-control` no-store, `x-robots-tag` noindex.
    - `the right password lets the guest in`: 303 to `…?pw=1` and a cookie. Then GET with the cookie gives 200 with the page, `private, max-age=60`, and noindex even when `indexable`.
    - `a wrong password says so`: 401 with the error text.
    - **Review Focus 1:** `the phone kept no cookie`: GET `?pw=1` without a cookie shows the noCookie text.
    - `guessing is limited`: the limiter refuses, giving 429.
    - `replies need the password`: `/_rsvp` without a cookie gives 403 `password`.
  - **Site worker:** `/_pass` routes to `event`.
- [ ] **Step 2: Run, expect FAIL** — renderer, API, render and site tests.
- [ ] **Step 3: Implement.** Generate the migration with `pnpm --filter @linksmyevent/db generate` (column `password_hash`, nullable). Apply it locally with `pnpm --filter @linksmyevent/db migrate:local`.
- [ ] **Step 4: Run, expect PASS** — `pnpm test` and `pnpm typecheck` are green.
- [ ] **Step 5: Commit** — `feat: a page password, stored hashed, asked once per phone`

### Task 6: The save-the-date

**Files:**
- Create: `packages/renderer/src/save-the-date.ts`, `workers/render/runtime/scratch.ts`
- Modify:
  - `packages/renderer/src/render.ts`: it hands over to the save-the-date when on.
  - `workers/render/runtime/page.ts`: the scratch card.
  - `workers/api/src/routes/public-rsvp.ts`
- Test: `packages/renderer/test/save-the-date.test.ts`, `workers/render/test/page-logic.test.ts`, `workers/api/test/rsvp.test.ts`

**Interfaces:**
- Consumes: `saveTheDateOf` (Task 1); `searchable` (Task 2).
- Produces:
  - `renderEventPage` returns `renderSaveTheDate(input)` when `saveTheDateOf(content).on`. The page uses the palette vars, the design's first font for headings, the same head, robots and runtime JSON as a page, and `page.js`. It shows:
    - "Save the date", the names, then the occasion line from `SAVE_THE_DATE_LINE`:
      - wedding: 'are getting married'
      - engagement: 'are getting engaged'
      - anniversary: 'are celebrating their anniversary'
      - birthday: 'is celebrating a birthday'
      - baby_shower: 'is having a baby shower'
      - festive and other: 'invite you to celebrate'
    - the date as `dd · MM · yyyy`, then "Weekday · City" (city when set)
    - **Scratch, when on:** `<div class="lme-scratch" data-lme-scratch>` holds the date, with a "Cover it again" button. Without the script the date simply shows.
    - **Countdown, when on:** days, hours, min and sec, using the existing countdown markup that `page.ts` already recounts.
    - **Photo strip, when on and the album has photos:** the first four album photos (`img` 400 with `img_srcset`) in a vertical strip.
    - "The full invitation, with every function, is on its way."
    - "{page address without https://} · the same link will show the full invitation"
  - `scratchedShare(alpha: Uint8ClampedArray, step = 4): number` is the share of transparent pixels (0–1). The card clears itself past `0.45`. With reduced motion there is no cover at all.
  - The RSVP endpoint answers 409 `{ code: 'not_open', message: 'Replies open with the full invitation.' }` while the live snapshot is a save-the-date.

- [ ] **Step 1: Write the failing tests.**
  - **Renderer:**
    - `a save-the-date shows the names and the date, not the functions`: "Save the date", the names and `10 · 03 · 2027` (sample date as dd · MM · yyyy) are there; no venue name and no `<form`.
    - `scratch, countdown and photo strip follow their switches`: with each off, its markup is absent. The strip shows at most 4 images and is absent with no photos.
    - `the occasion line fits the occasion`: birthday gives 'is celebrating a birthday'.
    - `a save-the-date is hidden from Google unless the couple allows it`.
  - **Page logic:** `scratchedShare` of all-zero alpha is 1, of all-255 is 0, of half-and-half is ≈0.5.
  - **RSVP:** `replies wait for the full invitation`: a snapshot with `saveTheDate.on` gives 409 `not_open`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the renderer page, the scratch behaviour in `page.ts` (a canvas over the date, cleared by pointer moves) and the RSVP check.
- [ ] **Step 4: Run, expect PASS** — renderer, render and API tests are green.
- [ ] **Step 5: Commit** — `feat: a save-the-date on the same link, turned into the invitation in one tap`

### Task 7: Fonts (and the opening, where a design offers one)

**Files:**
- Modify:
  - `packages/renderer/src/manifest.ts` (`fontChoices`) and `packages/renderer/src/render.ts`
  - `packages/template-kit/template/{template.json,styles.css}`: Simple 1.1.0, font vars, its `[data-easy]` rules removed
  - `templates/celeste/{template.json,styles.css}`: Céleste 1.1.0, font vars
  - `workers/api/src/routes/events.ts` and `workers/api/src/routes/public-make.ts`: `fontChoices` in both design lists
  - `apps/app/src/lib/types.ts` (`TemplateInfo.fontChoices`)
- Test: `packages/renderer/test/fonts.test.ts`, template checks

**Interfaces:**
- Produces:
  - `FontChoiceSchema` is `{ id: /^[a-z0-9-]{1,40}$/, name: 1–40, hint: 0–80, query: the existing fontQuery regex, vars: record of '--font-display' | '--font-body' to a CSS font-family string matching /^[A-Za-z0-9 ,'"-]{1,120}$/ }`.
  - The manifest gets `fontChoices: z.array(FontChoiceSchema).max(3).default([])`.
  - The renderer: when `look.fonts` names a choice of this design, the head loads the design's fonts and the choice's `query`, and `:root` gets the choice's vars after the palette vars. An unknown id is ignored.
  - Designs read `var(--font-display, <their own>)` and `var(--font-body, <their own>)` wherever they set a font family.
  - The choices:
    - **Simple:**
      - `classic` "Classic serif": Lora for both
      - `easy` "Easy for elders to read": Atkinson Hyperlegible for both
    - **Céleste:**
      - `easy` "Easy for elders to read": Cormorant Garamond for display, Atkinson Hyperlegible for body
      - `modern` "Modern and plain": Jost for both

- [ ] **Step 1: Write the failing tests** in `fonts.test.ts`:
  - `a font choice loads its fonts and sets its variables`: with Céleste's bundle and `look.fonts: 'modern'`, the head includes `family=Jost` and `--font-display:` with Jost.
  - **Review Focus 5:** `a choice this design doesn't offer is ignored`: `look.fonts: 'classic'` on Céleste renders as designed (no `Jost`, no `--font-display`).
  - `the manifest refuses more than three choices` and `a font name with a brace`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Bump both designs to `1.1.0`. Run `pnpm dev:data` so local KV has them.
- [ ] **Step 4: Run, expect PASS.** `pnpm --filter @linksmyevent/renderer test` is green. `CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check packages/template-kit/template` and `… templates/celeste` pass, including page weight.
- [ ] **Step 5: Commit** — `feat: font choices per design; Simple and Céleste offer two each`

### Task 8: The account: page settings, save-the-date and look

**Files:**
- Create: `apps/app/src/routes/PageSettings.tsx`, `apps/app/src/routes/SaveTheDate.tsx`, `apps/app/src/routes/Look.tsx`, `e2e/page-settings.mjs`
- Modify:
  - `apps/app/src/main.tsx`: routes `/page/settings`, `/page/save-the-date`, `/page/look` inside the Shell.
  - `apps/app/src/lib/queries.ts`: `usePageSettings(id)` and `usePagePassword(id)` mutations.
  - `apps/app/src/routes/More.tsx` and `apps/app/src/routes/MyPage.tsx`: list rows "Page settings", "Save-the-date", "Colours, fonts and opening".
  - `apps/app/src/lib/words.ts`: the WhatsApp links the account makes add `?s=wa` to the page address (for Task 9's sources).
  - `apps/app/src/styles/app.css` and `package.json` (`e2e:page-settings`).

**Interfaces:**
- Consumes: Tasks 4, 5 and 7 (endpoints and `fontChoices`), and `EventView.hasPassword`.
- Produces the screens, in the boards' words:
  - **Page settings:** "Page settings" / "Who can open your page, and what guests can do with your photos."
    - **Photo album:** switches "Guests can download photos" and "Add your names on each photo", with a sample line.
    - **Password:**
      - "Ask guests for a password", then "The password". When one is set, the placeholder is "A password is set. Type a new one to change it."
      - The hint: "Send it with your invitation, for example “Password: marigold”. Change it any time."
      - Turning the switch off removes the password.
    - **Easy mode:** "Show the “Bigger text” button".
    - **Google:** "Let Google show my page".
    - **"Save changes":** sends the settings and, when changed, the password. Toast: "Saved. Your page has the new settings."
  - **Save-the-date:**
    - "Save-the-date" / "Send a short page months early. When you are ready, the same link becomes the full invitation."
    - A small preview card, and switches for scratch, photo strip and countdown with the board's sub-lines.
    - "Turn it into the full invitation" ("Replies open when the full invitation goes live.") and the start button "Start as a save-the-date" (my words, since the board starts already on).
    - After turning it off: "Your full invitation is live", "Tell guests on WhatsApp" and "Go back to the save-the-date".
  - **Look:**
    - "Colours, fonts and opening" / "{Design} offers these. Every design offers its own."
    - Radio groups: Colours (the palettes), Fonts ("As designed" plus the design's choices), and Opening, shown only when `editable.introAnimation` and more than one opening.
    - "Guests who ask their phone for less motion always see the page without the opening."
    - "Save and publish" saves the look and publishes a live page.

- [ ] **Step 1: Write the failing e2e** `e2e/page-settings.mjs` (with the stack). Make and publish a page with `makePage` from `e2e/lib/couple.mjs`, then:
  1. **Settings and password:** in Page settings, turn on downloads, names on photos, the password `marigold`, Bigger text and Google, then Save changes.
  2. **The guest, in a fresh context:**
     - The password page shows; `wrong` gives the error; `Marigold` opens the page.
     - A reload doesn't ask again.
     - The robots meta stays noindex (password).
     - "Bigger text" sets `html[data-easy="true"]` and survives a reload.
  3. **The photo viewer:** upload one photo in Photos first (as the couple flow does). A tap on it in the album opens "1 of 1" with Download.
  4. **Save-the-date:**
     - Switch it on; the guest page shows "Save the date" and no reply form.
     - "Turn it into the full invitation": the guest page shows the function and the reply button.
  5. **Fonts:** choose "Easy for elders to read"; after publishing, the guest page's `:root` style has `Atkinson Hyperlegible`.
  6. **Without a password:** turn the password off. The guest page opens directly, and the robots meta is `index, follow` because Google is on.
- [ ] **Step 2: Run, expect FAIL** — `pnpm e2e:page-settings` → no Page settings row.
- [ ] **Step 3: Implement** the screens, routes, rows, queries and `?s=wa`.
- [ ] **Step 4: Run, expect PASS** — `pnpm e2e:page-settings`, `pnpm --filter @linksmyevent/app typecheck`, `pnpm e2e:stack node e2e/couple-flow.mjs` and `pnpm e2e:account` are green.
- [ ] **Step 5: Commit** — `feat(app): page settings, password, save-the-date and look`

### Task 9: Page stats

**Files:**
- Create: `workers/render/src/visits.ts`, `workers/api/src/routes/stats.ts`, `apps/app/src/routes/Stats.tsx`
- Modify:
  - `workers/render/src/app.ts`, `workers/render/src/env.ts`, `workers/render/wrangler.toml`: `[[analytics_engine_datasets]]` binding `VISITS`. The datasets are `lme_visits_dev`, `lme_visits_staging` and `lme_visits`.
  - `workers/api/src/app.ts` (register; `AppDeps.statsFetch`), `workers/api/src/env.ts` and `workers/api/wrangler.toml`: vars `CF_ACCOUNT_ID` and `VISITS_DATASET` per environment; secret `CF_ANALYTICS_TOKEN`.
  - `apps/app/src/main.tsx` (`/page/stats`) and `apps/app/src/routes/More.tsx` (row "Page stats").
- Test: `workers/render/test/visits.test.ts`, `workers/api/test/stats.test.ts`

**Interfaces:**
- Produces:
  - `visitSource(url: URL, headers: Headers): 'whatsapp' | 'instagram' | 'facebook' | 'other' | 'direct'`:
    - `s=wa` or a referrer starting `android-app://com.whatsapp` gives whatsapp.
    - A UA containing `Instagram` gives instagram.
    - A UA containing `FBAN` or `FBAV` gives facebook.
    - Any other referrer from another host gives other; otherwise direct.
  - `isRobot(ua: string): boolean` is true for `bot|crawl|spider|preview|WhatsApp|facebookexternalhit|Slackbot|TelegramBot|Discordbot|Twitterbot|LinkedInBot|Googlebot` (case-insensitive) and an empty UA.
  - `dailySalt(kv: KVNamespace, day: string): Promise<string>` reads `stats:salt:<day>`. When missing it creates 16 random bytes as hex with `expirationTtl: 172800`.
  - `visitorHash(salt, ip, ua): Promise<string>` is the first 16 hex characters of SHA-256 over `salt|ip|ua`.
  - `countVisit(env, eventId, request): Promise<void>` writes `{ indexes: [eventId], blobs: [source, visitor], doubles: [1] }`.
    - It runs in `waitUntil` for every 200 page or save-the-date GET, cached or not.
    - It never runs for the password page, demo pages or robots, and never writes the IP.
  - `GET /v1/events/:id/stats?days=7|14|all` (viewer) returns `{ available: boolean, visits: number, people: number, replied: { replied: number, invited: number }, perDay: { day: string, visits: number }[], sources: { source: string, visits: number }[] }`.
    - "all" is 90 days.
    - `replied` comes from `guestsWithReplies`: invited is the guest count, replied is those not 'waiting'.
    - Without `CF_ANALYTICS_TOKEN` or `CF_ACCOUNT_ID`, it answers `available: false` with zero counts.
    - Analytics Engine errors also give `available: false` and are reported to Sentry without the page's text.
  - `statsSql(dataset: string, eventId: string, days: number): { perDay: string; sources: string }` builds the two queries:
    - per day: `SUM(_sample_interval)` visits and `COUNT(DISTINCT blob2)` people, grouped by `toStartOfDay(timestamp)`
    - sources: grouped by `blob1`
    - The event id must match `/^evt_[A-Za-z0-9]{6,40}$/` and the dataset `/^[a-z_]{1,40}$/`; otherwise it throws.
  - **Stats screen** (board PageStats):
    - "Page stats" with the page title; chips "7 days", "14 days", "All time".
    - Tiles: Visits; People "on different phones"; Replied "of your guests" (a percent, or "—" with no guests).
    - "Visits per day" bars with "See as a table" (a real `<table>`), and "Where visitors came from" bars with the plain names: WhatsApp, Instagram, Facebook, Other websites, Direct.
    - "We count visits without cookies and without names. Nobody’s visit is linked to them."
    - When `available` is false: "Visit counts appear here once stats are switched on for your page." The Replied tile still shows.

- [ ] **Step 1: Write the failing tests.**
  - **Render** (`visits.test.ts`):
    - `visitSource` covers each case above.
    - `isRobot`: true for the WhatsApp link preview UA, false for a phone's Chrome.
    - `a page view is counted once, without the address`: a fake `VISITS` records one data point whose blobs don't contain the IP and whose index is the event id.
    - `robots, demo pages and the password page are not counted`.
    - `the salt is the same all day and new the next`: with fake KV, the same day gives the same salt and another day a different one; `expirationTtl` is 172800.
  - **API** (`stats.test.ts`):
    - `without the token, stats say so and still give the reply rate`: `available` false, and `replied` from a seeded guest and RSVP.
    - `with the token, visits come from Analytics Engine`: a fake `statsFetch` asserts the account URL, the Bearer token and that the SQL contains the event id, then returns canned JSON. The response sums to visits, people, perDay and sources.
    - `statsSql refuses a strange event id`.
    - `another couple's stats are not shown`: 404.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the render counting, the API route and the screen.
- [ ] **Step 4: Run, expect PASS** — `pnpm test` and `pnpm typecheck` are green. Add a short e2e step to `e2e/page-settings.mjs`: More → Page stats shows the "switched on" line and the Replied tile. `pnpm e2e:page-settings` stays green.
- [ ] **Step 5: Commit** — `feat: page stats, counted without cookies or names`

### Task 10: Docs, full check, push

**Files:**
- Modify:
  - `docs/status.md`: Part 5 done, Part 6 next, the owner actions (Analytics token, the two new design versions to publish).
  - `docs/04-design-system.md`: the new screens.
  - `docs/01-architecture.md`: password gate, save-the-date, visits.
  - `docs/02-data-model.md`: new fields and `events.password_hash`.
  - `docs/07-launch.md`: `CF_ANALYTICS_TOKEN` and `CF_ACCOUNT_ID`.

- [ ] **Step 1: Update the docs.**
- [ ] **Step 2: Full check.**
  - `pnpm test`, `pnpm typecheck` and `pnpm lint` are green.
  - `pnpm template:check` passes on both designs.
  - These e2e runs are green: `pnpm e2e:page-settings`, `pnpm e2e:try-first`, `pnpm e2e:plus`, `pnpm e2e:account`, `pnpm e2e:stack node e2e/couple-flow.mjs`.
- [ ] **Step 3: Commit and push** — `docs: page features are done; Part 6 next`, then `git push -u origin claude/hopeful-maxwell-5yiqh4`.
