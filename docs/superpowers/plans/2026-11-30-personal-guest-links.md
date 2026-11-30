# Personal Guest Links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every guest gets their own link that greets them by name and fills in their reply, while the page stays one cached copy for everyone.

**Architecture:** A token per guest (`guests.token`, already in the schema). The page server serves the same cached page for `?g=` and adds a `POST /_guest` that asks the API (service binding) for the guest's name and earlier reply; the page script fills them in. Replies carry `guestToken`, so they land on the guest and update their reply. The couple app shows, sends and renews each guest's link.

**Tech Stack:** Zod (`packages/content`), Drizzle + D1 (`packages/db`), Hono (`workers/api`, `workers/render`), the page script (`workers/render/runtime`), LiquidJS designs, React (`apps/app`), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-personal-guest-links-design.md`

## Global Constraints

- Every guest sees every function; nothing in this plan filters functions per guest (`CLAUDE.md` do-not-build list).
- Link: the page URL plus `?g=<token>`. New tokens: 12 characters from `0-9a-z`. Accepted everywhere: `/^[a-z0-9]{8,24}$/` (old rows are backfilled with 12 hex characters).
- "May have been forwarded" at **4** or more phones; keep at most **10** phone hashes per guest; a hash is 16 hex characters of SHA-256.
- The guest answer (API and `/_guest`) has `Cache-Control: no-store` and only `name` and `reply { attending, guestCount, food, functions[{ functionId, attending }] }`. Never phone, message or answers.
- Never log guest names, phones, tokens or device ids (no `console.*` with them; Sentry already scrubs, do not add context).
- The event page gains no dependency and no render per guest; its weight budget is unchanged.
- UI words exactly as in the spec; buttons are pills, touch targets at least 44 px.
- Commits end with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and
  `Claude-Session: https://claude.ai/code/session_013mpb7FD2Y1w3tHhw2VjaNN`

## Review Focus

1. A guest name with markup or quotes (`<b>Ravi</b>`, `O'Brien`) must show as plain text in the greeting and the form, never as HTML. Test in Task 5.
2. Phone storage that throws (private browsing, some in-app browsers) must not stop the greeting. Test in Task 5.
3. A renewed or unknown token must give the plain page with no error, and a reply from it must still save as a plain reply. Tests in Tasks 2 and 5.
4. A guest who first replied from the plain link with their phone, then from their own link, must end with one reply, not two. Tests in Tasks 1 and 2.
5. With the Free reply limit full (beta switch off), a guest changing their reply from their link must still be allowed. Test in Task 2.

---

### Task 1: Tokens, phones and replies in the data layer

**Files:**
- Modify: `packages/content/src/rsvp.ts` (schema), `packages/content/src/ids.ts` (token maker), `packages/content/src/index.ts` (exports if needed)
- Modify: `packages/db/src/schema.ts` (guests), `packages/db/src/app-queries.ts`, `packages/db/src/queries.ts` (`saveRsvp`)
- Create: `packages/db/migrations/0004_guest_links.sql` (+ drizzle meta)
- Test: `packages/content/test/rsvp.test.ts`, `packages/db/test/queries.test.ts`

**Interfaces:**
- Produces (content): `GUEST_TOKEN: RegExp` (`/^[a-z0-9]{8,24}$/`), `newGuestToken(): string`, `RsvpSubmission.guestToken?: string`.
- Produces (db):
  - `GuestView` gains `token: string | null`, `linkPhones: number`.
  - `interface GuestByToken { id: string; name: string; phone: string | null; reply: ReplyView | null }`
  - `guestByToken(db: DB, eventId: string, token: string): Promise<GuestByToken | null>`
  - `recordLinkDevice(db: DB, guestId: string, hash: string): Promise<number>` (phones counted after recording)
  - `newGuestLinkToken(db: DB, eventId: string, guestId: string): Promise<string | null>`
  - `RsvpInput.replyId?: string` — update exactly this reply; with it, an empty phone or message keeps the reply's earlier one.

- [ ] **Step 1: Write the failing tests**

