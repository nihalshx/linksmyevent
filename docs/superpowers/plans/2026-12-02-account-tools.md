# Account Tools (Part 8c) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four account tools from the build roadmap's Part 8, item 7: emails about replies, copying a page, page history (with going back), and downloading all photos as a ZIP.

**Architecture:**
- Pure helpers live in `packages/content`: the page settings of a content, a copy of a content for a new occasion, and plain-words change summaries.
- Three small D1 tables: `reply_emails`, `page_versions`, and two new columns on `exports`.
- The API sends reply emails after a guest replies (counts only), and a daily summary from a new cron.
- Copying, history and restoring are API routes. Restoring reuses the publish code.
- The photos ZIP reuses Part 7's export queue job with a new kind.
- The account gets four screens.

**Tech Stack:** Hono on Workers, D1 (Drizzle) with migrations, KV, R2, Queues, Resend, React (account), Vitest, Playwright.

**Spec:**
- `docs/superpowers/plans/2026-11-30-build-roadmap.md` Part 8, item 7 ("Reply emails, copy a page, page history, download all photos … The ZIP reuses Part 7's background job").
- `docs/phase-3-grow.md` 3.12.
- Boards ReplyEmails, CopyPage, PageHistory and DownloadAll on https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP.

## Decisions

- **Emails about replies** (board ReplyEmails, More → Emails about replies, `/more/emails`; owner only).
  - **Choices:**
    - "Every reply" ("An email each time someone replies"; at most 20 a day per page, then none until tomorrow).
    - "Once a day" ("One summary at 8 pm, only on days with replies").
    - "No emails" ("Check replies in Guests").
  - **Default:** "Once a day" for every page without a choice.
  - **Recipients:** sent to the owner's email ("Sent to {email}"), plus each helper the owner ticks ("Also send to {helper name}"). A helper who leaves stops getting them.
  - **What an email shows:** counts only, never names (DPDP). The screen says "Names stay in your account. The email shows counts only."
    - Every reply: subject "New reply: {title}"; "Someone replied: coming (3 people)." / "…: can’t come." / "…: maybe."; then "So far: {n} coming ({people} people), {m} can’t come."; then the per-function line "Wedding: 186 coming · Haldi: 74 coming"; button "See who replied" → `/account/guests`.
    - Summary: subject "{n} new replies today" (or "1 new reply today"); "{a} coming ({p} people), {b} can’t come."; the per-function line; "See who replied".
  - **Daily cron:** `30 14 * * *` (8 pm India). It counts replies whose `updated_at` is in the last 24 hours, only for live pages whose choice is "Once a day".
  - **Storage:** table `reply_emails` (eventId primary key, mode `every`/`daily`/`off`, alsoTo JSON userIds, updatedAt).
  - **Daily cap:** KV counter `reply-mails:<eventId>:<YYYY-MM-DD India>` (TTL 2 days) caps "Every reply" at 20.
- **Copy a page** (board CopyPage, More → Your pages, `/more/pages`; owner only).
  - **The screen:** lists the person's own pages, each with "Copy". The sheet says:
    - "Make a copy of your {occasion} page" and "For the next celebration, with the same family and friends.";
    - "The new page is for" (occasion chips, our seven occasions);
    - fixed rows "Words and functions · You can change dates and places after" and "Replies · Replies always start fresh on a new page";
    - switches "Design and colours" ({design name}, on), "Guest list" ({n} people, with their groups, on), "Photos" ("Leave out to start a fresh album", off);
    - then "Make the copy".
  - **The API:** `POST /v1/events/:id/copy` with `{ occasion, design, guests, photos }` → 201 `{ event }`.
    - The new page is a draft with a new link name. Its title is `defaultTitle(occasion, names)`, and its functions get new `fn_` ids.
    - Off on the copy: save-the-date, thank-you, the own song (a library song stays), and the password.
    - Never copied: wishes, replies, helpers' invites.
    - With `design: false`, the occasion's starting design is used.
    - With `photos: true`, each photo's three files are copied in R2 to the new page's folder, with new `med_` ids (the cover, story photo and album follow). The free photo limit applies (beta open).
    - With `guests: true`, groups and guests are copied (name, phone, email, party size, group, notes; never replies).
  - The account switches to the new page and opens My page.
