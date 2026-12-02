# Admin Designs, Support Inbox and Your Data (Part 7b) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give staff three tools and couples one:
- admin sees what each design shows and sets its "New" badge with an end date;
- the contact form and the account's Help form land in an admin support inbox, where replies go out by email;
- couples can download everything they gave us, or delete their account, from a "Your data" screen.

**Architecture:**
- **Designs:** at upload, each design's `shows` list is worked out by rendering every section with a full sample page and keeping those that draw something. It is stored on the design, with a new `newUntil` date.
  - The API's design lists give `shows` and `isNew`.
  - Publishing design details writes KV `site:designs`, which the website's pages rendered on request read for the New badge.
- **Support:** messages go into new D1 tables (`support_messages`, `support_replies`). The public form is protected by Turnstile and a rate limit. Staff replies are sent with Resend, with `reply_to` set to hello@linksmyevent.com.
- **Your data:**
  - The download is a background job. A Cloudflare Queue message builds one ZIP in R2: `pages.json`, `guests.csv` and `replies.csv` per page, and the photos. An email then points to the account, where the ZIP downloads behind sign-in for 7 days.
  - Deleting an account removes everything owned. That includes D1 rows, R2 photos, KV keys and own domains. Only anonymised counts are kept, in `deleted_accounts`.

**Tech Stack:** Hono + D1 + KV + R2 + Cloudflare Queues (API Worker), Resend, Turnstile, React (account, admin), Astro (contact page), Vitest, Playwright.

**Spec:**
- `docs/superpowers/plans/2026-11-30-build-roadmap.md`, Part 7, items 4–6.
- Boards: AdminDesigns, AdminSupport (2.15) and YourData (2.18) on https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP.
- `docs/02-data-model.md` and CLAUDE.md "Privacy" (DPDP Act).

## Decisions

- **What a design shows** = the sections whose template draws non-empty HTML for the full sample page.
  - The sections are `cover`, `countdown`, `story`, `functions`, `rsvp`, `album`, `livestream`, `links` and `faq`; `footer` is not listed.
  - Shown with plain names: "Countdown", "Functions", "Map", "Replies", "Photos", "Our story", "Live stream", "Links" and "Questions". "Map" means the functions section draws a map link.
  - Worked out at upload and stored on the version. Designs uploaded before this are worked out on first read and saved.
- **"New" badge:** `templates.newUntil` (an ISO date, or null). It is New while `newUntil` ≥ today.
  - Admin sets it with a date field and "Clear".
  - The app's design picker and the website's pages rendered on request (home, designs gallery, design pages) follow it.
  - Pages built ahead of time (occasion, city, guide) never show New, so it can't go stale there.
- **Support statuses:** `open`, `waiting` (we replied, waiting for them) and `done`.
  - A new message from the same email address does not reopen an old one; each message is its own thread.
  - Replies are sent by email only. Their answers come back to hello@ by email, not into the inbox; the Resend inbox is a later step.
- **Permissions:** `support.read` and `support.reply` for super_admin and support; `templates.read` and `templates.publish` (existing) for design details.
- **Help form in the account:** More → Help opens a form (subject, message). The page and the email come from the session; no Turnstile, since the person is signed in.
- **Contact form on the website:**
  - The fields are name, email, "What is it about?" (Help with my page / Ideas and feedback / Report a page / Something else) and message, with Turnstile.
  - It allows 5 a minute per IP (`SUPPORT_LIMITER`, namespace 1004).
  - It is posted to `POST /v1/public/support`. The site page posts with `fetch` and shows "Thanks. We'll reply within one working day." It works without JavaScript too: a plain form POST that redirects back with `?sent=1`.
- **Download ZIP:**
  - Stored (not compressed) with CRC-32, written by our own small `zip.ts`, with no new dependency.
  - Stored in R2 at `exports/<userId>/<exportId>.zip`, kept 7 days, then removed by the nightly cron.
  - At most one download in progress per person, and at most 3 a day.
- **Queue:** `EXPORTS` (producer and consumer in the API Worker), with queue names `lme-exports-dev`, `-staging` and production `lme-exports`.
  - The consumer retries twice, then marks the export `failed` and emails "We couldn't prepare your download".
  - On Workers Paid, queues are included. Locally, Miniflare runs them.
