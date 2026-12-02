# Guest Page Extras (Part 8b) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests leave wishes the couple chooses to show, couples add "Play our song", and after the day the
page turns into a thank-you page with the photos, the song and the wishes.

**Architecture:**
- **Shared by every design.** Like the save-the-date (Part 5), all three parts are drawn by Linksmyevent's
  renderer, so designs need nothing new:
  - the wishes block, after the album;
  - the "Play our song" button, beside "Aa";
  - the thank-you page, which replaces the page while it is on.
- **Wishes.**
  - They live in D1. Guests post them through the page server (`/_wish`, like `/_rsvp`) with Turnstile and a
    rate limit.
  - The couple shows or hides each one. The shown ones are copied into the live snapshot, so the cached page
    stays static.
- **Music.**
  - The song is the couple's own MP3 (in R2 under the page) or one from a library admin uploads as site media of
    kind `song`.
  - The page server streams it from the page's own address with byte ranges, and only when tapped.
- **The thank-you switch, the music choice and the wishes switch** are page settings: saved to the draft and
  applied to a live page at once (the Part 5 route).

**Tech Stack:** Hono + D1 + KV + R2 (API and page server Workers), LiquidJS renderer, React account, Turnstile,
Vitest, Playwright.

**Spec:**
- `docs/superpowers/plans/2026-11-30-build-roadmap.md` Part 8, items 4–6, and its check: "Guest pages stay within
  their weight budget with music and wishes on".
- Boards AfterDay, GuestThanks, WishesInbox, MusicPicker and GuestSimple ("Leave a wish", the song button) on
  https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP.
- `docs/phase-3-grow.md` 3.8, 3.10, 3.11.

## Decisions

- **Content (`packages/content`).** All three fields below are optional, so older pages read as defaults.
  - `thankYou: { on: boolean }`; `thankYouOf(content)` gives `{ on: false }` when missing.
  - `music: { on: boolean, song?: { kind: 'own' | 'library', id: string, title: string } }`;
    `musicOf(content)` gives `{ on: false }` when missing. The id matches `^(sng|med)_[A-Za-z0-9_-]{8,40}$`; the
    title is at most 60 characters.
  - `settings.wishes?: boolean`; `wishesOn(content)` is true unless it is `false`.
  - `PageSettingsSchema` gains `thankYou`, `music` and `wishes`, and `applyPageSettings` applies them.
- **The thank-you page** (board GuestThanks). It is drawn by `renderThankYou` in the design's colours and display
  font, and it replaces the invitation while `thankYou.on`. It wins over the save-the-date. It shows:
  - the main date (like "14 February 2027") and "Thank you for celebrating with us";
  - the names, and "Your blessings made our day. Here are some of our favourite moments.";
  - the first 6 album photos, then "See all N photos" (a `<details>` with the rest);
  - "Play our song" when music is on;
  - "N wishes from family and friends" with "Read them" (a `<details>` with the shown wishes).
  The words are fixed; nothing new to edit. Replies are closed: the API refuses an RSVP with 409 "Replies are
  closed now. Thank you!"
- **The thank-you card in the account** (board AfterDay). It shows on Home when the page is live, thank-you is
  off, and the event's local date is past the main date.
  - The card says "Congratulations! Your {occasion word} was on {14 February}", then "Turn your page into a
    thank-you page?" and "Guests see a thank-you, your photos and their wishes. Replies close."
  - Its buttons are "Switch to thank-you page" and "Keep it as it is". "Keep it as it is" hides the card on this
    device (localStorage `lme-afterday-<eventId>`).
  - When thank-you is on: "Your page is now a thank-you page." with "Switch back".
  - Below the card: "{N} new wishes · Read and choose which to show" (to `/wishes`) and "Add your favourite
    photos · They appear on the thank-you page" (to `/photos`).