- **Page history** (board PageHistory, My page → Page history, `/page/history`; editors).
  - **The screen:** "Every time you published. Going back changes only the page; your guest list and replies stay." It lists publishes, newest first, each with its time ("Today, 10:42 am", "Yesterday, 8:15 pm", "28 Nov") and a summary.
    - The newest one, on a live page, says "What guests see now".
    - Others have "See it" (the preview of that version) and "Go back to this".
  - **Storage:** table `page_versions` (id `pgv_`, eventId cascade, content JSON, templateId, templateVersion, summary, publishedBy userId nullable, createdAt). Each publish adds one; the newest 30 per page are kept.
  - **Summaries** (`describeChanges(prev, next, { designName })`):
    - the first publish: "Made the page live";
    - "Changed the design to {name}";
    - "Changed the {function} time to {10:30 am}" / "Changed the {function} place to {venue}";
    - "Added the {function}" / "Removed the {function}";
    - "Added {n} photos" / "Removed {n} photos";
    - "Changed the date to {14 February 2027}", "Changed the names", "Changed your story", "Changed the colours";
    - otherwise "Published changes".
    - At most two are joined with " · ", plus " and more" when there were more.
  - **Going back:** `POST /v1/events/:id/versions/:versionId/restore`.
    - It takes the version's content, keeps the page's current settings (`applyPageSettings(old, pageSettingsOf(draft))`), and drops photos that no longer exist.
    - It saves that as the draft and publishes through the same code as Publish (same checks).
    - The new version's summary is "Went back to {28 Nov, 8:15 pm}".
  - `GET /v1/events/:id/versions` → `{ versions: [{ id, summary, createdAt, current }] }`. `GET /v1/events/:id/versions/:versionId` → `{ version: { id, summary, createdAt, content } }`; the account previews it with the existing editor preview.
- **Download all photos** (board DownloadAll, on Photos; editors).
  - **The card:** "Download all photos", "{n} photos, in full size. We make one ZIP file and email you a link, usually within a few minutes.", and "Email me the link". Then "On its way to {email}. The link works for 7 days."
  - **When it is ready:** "Download ({size})" until it expires.
  - **The export row:** `exports` gains `kind` (`everything`/`photos`, default `everything`) and `eventId` (nullable, cascade).
  - **The API:** `POST /v1/events/:id/photos-download` (one preparing at a time per page and person, 3 a day per person for photos) and `GET /v1/events/:id/photos-download` (the latest for this page and person, with its size).
  - **The job:** the queue job builds `{slug}-001.webp`… from each photo's 1600 px file. The email is "Your photos are ready" with a link to `/account/photos`.
  - **The file:** it downloads through the existing `/v1/me/exports/:id/download` as `{slug}-photos.zip`.
  - Your data keeps showing only `everything` downloads.

## Global Constraints

- Never log guest names, phones, emails, wish words or reply messages; emails about replies carry counts only.
- Plain words; touch targets ≥ 44 px; real buttons and labels; phone first (390 px).
- Zod at every input; limits and roles on the server; errors `{ error: { code, message } }`.
- Every table change is a Drizzle migration (`0015_reply_emails`, `0016_page_versions`, `0017_photo_downloads`).
- No new dependency; no new paid service.
- IDs: `pgv_` (page version) is new; everything else reuses existing prefixes.

## Review Focus

1. **A helper (viewer or editor) on someone else's page uses the owner's tools** (reply emails, copy). 403 or 404, nothing changed or copied. *Tasks 2 and 4 tests.*
2. **"Every reply" on a busy day.** The 21st reply of the day sends no email; replies still save. *Task 2 test.*
3. **Going back to a version whose photos were deleted, or after page settings changed.** Missing photos are dropped; the current password, music, wishes, thank-you and save-the-date settings stay. *Task 5 test.*
4. **A copy with photos when a file is missing in storage.** The copy still succeeds without that photo. *Task 4 test.*
5. **Someone else's photo download id.** 404 from the download route; the Your data screen never shows photo downloads. *Task 6 test.*

---

### Task 1: Content helpers

**Files:**
- Create: `packages/content/src/account-tools.ts` (`pageSettingsOf`, `copyContent`, `describeChanges`, `ReplyEmailsSchema`, `REPLY_EMAIL_MODES`, `CopyPageSchema`).
- Modify: `packages/content/src/ids.ts` (`pgv`), `packages/content/src/index.ts`.
- Test: `packages/content/test/account-tools.test.ts`

**Interfaces:**
- Produces:
  - `pageSettingsOf(c): Required<PageSettings>`;
  - `copyContent(c, { occasion, keepDesign: boolean, photos: boolean }): EventContent`;
  - `describeChanges(prev: EventContent | null, next: EventContent, opts?: { designName?: string }): string`;
  - `ReplyEmailsSchema` (`{ mode, alsoTo: string[] ≤ 10 }`);
  - `CopyPageSchema` (`{ occasion, design: boolean, guests: boolean, photos: boolean }`).