- **Deleting an account:**
  1. Type "delete", then `POST /v1/me/delete`.
  2. For every workspace the person owns, everything is deleted:
     - own domains: Cloudflare hostname, KV `host:`, row;
     - live pages: KV `pub:` and `slug:`;
     - R2 objects under `media/<workspace>/` and `exports/<user>/`;
     - the workspace, which cascades to events, guests, replies, media, invites, reminders and domains.
  3. Memberships in other people's workspaces are removed.
  4. Feedback, sessions, accounts and verifications are deleted, then the user row.
  5. One `deleted_accounts` row keeps only counts (pages, guests, replies, photos) and the day.
  6. A last email confirms it.
  - The staff audit log keeps its entries (a security record, ids only). Nightly backups age out in 30 days; the privacy page already says so.
- **Owners with helpers:** deleting removes the pages for the helpers too, and the confirmation says so when there are helpers.

## Global Constraints

- Never log names, phone numbers, emails or message text. Support emails go only to Resend.
- Limits on the server; Zod at every input; `{ error: { code, message } }`.
- Plain words: "Your data", "Download everything", "Delete my account", "Mark done", "Send reply".
- Phone first; real buttons, labels and dialogs; touch targets ≥ 44 px.
- No new paid service. Queues and R2 are already part of Workers Paid, the launch plan. No new dependency on the event page.
- IDs: `sup_` (support message), `rep_` (reply), `exp_` (export), `del_` (deleted account counts).

## Review Focus

1. **A signed-in person asks for someone else's export** (`GET /v1/me/exports/<other id>/download`). They get 404. *Task 6 test.*
2. **Deleting an account that is also a helper on someone else's page.** Only the membership goes; the other couple's page and replies stay whole. *Task 7 test.*
3. **Deleting while a download is being prepared, or with an own domain live.** The ZIP is removed, the Cloudflare hostname is removed (a 404 counts as gone), and nothing in KV still points at the deleted page. *Task 7 test.*
4. **A contact form flood.** Turnstile plus 5 a minute per IP give 429. An empty or 10,000-character message gives a 400 with plain words. *Task 3 tests.*
5. **A design section that draws only whitespace or an HTML comment.** It counts as not shown. A design that shows only the cover is allowed ("Names and date only"). *Task 1 tests.*

---

### Task 1: What a design shows, and its New badge

**Files:**
- Create: `packages/renderer/src/shows.ts` (`sectionsShown(bundle, sample)`, `SHOW_NAMES`); export it.
- Modify:
  - `packages/db/src/schema.ts`: `templates.newUntil` text null; `template_versions.shows` json string[] null. Migration `0008_design_details.sql`.
  - `packages/db/src/admin-queries.ts`: `setTemplateNewUntil`, `setVersionShows`.
  - `workers/api/src/admin/routes.ts`:
    - upload stores `shows`;
    - `PATCH /v1/admin/templates/:slug` accepts `newUntil` (`YYYY-MM-DD | null`), audited `template.new_until`;
    - `GET /v1/admin/templates` returns `shows` and `newUntil`;
    - after changes, `writeDesignMeta(env)` writes KV `site:designs` `{ [slug]: { newUntil, shows } }`.
  - `workers/api/src/routes/events.ts`: `/v1/templates` adds `isNew` and `shows`.
- Test: `packages/renderer/test/shows.test.ts`, `workers/api/test/admin-designs.test.ts`

**Interfaces:**
- Produces:
  - `sectionsShown(bundle: TemplateBundle, content: EventContent): SectionId[]`.
  - `SHOW_NAMES: Record<SectionId | 'map', string>`.
  - `designShows(ids: SectionId[], functionsDrawMap: boolean): string[]` gives the plain names in page order.
  - `isNewDesign(newUntil: string | null, today: string): boolean`.