`packages/content/test/rsvp.test.ts`:
```ts
it('takes the token from a guest’s own link', () => {
  const ok = RsvpSubmissionSchema.parse({ name: 'Anjali', attending: 'yes', guestToken: 'k3f9x2ab7qmd' })
  expect(ok.guestToken).toBe('k3f9x2ab7qmd')
  expect(RsvpSubmissionSchema.safeParse({ name: 'A', attending: 'yes', guestToken: '../etc' }).success).toBe(false)
})
it('makes 12-letter tokens from lowercase letters and digits', () => {
  const a = newGuestToken(), b = newGuestToken()
  expect(a).toMatch(/^[0-9a-z]{12}$/); expect(a).not.toBe(b); expect(GUEST_TOKEN.test(a)).toBe(true)
})
```
`packages/db/test/queries.test.ts`, new `describe('personal guest links')`:
- `it('gives every new guest their own link token')` — two `addGuest` rows: tokens match `/^[0-9a-z]{12}$/` and differ.
- `it('finds a guest by their token only on their own event')` — `guestByToken(db, eventA, tokenA)` returns `{ name }`; `guestByToken(db, eventB, tokenA)` and `guestByToken(db, eventA, 'nope12345678')` return `null`.
- `it('finds the reply a guest sent from their phone before they had a link')` — guest with phone `+919895012345`, `saveRsvp` with that phone and no guestId; `guestByToken(...).reply?.attending === 'yes'`.
- `it('counts each phone once and keeps at most ten')` — `recordLinkDevice(db, id, 'a')` twice → `1`; twelve different hashes → `10`; `guestsWithReplies` gives `linkPhones: 10`.
- `it('stops the old token and forgets the phones on a new link')` — `newGuestLinkToken` returns a new token; old token → `null`; `linkPhones: 0`; another event's guest id → `null`.
- `it('updates the guest’s own reply and keeps their phone and message when left empty')` — first `saveRsvp({ phone, message: 'See you!' })`; then `saveRsvp({ guestId, replyId: first.id, attending: 'no', name: 'Anjali Nair' })` → `updated: true`, one row for the event, phone and message unchanged, `guestId` set.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @linksmyevent/content test -- rsvp && pnpm --filter @linksmyevent/db test -- queries`
Expected: FAIL (`newGuestToken` / `guestByToken` not exported, `guestToken` stripped).

- [ ] **Step 3: Implement**

- `GUEST_TOKEN` and `newGuestToken` (nanoid `customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 12)`) in `ids.ts`; `guestToken: z.string().regex(GUEST_TOKEN).optional()` in the schema.
- `guests.linkDevices`: `json<string[]>()('link_devices').notNull().default(sql\`'[]'\`)`-style so the migration's `ALTER TABLE` carries `DEFAULT '[]' NOT NULL`.
- Generate the migration with `pnpm --filter @linksmyevent/db exec drizzle-kit generate --name guest_links`, then append:
  ```sql
  --> statement-breakpoint
  UPDATE `guests` SET `token` = lower(hex(randomblob(6))) WHERE `token` IS NULL;
  ```
- `addGuest` sets `token: newGuestToken()` (also used by `linkReply`'s new guest). Extract the guest-list matching rule (linked reply, else an unlinked reply from the guest's phone) into one helper used by both `guestsWithReplies` and `guestByToken`.
- `recordLinkDevice`: read the list, append the hash if absent, keep the last 10, write, return the length.
- `saveRsvp`: when `replyId` is set, `existing` is that reply on `input.eventId` (falls back to the usual rule if it is gone); `phone: input.phone ?? old.phone`, `message: input.message ?? old.message`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @linksmyevent/content test && pnpm --filter @linksmyevent/db test && pnpm --filter @linksmyevent/db migrate:local`
Expected: all pass; the local migration applies `0004_guest_links`.

- [ ] **Step 5: Commit**

```bash
git add packages/content packages/db
git commit -m "feat(db): a link token per guest, phones that opened it, replies by guest"
```

---

### Task 2: The API: links for the couple, the guest's answer, replies from a link

**Files:**
- Modify: `workers/api/src/routes/guests.ts`, `workers/api/src/routes/public-rsvp.ts`, `workers/api/src/app.ts` (register)
- Create: `workers/api/src/routes/public-guest.ts`
- Test: `workers/api/test/couple-app.test.ts` ("guests and replies"), `workers/api/test/rsvp.test.ts`

**Interfaces:**
- Consumes: Task 1's `guestByToken`, `recordLinkDevice`, `newGuestLinkToken`, `GuestView.token/linkPhones`, `RsvpInput.replyId`, `hashIp` (`workers/api/src/turnstile.ts`), `eventUrl(env, slug)` (`routes/events.ts`).
- Produces:
  - `GET /v1/events/:id/guests` items gain `link: string | null` (`eventUrl(env, slug) + '?g=' + token`), `forwarded: boolean` (`linkPhones >= 4`), `linkPhones: number`; `token` is not sent.
  - `POST /v1/events/:id/guests/:guestId/new-link` (editor) → `200 { link }` or 404.
  - `registerPublicGuest(app: Hono<AppEnv>)`: `POST /v1/public/events/:eventId/guest`, body `{ token: string, device?: string }` (device `/^[A-Za-z0-9_-]{8,64}$/`) → `200 { name, reply }`, `Cache-Control: no-store`; 404 `not_found` "This link has changed. Ask the couple for their new link."; 429 from `RSVP_LIMITER` with key `guest:<ip>:<eventId>`; only when the KV snapshot is live.

- [ ] **Step 1: Write the failing tests**

`couple-app.test.ts`:
- `it('gives each guest their own link, and a new one on request')` — the list shows `link` matching `^http://.+\?g=[0-9a-z]{12}$` and no `token` key; `new-link` returns a different link; a stranger gets 404 on `new-link`.
- `it('marks a link opened on four phones')` — four public guest calls with different `device` → list shows `forwarded: true, linkPhones: 4`; after three, `forwarded: false`.

`rsvp.test.ts`, new `describe('a guest’s own link')` (add guests with `addGuest` from `@linksmyevent/db`):
- `it('greets the guest with only their name and earlier choices')` — after a reply with phone and message, the answer is exactly `{ name, reply: { attending, guestCount, food, functions } }` (`Object.keys` checks; JSON text contains neither the phone nor the message), header `cache-control: no-store`.
- `it('turns away unknown tokens and other events’ tokens')` — 404 with the spec's message for both.
- `it('updates the guest’s reply from their link and links it')` — plain reply with the guest's phone, then a reply with `guestToken` and no phone → `updated: true`; `rsvpSummary(db, eventId).replies` unchanged; the row has `guestId`.
- `it('saves a reply with an unknown token as a plain reply')` — 200, row has `guestId: null`.
- `it('lets a guest change their reply from their link when the free replies are full')` — beta switch off, 100 replies, then the guest's update → 200.
- `it('rate limits guest lookups')` — `limiterAllows = false` → 429.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @linksmyevent/api test -- couple-app rsvp`
Expected: FAIL (no `link` field, 404 on the new routes).

- [ ] **Step 3: Implement** the routes and the token branch in `public-rsvp.ts`: with a valid token, `guestId` and `replyId` come from `guestByToken`, `isUpdate` is `Boolean(guest.reply)`; an unknown token is ignored. Device hash: `(await hashIp(\`device:${device}\`, c.env.IP_HASH_SALT ?? '')).slice(0, 16)`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @linksmyevent/api test && pnpm --filter @linksmyevent/api typecheck`
Expected: all pass (the known flaky 2FA "fresh code" test may need a rerun if the 30 s window rolls over).

- [ ] **Step 5: Commit**

```bash
git add workers/api
git commit -m "feat(api): personal guest links, the guest's answer and replies from a link"
```

---

### Task 3: The page server: `/_guest` and personal links

**Files:**
- Modify: `workers/render/src/app.ts`
- Test: `workers/render/test/rsvp-proxy.test.ts` (new `describe('POST /_guest')`), `workers/render/test/routing.test.ts` (or the file that already serves a live page from KV)

**Interfaces:**
- Consumes: Task 2's `POST /v1/public/events/:eventId/guest`.
- Produces: `POST /_guest` with JSON `{ eventId, token, device }` → the API's status and JSON, `Cache-Control: no-store`; 404 for an `eventId` not matching `/^evt_[A-Za-z0-9_-]+$/`; 503 "Replies are not working right now." style message when `API` is missing.

- [ ] **Step 1: Write the failing tests**
- `it('passes the token and device to the API for that event, with the guest’s IP')` — the fake `API.fetch` records url `https://api.internal/v1/public/events/evt_priyarahul01/guest`, body `{ token, device }` (no `eventId`), IP header; response has `cache-control: no-store`.
- `it('turns away a made-up event id')` → 404.
- `it('serves a personal link the same cached page, hidden from Google')` — `GET /?g=k3f9x2ab7qmd` and `GET /` give the same body; the `?g=` one has `x-robots-tag: noindex, nofollow` on both the first (uncached) and second (cached) request.

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm --filter @linksmyevent/render test -- rsvp-proxy routing`
Expected: FAIL (`/_guest` 404, no robots header).

- [ ] **Step 3: Implement** `/_guest` next to `/_rsvp` (same service-binding pattern) and, in the event-page route, wrap the cached or new response with `X-Robots-Tag: noindex, nofollow` when `url.searchParams.has('g')` (the cache key already ignores the query; do not change it).

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm --filter @linksmyevent/render test && pnpm --filter @linksmyevent/render typecheck`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add workers/render/src workers/render/test
git commit -m "feat(render): /_guest for personal links; personal links stay out of Google"
```

---

### Task 4: The greeting spot in the designs, and the checker

**Files:**
- Modify: `packages/template-kit/src/check/static.ts` (`checkPackage`), `packages/template-kit/src/preview.ts` (`/_guest` stub)
- Modify: `packages/template-kit/template/sections/cover.liquid`, `packages/template-kit/template/styles.css` (Simple)
- Modify: `templates/celeste/sections/cover.liquid`, `templates/celeste/styles.css`
- Modify: `docs/03-template-spec.md`, `docs/design/templates/celeste.md`
- Test: `packages/template-kit/test/check.test.ts`

**Interfaces:**
- Produces: the greeting spot `<… data-lme-guest hidden>… <… data-lme-guest-name></…>…</…>`; the kit preview's `POST /_guest`: token `sample` → `{ name: 'Anjali Nair', reply: null }`; `replied` → `{ name: 'Anjali Nair', reply: { attending: 'yes', guestCount: 2, food: <first food option of wedding-5-functions.json>, functions: <first function coming, the rest not> } }`; `html` → `{ name: '<b>Ravi</b> O\'Brien', reply: null }`; `long` → `{ name: 'Anantha Padmanabhan Venkataraman and family', reply: null }`; anything else → 404 `{ error: { code: 'not_found', message: 'This link has changed. Ask the couple for their new link.' } }`.

- [ ] **Step 1: Write the failing test**

`check.test.ts`: `it('fails a design without the greeting for personal links')` — the starter files with `data-lme-guest` removed from `sections/cover.liquid` → check 1 fails with a message containing `data-lme-guest` and `docs/03-template-spec.md`; the starter as shipped still passes (existing test).

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter @linksmyevent/template-kit test -- check`
Expected: FAIL (check 1 passes without the spot).

- [ ] **Step 3: Implement**
- Check 1 problem when no `layout.liquid` or `sections/*.liquid` file contains an attribute `data-lme-guest` (not followed by `-`) and one containing `data-lme-guest-name`: "Add the greeting for personal links: an element with data-lme-guest and hidden, holding one with data-lme-guest-name (docs/03-template-spec.md)".
- Simple: `<p class="greeting" data-lme-guest hidden>Dear <span data-lme-guest-name></span>,</p>` above the hosts line. Céleste: the same words as `.cover-greeting` above `.cover-kicker`, in the cover's type, wrapping long names inside the frame. Both designs: `[data-lme-guest][hidden]{display:none}`.
- The preview stub, as in Interfaces.
- `docs/03-template-spec.md`: drop the `guest` Liquid row; add "Greeting for personal links" under the rules (the spot, words and styling are the design's, the full name as typed, shown by the page script) and the extra rule under check 1. Céleste notes: one line on the greeting.

- [ ] **Step 4: Run to verify, and run the full checker on both designs**

Run: `pnpm --filter @linksmyevent/template-kit test && CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check packages/template-kit/template && CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check templates/celeste`
Expected: tests pass; both designs pass all ten checks (Céleste Lighthouse stays ≥ 85).

- [ ] **Step 5: Commit**

```bash
git add packages/template-kit templates/celeste docs/03-template-spec.md docs/design/templates/celeste.md
git commit -m "feat(designs): a greeting spot for personal links; the checker asks for it"
```

---

### Task 5: The page script fills in the guest

**Files:**
- Create: `workers/render/runtime/guest.ts`
- Modify: `workers/render/runtime/page.ts`
- Test: `workers/render/test/page-logic.test.ts`; create `packages/template-kit/test/guest-link.test.ts` (Chromium through `startPreview`, like `celeste.test.ts`)

**Interfaces:**
- Consumes: Task 3's `POST /_guest` (live) or Task 4's preview stub; the reply shape from Task 2.
- Produces:
  - `guestTokenFrom(search: string): string | null` — the `g` value when it matches `/^[a-z0-9]{8,24}$/`, else null. The page script keeps its own copy of the pattern: importing `@linksmyevent/content` would bring Zod into every event page.
  - `deviceId(storage: () => Pick<Storage, 'getItem' | 'setItem'>, make: () => string): string` — the stored `lme-device`, or a new one saved; a fresh one when storage throws.
  - Every reply from the page sends `guestToken` when the page was opened with a valid `g`.

- [ ] **Step 1: Write the failing tests**

`page-logic.test.ts`:
- `guestTokenFrom('?g=k3f9x2ab7qmd&x=1') === 'k3f9x2ab7qmd'`; `guestTokenFrom('?g=<script>')` and `guestTokenFrom('')` are null.
- `deviceId` keeps a stored id, saves a new one, and returns `make()` when `getItem` throws.

`guest-link.test.ts` (Simple and Céleste, 390 px):
- `it('greets the guest by name on their own link')` — `/render?g=sample`: the `[data-lme-guest]` element is visible with text containing `Anjali Nair`; `/render` without `g`: hidden.
- `it('fills in an earlier reply and sends the token')` — `/render?g=replied`: the coming choice is checked, the number of people is 2, food is the first option; the submit button reads `Update my reply`; after sending (route `/_rsvp` intercepted), the posted JSON has `guestToken: 'replied'`.
- `it('shows a name with markup as plain text')` — `?g=html`: the name element's `innerHTML` contains no `<b>` and its text is `<b>Ravi</b> O'Brien`.
- `it('stays the plain page when the link has changed')` — `?g=gone1234`: greeting hidden, the reply status is empty, the form still sends without `guestToken`.
- `it('keeps a long name inside the phone')` — `?g=long` at 360 px: `document.documentElement.scrollWidth <= 360`.

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm --filter @linksmyevent/render test -- page-logic && pnpm --filter @linksmyevent/template-kit test -- guest-link`
Expected: FAIL (`guest.ts` missing; no greeting shown).

- [ ] **Step 3: Implement** in `page.ts`: when a token is present and the page is neither `preview` nor `demo`, `POST /_guest` after first paint (never blocking the page); on success set `textContent` of each `[data-lme-guest-name]`, remove `hidden` from each `[data-lme-guest]`, and fill each `form[data-rsvp]` (name; `attending` radio; `functions` checkboxes; per-function `input[data-fn]` radios `coming`/`no`; `guestCount` select, input or stepper; `food`), set the button to `Update my reply` when there is a reply, then dispatch `change` so the form's own hiding rules run. The submit body adds `guestToken`. Failures are silent. Rebuild the runtime the way the render worker and the kit already do.

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm --filter @linksmyevent/render test && pnpm --filter @linksmyevent/template-kit test && pnpm --filter @linksmyevent/render typecheck`
Expected: all pass, including `celeste.test.ts`.

- [ ] **Step 5: Commit**

```bash
git add workers/render/runtime workers/render/test packages/template-kit/test
git commit -m "feat(page): personal links greet the guest and fill in their reply"
```

---

### Task 6: The couple app: send, copy and renew each guest's link

**Files:**
- Modify: `apps/app/src/lib/types.ts` (`Guest`), `apps/app/src/lib/words.ts`, `apps/app/src/routes/Guests.tsx`, `apps/app/src/styles/app.css` (only if a style is needed)
- Create: `e2e/guest-links.mjs`; Modify: `package.json` (`"e2e:guests": "node e2e/with-stack.mjs node e2e/guest-links.mjs"`)
- Modify: `docs/status.md`, `docs/04-design-system.md`
- Test: `e2e/guest-links.mjs`

**Interfaces:**
- Consumes: Task 2's `link`, `forwarded`, `linkPhones`, `POST …/new-link`; the whole page path (Tasks 3–5).
- Produces: `Guest.link: string | null`, `Guest.forwarded: boolean`, `Guest.linkPhones: number`; `inviteMessage(c: EventContent, link: string, guestName: string): string` =
  `Hi ${first}, ${names(c)} would love to have you with us. Here is your invitation, with all the details and a place to reply:\n${link}` (first = first word of the name, as `reminderMessage` does).

- [ ] **Step 1: Write the failing end-to-end test** `e2e/guest-links.mjs` (sign-in and setup as in `e2e/plus-lock.mjs`, Simple, at 390 × 844):
  1. Make the page live; in Guests add "Anjali Nair" (98950 12345) and "Ravi Kumar".
  2. Open Anjali: the sheet shows "Their own link" with a link matching `?g=`, buttons "Send invite on WhatsApp" (its `href` starts with `https://wa.me/919895012345?text=` and contains the link) and "Copy link"; run `look(page, 'guest-link')`.
  3. In a new browser context open Anjali's link: "Dear Anjali Nair" is visible; reply "yes". Reload: the button reads "Update my reply"; change to "Sorry, I can’t come" and send.
  4. Couple's list: Anjali shows "Not coming"; no "New from the page" card.
  5. Ravi's link greets "Ravi Kumar". "Make a new link" for Ravi (confirm): the old link shows no greeting, the new one does.
  6. Open Anjali's link in 4 more new contexts: her row says "Link may have been forwarded" and her sheet shows the amber note with the number of phones.
  7. Reminders: "Remind … waiting on WhatsApp" for Ravi uses his new link in the message.

Run: `node e2e/with-stack.mjs node e2e/guest-links.mjs`
Expected: FAIL at step 2 (no "Their own link").

- [ ] **Step 2: Implement** the `Guest` fields, `inviteMessage`, and in `Guests.tsx`: a `GuestLink` block in the sheet for saved guests ("Their own link", the link in small text, **Send invite on WhatsApp** — `whatsappUrl(inviteMessage(...), guest.phone)`, **Copy link** with a "Link copied" toast, a quiet **Make a new link** with the confirm "The old link will stop working. Send them the new one."; when forwarded, an amber card: "This link was opened on <n> phones. It may have been forwarded. Make a new link if that’s not right."); `RemindRun` uses `guest.link ?? event.data.url`; the row's small line ends with " · Link may have been forwarded" when forwarded.

- [ ] **Step 3: Run the end-to-end test until it passes, then the main flow**

Run: `node e2e/with-stack.mjs node e2e/guest-links.mjs && pnpm --filter @linksmyevent/app typecheck && pnpm --filter @linksmyevent/app build`
Expected: "Guest links flow passed"; typecheck and build clean. Then run `pnpm e2e` (couple flow, about 13 minutes) once: passes.

- [ ] **Step 4: Docs** — `docs/status.md`: Phase E step 1 (2.6) done with the spec path and `pnpm e2e:guests`; `docs/04-design-system.md`: the Guests row mentions each guest's own link.

- [ ] **Step 5: Commit and push**

```bash
git add apps/app e2e/guest-links.mjs package.json docs/status.md docs/04-design-system.md
git commit -m "feat(app): send, copy and renew each guest's own link"
git push -u origin claude/hopeful-maxwell-5yiqh4
```