- **Wishes** (boards GuestSimple and WishesInbox).
  - The table is `wishes`: id `wsh_`, eventId (cascade), name (1–60), message (1–300), status
    (`new`/`shown`/`hidden`), ipHash, createdAt.
  - At most 1000 per page; after that the API answers 409 "This page has all the wishes it can take.".
  - Five a minute per connection and page (`WISH_LIMITER`, namespace 1005).
  - The page's block has:
    - "Leave a wish" and "A few words for the couple. They read every one before it shows here.";
    - "Your name", "Your wish", the person check and "Send my wish";
    - after sending: "Thank you! {Names} will see your wish first.";
    - the shown wishes (newest first, at most 60 in the snapshot), each with its name.
  - With wishes off, there is no block and the API refuses (404 "This page isn’t taking wishes.").
  - The thank-you page lists the shown wishes but has no form.
- **The Wishes inbox** (`/wishes`).
  - Tabs: New, Shown, Hidden, with counts. Each wish shows its words and name, with "Show it" and "Hide".
  - The toggle "Show wishes on my page" saves the `wishes` setting.
  - Helpers who can only see replies see the list without buttons. The API allows reading at `viewer` and
    changing at `editor`.
- **Music** (board MusicPicker, `/page/music`).
  - "A “Play our song” button on your page. Music never starts by itself.", then the toggle "Play button on my
    page".
  - Choices: "Your own song" ("MP3, up to 10 MB"; upload), then the library songs (each with its name).
  - The note: "The library songs are free to use. Upload your own song only if you have the right to use it.",
    then Save.
  - **Your own song.** `POST /v1/events/:id/music` (multipart `file`) checks:
    - it starts with `ID3` or an MP3 frame sync (`0xFF` then `0xE?`/`0xF?`);
    - it is at most 10 MB.
    It is stored at `media/<workspace>/<eventId>/song/<sng_id>.mp3` and replaces the page's earlier own song.
  - **The library.** It is admin site media of kind `song` (MP3, at most 10 MB, a name, no width or height), at
    `site/<med_id>/song.mp3`, and listed by `GET /v1/music/library`. Until the owner adds licensed songs, the
    picker shows only "Your own song".
  - **Guests.** The page server answers `GET /_a/<eventId>/song.mp3` from the snapshot's song, with
    `Accept-Ranges: bytes`. A Range request gets a 206; a Range past the end gets a 416. The button reads "Play
    our song" / "Pause our song" (`aria-pressed`). The audio has `preload="none"`, so the page loads no audio
    until the tap. The event page CSP gains `media-src 'self'`.

## Global Constraints

- Never log guest names, wish words, phone numbers or emails. Wishes are personal data (DPDP).
- Event pages: under 1 MB (premium 2 MB). No audio bytes until the guest taps. The page script stays under the
  runtime guard (`RUNTIME_GZIP`).
- Plain words; touch targets ≥ 44 px; real buttons and labels; nothing moves for reduced motion.
- Zod at every input; limits on the server; `{ error: { code, message } }`.
- No new dependency; no new paid service. Song licences are the owner's (waiting on the owner).
- IDs: `wsh_` (wish), `sng_` (own song).

## Review Focus

1. **A wish with markup, emoji or 301 characters, or a name of only spaces.** Markup and emoji are stored as text
   and shown escaped; 301 characters or an empty name gives 400 in plain words. *Task 2 test.*
2. **A wish to a page that is taken down, has wishes off, or is another page's id.** 404 in plain words; nothing
   stored. *Task 2 test.*
3. **A helper who can only see replies, or another couple, changing a wish.** 403 or 404; the page is unchanged.
   *Task 3 test.*
4. **A phone that asks for part of the song** (Range `bytes=100-199`, `bytes=-500`, or past the end). 206 with
   the right `Content-Range`, or 416; no song gives 404. *Task 5 test.*
5. **Thank-you on together with the save-the-date, and switching back.** The thank-you page wins; the API refuses
   replies while it is on and takes them again after "Switch back". *Tasks 3 and 4 tests.*

---

### Task 1: The content contract

**Files:**
- Modify:
  - `packages/content/src/schema.ts` (`thankYou`, `music`, `settings.wishes`);
  - `packages/content/src/page-settings.ts` (`PageSettingsSchema`, `applyPageSettings`, `thankYouOf`,
    `musicOf`, `wishesOn`);
  - `packages/content/src/ids.ts` (`wsh`, `sng`).