- [ ] **Step 1: Write failing tests.**
  - `applyPageSettings(old, pageSettingsOf(now))` keeps `now`'s password-free settings on old words.
  - `copyContent`:
    - gives the occasion and the default title;
    - gives new function ids with the same names;
    - turns off save-the-date and thank-you;
    - drops the own song but keeps a library one;
    - with `photos: false`, has no album or cover photo.
  - `describeChanges`:
    - null → "Made the page live";
    - the time changed → "Changed the Haldi time to 10:30 am";
    - 6 photos added → "Added 6 photos";
    - design + 2 more → "Changed the design to Céleste · … and more";
    - nothing → "Published changes".
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/content exec vitest run account-tools`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same, then the package's tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(content): page settings, copies and change summaries`.

### Task 2: Emails about replies

**Files:**
- Modify: `packages/db/src/schema.ts` (`replyEmails`), migration `0015_reply_emails`; `workers/api/src/routes/public-rsvp.ts`; `workers/api/src/email.ts` (`replyEmail`, `replySummaryEmail`).
- Create: `packages/db/src/reply-queries.ts` (`getReplyEmails`, `setReplyEmails`, `replyRecipients`), `workers/api/src/replies/emails.ts` (`registerReplyEmailRoutes`, `sendReplyEmail`).
- Test: `workers/api/test/reply-emails.test.ts`

**Interfaces:**
- Produces:
  - `GET /v1/events/:id/reply-emails` → `{ mode, alsoTo, to, helpers: [{ userId, name, email }] }`;
  - `PUT` with `{ mode, alsoTo }` (owner);
  - `replyRecipients(db, eventId, alsoTo): Promise<string[]>`.

- [ ] **Step 1: Write failing tests.**
  - With no choice the mode is `daily`.
  - The owner sets `every` and ticks a helper. A reply then emails both, and the email has the counts and no guest name or message.
  - An editor or viewer gets 403 on PUT.
  - The 21st "every" email in a day isn't sent, but the reply is saved.
  - A helper who was removed gets no email.
  - `off` sends nothing.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run reply-emails`. Expected: FAIL.
- [ ] **Step 3:** Implement. The email is sent after the reply is saved (`waitUntil`; awaited in tests); a failure is logged by event id only.
- [ ] **Step 4:** Run the same and `rsvp`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): emails about replies`.

### Task 3: The daily summary

**Files:**
- Create: `workers/api/src/replies/summary.ts` (`REPLY_SUMMARY_CRON = '30 14 * * *'`, `sendReplySummaries(env, deps, now)`).
- Modify: `workers/api/wrangler.toml` (cron in all environments), `workers/api/src/index.ts`, `packages/db/src/reply-queries.ts` (`recentReplyCounts(db, since)`).
- Test: `workers/api/test/reply-summary.test.ts`

- [ ] **Step 1: Write failing tests.**
  - Two live pages: one with 6 replies in the last day (5 yes, 1 no) and one with none.
  - The summary goes only to the first: "6 new replies today", "5 coming (11 people), 1 can’t come.", and the per-function line.
  - Replies older than 24 hours aren't counted.
  - Pages set to `every` or `off` get no summary; a page that isn't live gets none.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run reply-summary`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): the 8 pm summary of replies`.

### Task 4: Copy a page

**Files:**
- Create: `workers/api/src/routes/copy.ts` (`registerCopyRoutes`).
- Modify: `packages/db/src/app-queries.ts` (`copyGuests(db, from, to)`), `workers/api/src/app.ts`.
- Test: `workers/api/test/copy-page.test.ts`