- [ ] **Step 1: Write failing tests.**
  - Simple shows the cover, countdown, functions, rsvp and album.
  - A bundle whose `story.liquid` is `{% comment %}x{% endcomment %}  ` doesn't show the story.
  - A bundle with only a cover shows `['cover']`.
  - `isNewDesign('2026-12-31', '2026-12-02')` is true; `('2026-12-01', '2026-12-02')` is false; `(null, …)` is false.
  - Admin: PATCH `newUntil` → audit row, and KV `site:designs` has it. A bad date → 400. A designer can set it; support gets 403.
  - `/v1/templates` lists `isNew` and `shows`.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/renderer test -- shows` and `pnpm --filter @linksmyevent/api exec vitest run admin-designs`. Expected: FAIL.
- [ ] **Step 3:** Implement. Render each section alone with the renderer's sample page from `test/fixtures` (the 5-function wedding). Strip comments and whitespace; non-empty means shown.
- [ ] **Step 4:** Run the same commands. Expected: PASS.
- [ ] **Step 5:** Commit `feat: what each design shows, and its New badge`.

### Task 2: Admin Designs and the New badge on the website and in the app

**Files:**
- Modify:
  - `apps/admin/src/routes/Designs.tsx`: a "What it shows" column, and a "New badge until" date field with "Clear" (`templates.publish`).
  - `apps/site/src/lib/settings.ts`: `loadSettings` also returns `designs` from KV `site:designs` (60 s cache).
  - `apps/site/src/components/DesignTile.astro`: prop `isNew?: boolean`, default `false`.
  - Pages rendered on request (`index.astro`, `templates.astro`, `templates/[slug].astro`, `Header.astro` "Just added") pass `isNewDesign(meta.newUntil, today)`.
  - `apps/site/src/content/templates.ts`: `isNew` stays only as the fallback when KV has nothing for a design.
  - `apps/app/src/components/DesignPicker.tsx`: a "New" pill when `isNew`.
- Test: `apps/site/src/lib/settings.test.ts` (extend), with `loadSettings` reading `site:designs` and ignoring malformed data.

- [ ] **Step 1: Write the failing site test.**
  - `designs` is `{}` without KV.
  - `{ celeste: { newUntil: '2027-01-31' } }` is read.
  - A malformed date is dropped.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/site test -- settings`. Expected: FAIL.
- [ ] **Step 3:** Implement the site, admin and app changes.
- [ ] **Step 4:** Run `pnpm --filter @linksmyevent/site test`, then the `typecheck` of site, admin and app, then `node apps/site/scripts/check-ui.mjs` (`design-cards` and `strip` still pass). Expected: PASS.
- [ ] **Step 5:** Commit `feat: admin sets the New badge; the website and app follow it`.

### Task 3: Support messages: tables and the two forms' API

**Files:**
- Modify:
  - `packages/db/src/schema.ts`: `support_messages` and `support_replies`; migration `0009_support.sql`.
  - `packages/db/src/support-queries.ts` (create).
  - `packages/content/src/ids.ts`: `sup`, `rep`, `exp`, `del`.
- Create: `workers/api/src/routes/support.ts`:
  - `POST /v1/public/support` (Turnstile, `SUPPORT_LIMITER`);
  - `POST /v1/support` (signed in).
- Modify: `workers/api/src/env.ts`, `wrangler.toml` (`SUPPORT_LIMITER` 1004 in every environment), `app.ts`.
- Test: `workers/api/test/support.test.ts`

**Interfaces:**
- Produces:
  - **Table `support_messages`:**
    - `id`, `name`, `email`, `userId` null, `eventId` null;
    - `topic` (`help|feedback|report|other`), `message` (≤ 4,000);
    - `status` (`open|waiting|done`), `source` (`website|account`), `ipHash` null;
    - `createdAt`, `updatedAt`.
  - **Table `support_replies`:** `id`, `messageId` (cascade), `staffId`, `body` (≤ 4,000), `createdAt`.
  - **Queries:** `createSupportMessage`, `listSupport(db, status)`, `supportCounts(db)`, `getSupport(db, id)` (with replies), `addSupportReply`, `setSupportStatus`.

- [ ] **Step 1: Write failing tests.**
  - The public form needs Turnstile (403 without it).
  - The 6th message in a minute from one IP → 429 `too_many`.
  - An empty message → 400 "Please write your message."; more than 4,000 characters → 400.
  - A bad email → 400 "Please check your email address."
  - A signed-in message stores `userId`, the account email and the current page, with `source: 'account'`.
  - Nothing of the message is logged: spy on `console.log` and `console.error`.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run support`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): support messages from the website and the account`.

### Task 4: Admin support inbox

**Files:**
- Create: `workers/api/src/admin/support.ts`:
  - `GET /v1/admin/support?status=` → `{ messages, counts }`;
  - `GET /v1/admin/support/:id`;
  - `POST /v1/admin/support/:id/reply` `{ body }` → sends the email and sets the status to `waiting`;
  - `POST /v1/admin/support/:id/status` `{ status }`.
- Modify: `workers/api/src/admin/routes.ts` (permissions and register); `workers/api/src/email.ts` (`supportReplyEmail(to, name, subject, body)` with `replyTo: hello@`; `Email` gains an optional `replyTo`, which `sendWithResend` passes as `reply_to`).
- Create: `apps/admin/src/routes/Support.tsx` (board AdminSupport); nav "Support" with an open-count badge.
- Test: `workers/api/test/admin-support.test.ts`