- Create: `packages/content/src/wishes.ts` (`WishInputSchema`).
- Test: `packages/content/test/guest-extras.test.ts`

**Interfaces:**
- Produces:
  - `thankYouOf(c): { on: boolean }`;
  - `musicOf(c): { on: boolean; song?: { kind: 'own' | 'library'; id: string; title: string } }`;
  - `wishesOn(c): boolean`;
  - `WishInputSchema` (`{ name, message, turnstileToken? }`; trims both; plain messages "Please add your
    name.", "Please write your wish.", "Please keep your wish under 300 letters.").

- [ ] **Step 1: Write failing tests.**
  - Defaults for a page without the fields.
  - `applyPageSettings` sets each of the three.
  - `music.song.id` `'../x'` is refused.
  - `WishInputSchema`: a name of spaces gives "Please add your name."; 301 characters gives the length message;
    `<b>hi</b> 🎉` is kept as is.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/content test guest-extras`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same, then `pnpm --filter @linksmyevent/content test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(content): thank-you page, music and wishes settings`.

### Task 2: Guests leave wishes

**Files:**
- Modify:
  - `packages/db/src/schema.ts`: `wishes`; migration `0014_wishes.sql`.
  - `workers/api/wrangler.toml`: `WISH_LIMITER` (namespace 1005, 5/60 s) in all three environments.
  - `workers/api/src/env.ts`.
  - `workers/render/src/app.ts`: `POST /_wish`, like `/_rsvp`: JSON only, password check, then the API.
- Create:
  - `packages/db/src/wish-queries.ts` (`addWish`, `listWishes`, `setWishStatus`, `shownWishes`, `countWishes`,
    `wishCounts`);
  - `workers/api/src/routes/wishes.ts` (`registerPublicWishes`).
- Test: `workers/api/test/wishes.test.ts`, `workers/render/test/wish-proxy.test.ts`

**Interfaces:**
- Produces: `POST /v1/public/events/:eventId/wishes` `{ name, message, turnstileToken? }` →
  201 `{ ok: true, message: 'Thank you! {primary} and {secondary} will see your wish first.' }`. With no second
  name: '… {primary} will see …'.

- [ ] **Step 1: Write failing tests.**
  - A wish to a live page is stored as `new`, and the answer names the couple.
  - With Turnstile on and no token: 403.
  - The sixth in a minute: 429.
  - A taken-down page, wishes off, or an unknown id: 404 "This page isn’t taking wishes."; nothing stored.
  - `<script>` in the words is stored as text.
  - The 1001st wish: 409.
  - Nothing of the name or words appears in the console output.
  - `/_wish` on the page server passes the JSON on with `CF-Connecting-IP`, and refuses with 403 when the page has
    a password the guest hasn't typed.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run wishes` and `pnpm --filter @linksmyevent/render exec vitest run wish-proxy`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run both. Expected: PASS.
- [ ] **Step 5:** Commit `feat: guests leave wishes`.

### Task 3: Wishes in the account, replies closed after the day

**Files:**
- Modify:
  - `packages/renderer/src/publish.ts`: `PublishedSnapshot.wishes?: { name: string; message: string }[]`.
  - `workers/api/src/routes/events.ts`: publishing writes the shown wishes into the snapshot.
  - `workers/api/src/routes/public-rsvp.ts`: refuses while `thankYou.on`.
  - `workers/api/src/data/export.ts`: `pages/<slug>/wishes.csv` (Name, Wish, Shown, Date).
- Create: `workers/api/src/routes/wishes.ts`, extended with `registerWishRoutes`.
- Test: `workers/api/test/wishes-account.test.ts`, `workers/api/test/rsvp.test.ts` (extend), `workers/api/test/export.test.ts` (extend)

**Interfaces:**
- Consumes: Task 2 queries.
- Produces:
  - `GET /v1/events/:id/wishes` (viewer) → `{ wishes: [{ id, name, message, status, createdAt }], counts: { new, shown, hidden } }`;
  - `POST /v1/events/:id/wishes/:wishId` `{ status: 'shown' | 'hidden' }` (editor). It refreshes a live
    snapshot's `wishes` (newest 60 shown).

- [ ] **Step 1: Write failing tests.**
  - The owner lists wishes with counts.
  - "Show it" puts the wish into the live snapshot; "Hide" takes it out.
  - A viewer gets the list, but 403 on changing.
  - Another couple's wish id gives 404.
  - Publishing again keeps the shown wishes in the snapshot.
  - With thank-you on, an RSVP gets 409 "Replies are closed now. Thank you!"; after switching back, 201.
  - The export ZIP has `wishes.csv` with the BOM and a header row.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run wishes-account rsvp export`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): the couple chooses which wishes show; replies close after the day`.

### Task 4: The guest page: wishes, the song button and the thank-you page

**Files:**
- Create:
  - `packages/renderer/src/thank-you.ts` (`renderThankYou`);
  - `packages/renderer/src/extras.ts` (`wishesHtml`, `songButtonHtml`).
- Modify:
  - `packages/renderer/src/render.ts`: `RenderRuntime.wishes?` and `songUrl?`. The wishes block goes after the
    album section (or before the footer when there is no album); `thankYouOf(content).on` → `renderThankYou`.
  - `packages/renderer/src/shared-css.ts`.
  - `packages/renderer/src/security.ts`: `media-src 'self'`.
  - `workers/render/src/pages.ts`: `wishes` from the snapshot; `songUrl: /_a/<eventId>/song.mp3` when music is
    on.
  - `workers/render/runtime/page.ts`: the wish form posts JSON to `/_wish` with the Turnstile token, like the
    RSVP; the song button toggles the audio and its label.
- Create: `workers/render/runtime/song.ts` (`songLabel(playing: boolean): string`).
- Test: `packages/renderer/test/guest-extras.test.ts`, `workers/render/test/page-logic.test.ts` (extend)

**Interfaces:**
- Consumes: Task 1 helpers; Task 3 `PublishedSnapshot.wishes`.
- Produces: the markup the e2e uses:
  - `section#lme-wishes` with `form[data-wish]`, labels "Your name" and "Your wish", and the button "Send my
    wish";
  - `button.lme-song`;
  - `main.lme-thanks`.

- [ ] **Step 1: Write failing tests.**
  - A live page with wishes on has `#lme-wishes` right after the album, the two labels, and the shown wishes
    escaped (`&lt;b&gt;`).
  - With wishes off: no block.
  - With music on and a `songUrl`: `button.lme-song` reads "Play our song", and `<audio preload="none">` has no
    `autoplay`.
  - Without a `songUrl`: no button.
  - With thank-you on (and the save-the-date on too): the page is `main.lme-thanks` with "Thank you for
    celebrating with us", the names, 6 photos and "See all 9 photos" for 9 photos, and "2 wishes from family and
    friends". It has no RSVP form.
  - `EVENT_PAGE_CSP` contains `media-src 'self'`.
  - `songLabel(true)` is "Pause our song"; `songLabel(false)` is "Play our song".
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/renderer test guest-extras` and `pnpm --filter @linksmyevent/render exec vitest run page-logic`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run both, then `pnpm --filter @linksmyevent/template-kit test` (runtime size guard). Expected: PASS.
- [ ] **Step 5:** Commit `feat: wishes, the song button and the thank-you page on guest pages`.

### Task 5: Music: own song, library songs, streaming

**Files:**
- Modify:
  - `packages/db/src/schema.ts`: `SITE_MEDIA_KINDS` adds `song` (no migration: a text enum).
  - `workers/api/src/admin/site-media.ts`: kind `song` (MP3 sniff, at most 10 MB, no width or height).
  - `workers/render/src/app.ts`: `GET /_a/:eventId/song.mp3`, with ranges.
- Create: `workers/api/src/routes/music.ts`:
  - `POST /v1/events/:id/music` (editor);
  - `GET /v1/music/library` (signed in).
- Test: `workers/api/test/music.test.ts`, `workers/render/test/song.test.ts`

**Interfaces:**
- Produces:
  - `POST /v1/events/:id/music` → `{ song: { kind: 'own', id: 'sng_…', title } }`. The title is the file name
    without `.mp3`, at most 60 characters.
  - `GET /v1/music/library` → `{ songs: [{ id: 'med_…', title }] }`.
  - `isMp3(bytes: Uint8Array): boolean`.

- [ ] **Step 1: Write failing tests.**
  - An MP3 with an `ID3` header uploads; a PNG gets 400 "Use an MP3 song."; 10 MB + 1 byte gets 400 "Songs must
    be 10 MB or smaller.".
  - A second upload deletes the first object.
  - A viewer gets 403.
  - The library lists admin's songs only.
  - Admin uploads a song without width or height.
  - `/_a/<evt>/song.mp3`:
    - with no Range: 200 and `Accept-Ranges: bytes`;
    - `bytes=100-199`: 206 with `Content-Range: bytes 100-199/<size>` and 100 bytes;
    - `bytes=-500`: the last 500 bytes;
    - `bytes=<size>-`: 416;
    - music off or a taken-down page: 404;
    - a library song is read from `site/<id>/song.mp3`.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run music site-media` and `pnpm --filter @linksmyevent/render exec vitest run song`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run both. Expected: PASS.
- [ ] **Step 5:** Commit `feat: our song (own or from the library), streamed from the page`.

### Task 6: The account screens

**Files:**
- Create:
  - `apps/app/src/components/AfterDay.tsx` (on Home);
  - `apps/app/src/routes/Wishes.tsx` (`/wishes`);
  - `apps/app/src/routes/Music.tsx` (`/page/music`).
- Modify:
  - `apps/app/src/routes/Home.tsx`;
  - `apps/app/src/main.tsx`;
  - `apps/app/src/routes/MyPage.tsx` (a "Music" row);
  - `apps/app/src/routes/More.tsx` (a "Wishes" row);
  - `apps/app/src/styles/app.css`;
  - `apps/admin/src/routes/Media.tsx` (upload a song).

**Interfaces:**
- Consumes:
  - Tasks 3 and 5 routes;
  - `PUT /v1/events/:id/settings` with `{ thankYou }`, `{ music }` or `{ wishes }` (Task 1).

- [ ] **Step 1: Build the screens to the boards** (AfterDay, WishesInbox, MusicPicker), with the words in
  Decisions.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/app typecheck`, `pnpm --filter @linksmyevent/admin typecheck` and both builds. Expected: PASS.
- [ ] **Step 3:** Commit `feat(app): thank-you card, wishes inbox and music picker`.

### Task 7: e2e, docs and the final review

**Files:**
- Create: `e2e/guest-extras.mjs` (`pnpm e2e:guest-extras`) and `e2e/fixtures/song.mp3` (a tiny silent MP3).
- Modify: `docs/status.md`, `docs/02-data-model.md`, `docs/04-design-system.md`, `docs/07-launch.md` (section L:
  licensed songs; `WISH_LIMITER`), `apps/site/src/pages/privacy.astro` (wishes).

- [ ] **Step 1: Write the e2e.**
  - A couple makes a page and uploads the song in Music, then saves.
  - On the live page:
    - "Play our song" is there, and no request for `song.mp3` was made before the tap;
    - a guest leaves a wish (Turnstile off locally) and sees the thanks;
    - the wish is not shown yet.
  - In Wishes, "Show it"; then the live page lists it.
  - Home's thank-you card (with the main date in the past) → "Switch to thank-you page". The page shows "Thank you
    for celebrating with us" and "1 wish from family and friends".
- [ ] **Step 2:** Run `node e2e/with-stack.mjs node e2e/guest-extras.mjs`. Expected: "Guest extras passed".
- [ ] **Step 3:** Run `pnpm test && pnpm typecheck && pnpm lint`, and e2e `couple-flow` and `page-settings`. Expected: green.
- [ ] **Step 4:** Docs; final self-review; push.