**Interfaces:**
- Consumes: Task 1 `copyContent`, `CopyPageSchema`.
- Produces: `POST /v1/events/:id/copy` → 201 `{ event }` (the account's `EventView`).

- [ ] **Step 1: Write failing tests.**
  - The owner copies an engagement page as a wedding, keeping the design and guests but not photos. The new page:
    - is a draft with a new slug and the title "Anu & Rahul’s wedding";
    - has the same function names with new ids;
    - has the guests and groups, with no replies and no photos.
  - With photos, the R2 files are copied under the new page and the album has new `med_` ids. A photo whose file is missing is left out.
  - With `design: false`, the starting design for the occasion is used.
  - An editor helper gets 403; another couple gets 404.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run copy-page`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): copy a page`.

### Task 5: Page history

**Files:**
- Modify: `packages/db/src/schema.ts` (`pageVersions`), migration `0016_page_versions`; `workers/api/src/routes/events.ts` (publish extracted to `publishEvent(c, db, row, { summary? })`, which records a version).
- Create: `packages/db/src/version-queries.ts` (`addPageVersion` keeping 30, `listPageVersions`, `getPageVersion`), `workers/api/src/routes/history.ts` (`registerHistoryRoutes`).
- Test: `workers/api/test/page-history.test.ts`

**Interfaces:**
- Consumes: Task 1 `describeChanges`, `pageSettingsOf`.
- Produces: the three routes in Decisions.

- [ ] **Step 1: Write failing tests.**
  - The first publish records "Made the page live"; changing a function's time and publishing records "Changed the Wedding time to 7:00 pm"; the list is newest first and its first entry is `current`.
  - "Go back" to the first version:
    - the page server shows the old time;
    - a new version "Went back to …" is recorded;
    - guests and replies are untouched;
    - a password, music and wishes setting changed since are kept;
    - a deleted photo is dropped.
  - 31 publishes keep 30 versions.
  - A viewer gets 404 on the list and on going back; another couple's version id gives 404.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run page-history`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same and the events/publish tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): page history and going back`.

### Task 6: Download all photos

**Files:**
- Modify:
  - `packages/db/src/schema.ts` (exports `kind`, `eventId`), migration `0017_photo_downloads`;
  - `packages/db/src/data-queries.ts` (`createExport(db, userId, { kind, eventId })`, `latestExport(db, userId, kind)`, `latestPhotoExport`, `countRecentExports` by kind);
  - `workers/api/src/data/export.ts` (the `photos` kind);
  - `workers/api/src/routes/data.ts` (download name);
  - `workers/api/src/email.ts` (`photosReadyEmail`).
- Create: `workers/api/src/routes/photos-download.ts`.
- Test: `workers/api/test/photos-download.test.ts`

- [ ] **Step 1: Write failing tests.**
  - An editor asks: 202, one queue message. The job writes a ZIP of `{slug}-001.webp`… (1600 px files), marks it ready, and emails "Your photos are ready" with `/account/photos`.
  - `GET` shows ready with the size.
  - The download is named `{slug}-photos.zip`.
  - A viewer gets 404.
  - Your data's `GET /v1/me/exports` doesn't show the photo download.
  - Another person's export id gives 404.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run photos-download export`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat: download all photos as one ZIP`.

### Task 7: The account screens

**Files:**
- Create: `apps/app/src/routes/ReplyEmails.tsx` (`/more/emails`), `apps/app/src/routes/Pages.tsx` (`/more/pages`, with the copy sheet), `apps/app/src/routes/History.tsx` (`/page/history`), `apps/app/src/components/PhotosDownload.tsx`.
- Modify: `apps/app/src/main.tsx`, `apps/app/src/routes/More.tsx`, `apps/app/src/routes/MyPage.tsx`, `apps/app/src/routes/Photos.tsx`, `apps/app/src/styles/app.css`.

- [ ] **Step 1: Build the screens to the boards** with the words in Decisions.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/app typecheck` and its build. Expected: PASS.
- [ ] **Step 3:** Commit `feat(app): reply emails, your pages and copy, page history, download all photos`.

### Task 8: e2e, docs and the final review

**Files:**
- Create: `e2e/account-tools.mjs` (`pnpm e2e:account-tools`).
- Modify: `docs/status.md`, `docs/02-data-model.md`, `docs/04-design-system.md`, `docs/07-launch.md` (section M: the cron, Resend's daily limit), `apps/site/src/pages/privacy.astro` (emails about replies carry counts only).

- [ ] **Step 1: Write the e2e.**
  - A couple makes and publishes a page; a guest replies; the API log shows the summary email isn't sent (daily). The couple sets "Every reply"; a second reply prints an email with "coming" and no guest name.
  - In Page history, after changing the story and publishing, "Go back to this" on the first entry shows the old story on the page.
  - In Your pages, "Copy" as a Wedding makes a second page, and the account switches to it.
  - On Photos, "Email me the link" says "On its way to …".
- [ ] **Step 2:** Run `node e2e/with-stack.mjs node e2e/account-tools.mjs`. Expected: "Account tools passed".
- [ ] **Step 3:** Run `pnpm test && pnpm typecheck && pnpm lint`, and e2e `couple-flow`. Expected: green.
- [ ] **Step 4:** Docs; final self-review; push.