- [ ] **Step 1: Write failing tests.**
  - A designer → 403.
  - Support lists open messages with counts `{open, waiting, done}`.
  - A reply sends one email to the person: subject "Re: {first line of their message}", text containing the reply, and `replyTo` hello@. The status becomes `waiting`, and the reply is in the thread with the staff member.
  - "Mark done" → `done`.
  - An empty reply → 400.
  - Every action is in the audit log, without the message text.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run admin-support`. Expected: FAIL.
- [ ] **Step 3:** Implement the API and the screen.
  - The screen has tabs "Open N", "Waiting N" and "Done".
  - The list shows the name, how long ago, the first line and the status.
  - The detail shows the person, their email, "Open their page", "Mark done", the thread, and a "Reply" field with "Send reply" and the hint "Sent by email. They can reply to it."
- [ ] **Step 4:** Run the same test, then `pnpm --filter @linksmyevent/admin typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(admin): support inbox`.

### Task 5: The two forms

**Files:**
- Modify: `apps/site/src/pages/contact.astro`:
  - a form (name, email, topic, message, Turnstile) above the existing ways to write;
  - a progressive enhancement script under 2 KB;
  - the no-JS POST goes to the API, which redirects to `/contact?sent=1`.
- Create: `apps/app/src/routes/HelpForm.tsx` at `/more/help`. More → Help opens it.
- Modify: `workers/api/src/routes/support.ts`: a form-encoded POST answers 303 to `${SITE_ORIGIN}/contact?sent=1`.
- Test: `workers/api/test/support.test.ts` (extend): the form-encoded post gives a 303 to `/contact?sent=1`. `apps/site/scripts/check-ui.mjs`: the contact form has labels and a 44 px button.

- [ ] **Step 1: Write the failing API test** for the form-encoded post.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement the API change, the contact page and the account form.
- [ ] **Step 4:** Run the API test, `pnpm --filter @linksmyevent/site build`, `check-site.mjs`, `check:ui` (with `contact` added) and the app typecheck. Expected: PASS.
- [ ] **Step 5:** Commit `feat: contact form and account help form`.

### Task 6: Download everything

**Files:**
- Create:
  - `workers/api/src/data/zip.ts` (`zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array`, CRC-32);
  - `workers/api/src/data/export.ts` (`buildExport(env, userId)`, `handleExportBatch(batch, env, deps)`);
  - `workers/api/src/routes/data.ts`:
    - `POST /v1/me/exports`;
    - `GET /v1/me/exports` (the latest, with status);
    - `GET /v1/me/exports/:id/download`.
- Modify:
  - `packages/db/src/schema.ts`: `exports` (id, userId, status `preparing|ready|failed`, r2Key, createdAt, readyAt, expiresAt); migration `0010_exports.sql`.
  - `workers/api/src/index.ts`: the `queue` handler.
  - `wrangler.toml`: queue producer and consumer per environment (`max_retries = 2`).
  - `env.ts`: `EXPORTS?: Queue`.
  - `ops.ts`: the nightly cron deletes expired exports.
  - `email.ts`: `exportReadyEmail` and `exportFailedEmail`.
- Test: `workers/api/test/zip.test.ts`, `workers/api/test/export.test.ts`

**Interfaces:**
- Produces:
  - `zipStore(files)` gives a valid ZIP. The test reads it back with a small central-directory reader and checks CRCs with `node:zlib` `crc32`.
  - Export contents:
    - `README.txt`;
    - `pages/<slug>/page.json` (content, status, link);
    - `pages/<slug>/guests.csv` (name, phone, group, party size, notes, status);
    - `pages/<slug>/replies.csv` (name, phone, coming, count, food, message, answers, date);
    - `pages/<slug>/photos/<n>.webp` (1600 px).
  - CSV is RFC 4180 with a UTF-8 BOM, so Excel opens Malayalam and Tamil text correctly.

- [ ] **Step 1: Write failing tests.**
  - `zipStore` round-trips two files, with the right CRCs.
  - `POST /v1/me/exports` queues one message (a fake queue in tests) and answers 202 `{ export: { status: 'preparing' } }`.
  - A second post while one is preparing gives the same export, not a new one. The 4th in a day → 429.
  - `handleExportBatch` builds the ZIP in R2 with the files above for a page with 2 guests, 1 reply and 1 photo; it marks the export ready, with an expiry 7 days on, and emails the person a link to `/account/more/data`.
  - Download as the owner → 200 `application/zip` with `Content-Disposition` naming `linksmyevent-data.zip`. As someone else → 404. After expiry → 410 "This download has expired. Prepare a new one."
  - The consumer failing twice → status `failed` and one "couldn't prepare" email.
  - The nightly cron removes expired ZIPs.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run zip export`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): download everything, prepared in the background`.

### Task 7: Delete my account

**Files:**
- Create: `workers/api/src/data/delete.ts` (`deleteAccount(env, deps, userId)`).
- Modify:
  - `routes/data.ts`: `POST /v1/me/delete` `{ confirm: 'delete' }`.
  - `packages/db/src/schema.ts`: `deleted_accounts` (id, day, pages, guests, replies, photos); migration `0011_deleted_accounts.sql`.
  - `email.ts`: `accountDeletedEmail`.
- Test: `workers/api/test/delete-account.test.ts`

**Interfaces:**
- Consumes: Part 6 `removeDomain` / `clientFor`; `removeSnapshot` from the renderer; Task 6 exports.
- Produces: `deleteAccount(env, { fetch, sendEmail }, userId)` returns `{ pages, guests, replies, photos }`.

- [ ] **Step 1: Write the failing "nothing left" test.**
  - Set up an owner with:
    - two pages, one of them live with an own domain;
    - guests, replies and photos (R2 objects);
    - a helper on their page;
    - a ready export;
    - feedback;
    - their own helper membership on another couple's page.
  - Then `POST /v1/me/delete` with `{ confirm: 'delete' }`. Without it → 400.
  - Afterwards, every D1 table (`sqlite_master`, all rows as JSON) has no trace of the user's id, email, workspace id, event ids, guest names or phones. `audit_log` is excluded.
  - No KV key or value mentions the event ids, slugs or hostname.
  - R2 has no object under `media/<workspace>/` or `exports/<user>/`, and Cloudflare got a DELETE for the hostname.
  - `deleted_accounts` has one row with the right counts and no ids.
  - The other couple's page, its replies and the other members are untouched.
  - The session no longer works (401).
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api exec vitest run delete-account`. Expected: FAIL.
- [ ] **Step 3:** Implement, in this order: external things first (Cloudflare, KV, R2), then D1 in one `batch`, then the email.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): delete my account, leaving only counts`.

### Task 8: Your data screen, e2e, docs and the final review

**Files:**
- Create: `apps/app/src/routes/YourData.tsx` at `/more/data` (board YourData); a More row "Your data".
- Create: `e2e/your-data.mjs` (`pnpm e2e:your-data`).
- Modify: `docs/status.md`, `docs/02-data-model.md`, `docs/04-design-system.md`, `docs/07-launch.md` (create the queues; Workers Paid before launch), `apps/site/src/pages/privacy.astro` (how to download and delete).

- [ ] **Step 1: Build the screen** to match the board.
  - Title "Your data", line "Everything you and your guests gave us, yours to take or delete."
  - "Download everything" lists: Your pages ("Words, functions and settings"), Guests and replies ("As a spreadsheet") and Photos ("As one ZIP file, by email link").
  - "Prepare my download" shows "We're preparing it. We'll email {email} a link within an hour."
  - When ready: "Download (ready until {date})".
  - "Delete my account" explains: "Deletes your pages, photos and guest list. Replies are kept only as numbers, without names."
  - The dialog says: "Delete everything?", "Your pages go offline, photos are deleted and guest names are removed from replies. This can't be undone." When there are helpers it adds: "Your helpers lose these pages too."
  - It has "Type “delete” to confirm", "Delete my account" and "Keep my account". After deleting, it goes to the website home with a "Your account is deleted" note.
- [ ] **Step 2: Write `e2e/your-data.mjs`.**
  - Sign in, make a page, prepare a download; the local queue runs it.
  - Read the email link in the API log, download, and check it is a ZIP holding `page.json`.
  - Delete the account and check that signing in again starts fresh.
- [ ] **Step 3:** Run `node e2e/with-stack.mjs node e2e/your-data.mjs`. Expected: "Your data passed".
- [ ] **Step 4:** Run `pnpm test && pnpm typecheck && pnpm lint`, and e2e `helpers` and `couple-flow`. Expected: green.
- [ ] **Step 5:** Update the docs, then the final self-review and push.
