# Sharing and Team (Own Domain, Helpers) Implementation Plan

> **Note, 20 Dec 2026:** the owner removed own domains. What this document says about them is history; see
> `docs/status.md`. Helpers stay.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A couple on Plus or Pro can put their page on a web address they already own, and can invite helpers (editors or viewers) who sign in with their own email. Viewers see replies but cannot change anything.

**Architecture:** Own domains are Cloudflare for SaaS custom hostnames. The API creates one through the Cloudflare API and stores it in a new D1 `domains` table. A cron and a "Check now" button read its status. When it is live, the API writes KV `host:<hostname>` → eventId, which the render worker already resolves, and emails the owner. Helpers are rows in the existing `workspace_members` table. They are invited through a new `invites` table: a hashed one-time token, sent by email, accepted by the signed-in person whose email matches.

**Tech Stack:** Hono on Workers, D1 + Drizzle, KV, Better Auth sessions, Resend email, React account app, React admin app, Vitest, Playwright e2e.

**Spec:** `docs/superpowers/plans/2026-11-30-build-roadmap.md`, Part 6. The boards are OwnDomain (2.10), Helpers (2.11) and AdminDomains on the approved canvas https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP. Limits come from `docs/02-data-model.md` (custom domain: Plus and Pro; co-editors: Free 0, Plus 1, Pro 5).

## Decisions

- **Helpers join the workspace.** They are not tied to one page. This is the model the data docs already chose (`workspace_members`, `docs/01-architecture.md` "Workspaces"). A couple normally has one page, so "help with your page" holds. An invite remembers its `eventId` for the email and the landing page.
- **Who can do what.** Domain status is visible to any member. Adding, checking and removing a domain is owner only. Helpers are listed and managed only by the owner, as the board shows only the owner managing them. Editors keep everything they already have.
- **Domain statuses keep the data-model words** `pending` / `active` / `failed`. Screens say "Waiting for a record", "Live, with a secure lock" and "Needs help".
- **The address rule is "a name in front of your domain".**
  - A bare `anuandrahul.in`, or a known two-part ending such as `anuandrahul.co.in`, gets `www.` added.
  - The DNS record's name is the first label (`www`).
  - Anything under `linksmyevent.com`, IP addresses, `localhost` and invalid labels are refused.
- **Routing own domains in production.**
  - The production render worker gets the zone-wide route `*/*` in `wrangler.toml`, which is the documented "Worker as fallback origin" setup.
  - When the var `ZONE_ROUTE="true"` is set, render hands the website's own apex host to the website, unless the request came from the website's service binding. The binding marks its requests with the header `x-lme-site: 1`.
  - The owner also adds a dashboard route `linksmyevent.com/*` → None, so website requests skip the hop. That route is optional for correctness.
  - Routes are kept in `wrangler.toml`, not created per domain, because a deploy replaces a Worker's routes.
- **Without the Cloudflare token** (local, or before the owner adds it), adding a domain answers 503 `not_ready`: "Own domains aren’t switched on yet. Please try again later." The wizard's steps 1–3 still work.
- **Invite tokens:** 32 random bytes in base64url, stored only as a SHA-256 hex hash. They work for 14 days. Resend makes a new token. Resending is refused within 60 s of the last send.

## Global Constraints

- No buying domains in the app; couples connect a domain they already own (CLAUDE.md).
- No personal guest links: one page link for everyone (CLAUDE.md). Helpers are editors and viewers of the account, not guests.
- Limits are enforced on the server; the browser only shows locks. `beta_unlimited` lifts the domain and helper limits, as it does every other limit.
- Never log guest names, phone numbers or a helper's email. Never return an invite token or its hash from any GET.
- API errors use `{ error: { code, message } }` with the right HTTP status. Zod checks every input.
- IDs: `dom_` for domains and `inv_` for invites (nanoid via `newId`).
- Phone first (375–390 px), touch targets at least 44 px, plain words ("Helpers", "Your own domain", "Can change the page", "Can see replies only").
- Secrets only in Wrangler secrets: `CF_SAAS_TOKEN`. Vars: `CF_ZONE_ID` and `DOMAIN_TARGET` (`pages.linksmyevent.com`).
- No new paid service: Cloudflare for SaaS is already in the stack, and the first 100 hostnames are free.

## Review Focus

1. **A viewer calls a write route directly** (curl with their session). Every `POST`/`PUT`/`PATCH`/`DELETE` under `/v1/events/:id` must answer 403 or 404 and change nothing. *Task 9 walks `app.routes`.*
2. **Someone other than the invited person opens the invite link.** They must be refused with the address masked (`a•••@example.com`), and the invite must stay usable for the right person. *Task 8 test "wrong email".*
3. **The same address is added to two pages, or one page adds a second address.** The answer is 409 with a plain message. The Cloudflare hostname is never created twice. *Task 4 tests "taken" and "has one already".*
4. **The record is never added.** After 24 hours of `pending`, the status becomes `failed`, which the screens show as "Needs help". Checks continue, so a late record still goes live. Exactly one "is live" email is sent, even when the cron and "Check now" run close together. *Task 4 test "one email".*
5. **The owner removes a helper or a domain while it is in use.**
   - A removed helper gets 404 on their next request.
   - A removed domain deletes KV `host:` and the Cloudflare hostname.
   - If Cloudflare already deleted the hostname (404), the removal still succeeds. *Tasks 4 and 8.*

---

### Task 1: Tables and queries for domains and invites

**Files:**
- Modify: `packages/db/src/schema.ts` (after `workspaceMembers`; `domains` after `events`)
- Create: `packages/db/migrations/0006_domains_invites.sql` (generated with `pnpm --filter @linksmyevent/db generate`, plus its `meta` snapshot)
- Create: `packages/db/src/team-queries.ts`; export from `packages/db/src/index.ts`
- Test: `packages/db/test/team-queries.test.ts`

**Interfaces:**
- Produces:
  - **Table `domains`:**
    - `id` text pk; `eventId` (fk events, cascade, **unique**); `hostname` text unique.
    - `cfHostnameId` text not null.
    - `status` enum `DOMAIN_STATUSES = ['pending','active','failed']`, default `pending`.
    - `lastError` text null.
    - `lastCheckedAt`, `liveEmailAt` (`isoTime`, null); `createdAt`.
  - **Table `invites`:**
    - `id` text pk; `workspaceId` (fk, cascade); `eventId` text not null; `email` text not null (lower-case).
    - `role` enum `['editor','viewer']`; `tokenHash` text unique.
    - `invitedBy` text not null; `sentAt`, `expiresAt` text not null; `acceptedAt` null; `createdAt`.
    - Index on `(workspaceId)`.
  - **Domain queries:**
    - `getDomainForEvent(db, eventId)` → row or undefined.
    - `getDomain(db, id)`.
    - `getDomainByHostname(db, hostname)`.
    - `insertDomain(db, {eventId, hostname, cfHostnameId})` → row (id `dom_…`).
    - `updateDomain(db, id, patch: Partial<{status,lastError,lastCheckedAt,liveEmailAt}>)`.
    - `markLiveEmailSent(db, id, at)` → `boolean`. A conditional update `WHERE live_email_at IS NULL`. True only for the caller that set it.
    - `deleteDomain(db, id)`.
    - `domainsToCheck(db, limit)`: `pending`/`failed`, oldest `lastCheckedAt` first (nulls first).
    - `listDomainsAdmin(db)`: domain + event `title`, `slug`.
  - **Member queries:**
    - `listMembers(db, workspaceId)` → `{userId, name, email, role, createdAt}[]`, owner first.
    - `removeMember(db, workspaceId, userId)`.
  - **Invite queries:**
    - `listPendingInvites(db, workspaceId, now)`: not accepted, not expired.
    - `createInvite(db, {workspaceId,eventId,email,role,tokenHash,invitedBy,expiresAt,sentAt})` → row.
    - `getInvite(db, workspaceId, id)`.
    - `refreshInvite(db, id, {tokenHash, sentAt, expiresAt})`.
    - `deleteInvite(db, id)`.
    - `getInviteByTokenHash(db, hash)`.
    - `acceptInvite(db, invite, userId, now)` is one `db.batch`: insert a member (`invitedBy` = `invite.invitedBy`; do nothing if they are already a member) and set `acceptedAt`.
  - **Counting:** `countHelpers(db, workspaceId, now)` = non-owner members + pending invites.

- [ ] **Step 1: Write failing tests** in `team-queries.test.ts`, using the existing D1 test setup in `packages/db/test`:
  - a second domain for the same event, or the same hostname, throws (unique).
  - `markLiveEmailSent` returns `true` then `false`.
  - `domainsToCheck` skips `active` and orders never-checked first.
  - `acceptInvite` makes the member, and a second accept is harmless (still one member row).
  - `listPendingInvites` hides expired and accepted invites.
  - `countHelpers` = 1 member + 1 pending → 2.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/db test`. Expected: FAIL, because the tables and queries are missing.
- [ ] **Step 3:** Add the tables and queries, then generate migration 0006.
- [ ] **Step 4:** Run `pnpm --filter @linksmyevent/db test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(db): domains and invites tables`.

### Task 2: The address rule

**Files:**
- Create: `packages/content/src/domain.ts`; export from `packages/content/src/index.ts`
- Test: `packages/content/test/domain.test.ts`

**Interfaces:**
- Produces: `normalizeHostname(input: string): { ok: true; hostname: string; recordName: string; addedWww: boolean } | { ok: false; message: string }` and `TWO_PART_ENDINGS` (`co.in, net.in, org.in, firm.in, gen.in, ind.in, ac.in, edu.in, co.uk, org.uk, com.au, co.nz, com.sg, co.za`).

- [ ] **Step 1: Write failing tests**
  - These addresses normalise: `' https://WWW.AnuAndRahul.in/ '` → `www.anuandrahul.in`, record `www`. `anuandrahul.in` → `www.anuandrahul.in`, `addedWww: true`. `anuandrahul.co.in` → `www.anuandrahul.co.in`. `wedding.anu.in` → record `wedding`. `www.anuandrahul.in.` (trailing dot) and `www.anuandrahul.in:443/x` are accepted. An IDN (`www.अनु.in`) becomes punycode `xn--…`.
  - These are refused with plain messages:
    - `''` → "Type the address you own, like www.anuandrahul.in."
    - `www.linksmyevent.com` and `x.linksmyevent.com` → "That’s our address. Type one you own."
    - `192.168.1.1` and `localhost` → "Type a web address, like www.anuandrahul.in."
    - `www.-bad-.in` and `a b.in` → "That doesn’t look like a web address. Check the spelling."
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/content test -- domain`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement. Parse with `new URL('http://' + trimmed)` to get punycode and drop the path and port. Labels must match `^(?!-)[a-z0-9-]{1,63}(?<!-)$`, with at least 2 labels. Add `www.` for two labels, or three labels ending in a `TWO_PART_ENDINGS` entry.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(content): the own-address rule`.

### Task 3: Cloudflare custom hostnames client

**Files:**
- Create: `workers/api/src/domains/cloudflare.ts`
- Test: `workers/api/test/cloudflare-hostnames.test.ts`

**Interfaces:**
- Produces:
  - `interface CfHostname { id: string; status: string; sslStatus: string; errors: string[] }`.
  - `hostnamesClient({ zoneId, token, fetch }): { create(hostname): Promise<CfHostname>; get(id): Promise<CfHostname | null>; remove(id): Promise<void> }`.
    - Base `https://api.cloudflare.com/client/v4/zones/${zoneId}/custom_hostnames`.
    - `create` POSTs `{hostname, ssl:{method:'http', type:'dv', settings:{min_tls_version:'1.2'}}}`.
    - `get` returns null on 404.
    - `remove` treats 404 as done.
    - `errors` = `verification_errors` + `ssl.validation_errors[].message`.
    - Errors throw `CfError` (with `status` and Cloudflare `code`). Code `1406` (duplicate) is exposed as `CfError.duplicate`.
  - `domainState(h: CfHostname | null, createdAt: string, now: number): { status: 'pending'|'active'|'failed'; error: string | null }`:
    - `active` when `status==='active' && sslStatus==='active'`.
    - `failed` with "Cloudflare no longer has this address. Remove it and add it again." when `h` is null.
    - `failed` when `status` is `blocked` or `moved`, or `sslStatus` ends in `_timed_out`.
    - `failed` with "We can’t see the record yet. Check it matches exactly." when pending for more than 24 h.
    - Otherwise `pending`.

- [ ] **Step 1: Write failing tests.** Use a fake `fetch` that records URL, method, `Authorization: Bearer t` and body. Cover:
  - The create body.
  - `get` 404 → null.
  - `remove` 404 → resolves.
  - A Cloudflare error body `{success:false, errors:[{code:1406}]}` → `CfError` with `duplicate`.
  - Every `domainState` branch, including 25 h pending → failed and 2 h pending → pending.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api test -- cloudflare-hostnames`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): Cloudflare custom hostnames client`.

### Task 4: Own domain API

**Files:**
- Create: `workers/api/src/routes/domains.ts` (`registerDomainRoutes`, `checkDomain`)
- Modify:
  - `workers/api/src/app.ts`: `AppDeps.hostnamesFetch?: typeof fetch`; register the routes.
  - `workers/api/src/env.ts`: `CF_SAAS_TOKEN?`, `CF_ZONE_ID?`, `DOMAIN_TARGET?`.
  - `workers/api/src/email.ts`: `domainLiveEmail`.
  - `workers/api/wrangler.toml`: vars `CF_ZONE_ID` (the real zone id of linksmyevent.com, looked up read-only) and `DOMAIN_TARGET = "pages.linksmyevent.com"` in every environment; add `CF_SAAS_TOKEN` to the secrets comment.
  - `workers/api/.dev.vars.example`
- Test: `workers/api/test/domains.test.ts`

**Interfaces:**
- Consumes: Task 1 queries, Task 2 `normalizeHostname`, Task 3 client and `domainState`, `getEventForUser`, `getWorkspace`, `isFlagOn`, `kvKeys.host`.
- Produces:
  - `DomainView = { hostname, recordName, target, status: 'pending'|'active'|'failed', error: string|null, checkedAt: string|null }`.
  - Routes:
    - `GET /v1/events/:id/domain` (viewer) → `{ domain: DomainView|null, allowed: boolean, target }`.
    - `PUT /v1/events/:id/domain` `{hostname}` (owner) → `{ domain }`, 201.
    - `POST /v1/events/:id/domain/check` (owner) → `{ domain }`.
    - `DELETE /v1/events/:id/domain` (owner) → `{ ok: true }`.
  - `checkDomain(env, deps: {fetch, sendEmail}, row, now)` → the updated row:
    - On `active`: put KV `host:<hostname>` = eventId, then send `domainLiveEmail` once to the workspace owner, gated by `markLiveEmailSent`.
    - It is exported for the cron.
  - `removeDomain(env, client, row)`: deletes the Cloudflare hostname (a 404 counts as done), the KV `host:` key and the row. It is shared with admin (Task 6).
  - `domainLiveEmail(to, hostname, title)` → subject "Your own address is live: {hostname}". Paragraphs: "{hostname} now opens your page “{title}”, with a secure lock." and "Your linksmyevent.com link keeps working too. Share either one." Button: "Open your page" → `https://{hostname}/`.

- [ ] **Step 1: Write failing tests** (`testApi({ hostnamesFetch: fake })`, with `env.CF_SAAS_TOKEN='t'` and `CF_ZONE_ID='z'` set per test):
  - free plan with `beta_unlimited` off → PUT 403 `plan` "Your own domain comes with Plus and Pro."; GET `allowed:false`.
  - no token → PUT 503 `not_ready`.
  - a bad address → 400 `invalid` with Task 2's message.
  - PUT creates the Cloudflare hostname and the row (`pending`), returning `recordName:'www'` and `target:'pages.linksmyevent.com'`.
  - "has one already": a second PUT for the same page → 409 `has_domain` "Remove your current address first."
  - "taken": the same hostname on another couple's page → 409 `taken` "This address is already used by another page.". A Cloudflare 1406 maps to the same answer.
  - check while Cloudflare says pending → `pending`, no KV.
  - check when active → KV `host:www.anuandrahul.in` = eventId, and an email to the owner.
  - "one email": two checks in a row → still exactly one email.
  - DELETE → Cloudflare DELETE called, KV gone, row gone. DELETE when Cloudflare answers 404 still succeeds.
  - an editor's PUT/check/DELETE → 404. A viewer's GET → 200.
  - another couple → 404 everywhere.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api test -- domains`. Expected: FAIL.
- [ ] **Step 3:** Implement the routes, `checkDomain` and the email.
  - Allowed means `planId !== 'free'` or `beta_unlimited`.
  - Check the D1 hostname row before calling Cloudflare. If the insert fails after Cloudflare created the hostname, remove the Cloudflare hostname.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): own domain: add, check, remove, live email`.

### Task 5: Checking every 10 minutes, and serving own domains

**Files:**
- Modify:
  - `workers/api/src/index.ts`: `scheduled` dispatches `DOMAIN_CRON`.
  - `workers/api/src/domains/cron.ts` (create): `DOMAIN_CRON = '*/10 * * * *'`, `checkPendingDomains(env, deps, now)`.
  - `workers/api/wrangler.toml`: `crons = ["17 20 * * *", "*/10 * * * *"]`.
  - `workers/render/src/resolve.ts`: `handsApexOn(url, root, { zoneRoute, viaSite })`.
  - `workers/render/src/app.ts`: call it beside `belongsToAnotherWorker`.
  - `workers/render/wrangler.toml`: production `routes` adds `{ pattern = "*/*", zone_name = "linksmyevent.com" }`; production var `ZONE_ROUTE = "true"`.
  - `workers/render/src/env.ts`: `ZONE_ROUTE?`.
  - `apps/site/worker/index.ts`: send `x-lme-site: 1` on `env.RENDER.fetch`.
- Test: `workers/api/test/domain-cron.test.ts`, `workers/render/test/resolve.test.ts` (extend), `apps/site/test/route.test.ts` or the worker test that exists (extend)

**Interfaces:**
- Consumes: Task 4 `checkDomain`, `domainsToCheck`.
- Produces:
  - `checkPendingDomains(env, {fetch, sendEmail}, now)` → `{ checked: number }`. At most 50 per run. Each failure is caught and reported to Sentry, and the run continues.
  - `handsApexOn(url, root, opts): boolean` is true only when `opts.zoneRoute`, `!opts.viaSite` and `url.hostname === root`.

- [ ] **Step 1: Write failing tests.**
  - Cron: two pending domains plus one active domain → `checked: 2`. A Cloudflare error on one domain still checks the other.
  - `handsApexOn`:
    - true for `linksmyevent.com/` and `/pricing` with zoneRoute and no via-site.
    - false with via-site, false without zoneRoute, false for `www.anuandrahul.in`.
  - Site worker: the request passed to RENDER carries `x-lme-site: 1`.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api test -- domain-cron`, `pnpm --filter @linksmyevent/render test -- resolve` and `pnpm --filter @linksmyevent/site test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Render reads `viaSite` from `c.req.header('x-lme-site') === '1'` and hands on with `fetch(c.req.raw)`, as `belongsToAnotherWorker` does.
- [ ] **Step 4:** Run the same commands. Expected: PASS.
- [ ] **Step 5:** Commit `feat: check own domains every 10 minutes; serve them from the zone route`.

### Task 6: Admin Domains

**Files:**
- Modify: `workers/api/src/admin/routes.ts`
  - Add `'domains.read': ['super_admin','support']` and `'domains.action': ['super_admin','support']`.
  - Routes:
    - `GET /v1/admin/domains` → `{ domains: [{id, hostname, status, error, checkedAt, event:{id,title,slug}}], counts:{active,pending,failed} }`.
    - `POST /v1/admin/domains/:id/check` (audit `domain.check`).
    - `DELETE /v1/admin/domains/:id` (audit `domain.remove`).
- Create: `apps/admin/src/routes/Domains.tsx`
- Modify: `apps/admin/src/main.tsx` and the admin nav (entry "Domains", shown when `can['domains.read']`).
- Test: `workers/api/test/admin-domains.test.ts`

**Interfaces:**
- Consumes: Task 1 `listDomainsAdmin`, `getDomain`; Task 4 `checkDomain`, plus a shared `removeDomain(env, client, row)` that Task 4's DELETE also uses.

- [ ] **Step 1: Write failing tests.**
  - A designer → 403.
  - Support lists two domains with counts.
  - Check again updates the status and writes an audit row.
  - Remove deletes KV, Cloudflare and the row, and writes an audit row.
  - Admin write routes still need the admin origin.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api test -- admin-domains`. Expected: FAIL.
- [ ] **Step 3:** Implement the API and the page:
  - Title "Domains" and the line "Couples’ own web addresses. We check each one every few minutes."
  - Counters: "Live", "Waiting for a record", "Needs help".
  - Table columns: Address, Page, Status, Checked.
  - Actions "Check again" and "Remove" (Remove asks to confirm).
  - Note: "“Needs help”: the couple can see the exact record to fix on their Own domain screen."
- [ ] **Step 4:** Run `pnpm --filter @linksmyevent/api test -- admin-domains` and `pnpm --filter @linksmyevent/admin typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(admin): Domains`.

### Task 7: Own domain screen in the account

**Files:**
- Create:
  - `apps/app/src/routes/OwnDomain.tsx` at route `/page/domain`.
  - `apps/app/src/lib/shops.ts`: `SHOPS` with ids `godaddy|hostinger|namecheap|other`, a label, and `steps: string[]`.
- Modify:
  - `apps/app/src/main.tsx` (route before `/page/:section`).
  - `apps/app/src/routes/More.tsx`: owner-only row "Your own domain".
  - `apps/app/src/routes/MyPage.tsx`: link row.
  - `apps/app/src/lib/types.ts`: `DomainView`.

**Interfaces:**
- Consumes: Task 2 `normalizeHostname` (instant check on the client), Task 4 routes.

- [ ] **Step 1:** Build the screen to match the OwnDomain board.
  - Title "Your own domain". Line: "Use a web address you already own, like www.anuandrahul.in. Your linksmyevent.com link keeps working too."
  - **Step 1, "Which address do you own?"**: a labelled field "Your address" with the hint "Use the www. version. We can’t sell you a domain; buy one at any shop first." When `addedWww`, it says "We’ll use www.{domain}."
  - **Step 2, "Where did you buy it?"**: chips GoDaddy, Hostinger, Namecheap and "Another shop" (`aria-pressed`).
  - **Step 3, "Add this record"**: rows Type `CNAME`, Name `{recordName}` and Value `{target}`, each with a "Copy" button that announces "Copied". Below them, "In {shop}" and that shop's steps. The first step is always "Open your domain and find DNS or Manage DNS." The button "I’ve added it" sends PUT.
  - **Step 4, the status card**:
    - `pending`: "Waiting for your record", with "We check every few minutes and email you when it’s live. It can take up to a day after you save the record." and "Check now".
    - `failed`: "Needs help", the error text, the record again and "Check now".
    - `active`: "Live, with a secure lock", the address as a link, and "Share it anywhere. Both addresses open the same page."
  - Every status shows "Remove this address", which asks to confirm.
  - The query refetches every 30 s while `pending` or `failed`.
  - **Locked** (`allowed:false`): "Your own domain comes with Plus and Pro." and a "See plans" link to `/pricing`.
  - **Not ready** (503): the API's message in a calm card.
  - Non-owners see the status read-only.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/app typecheck && pnpm --filter @linksmyevent/app lint`. Expected: PASS.
- [ ] **Step 3:** Commit `feat(account): your own domain`.

### Task 8: Helpers API

**Files:**
- Create: `workers/api/src/routes/helpers.ts` (`registerHelperRoutes`, `HELPER_LIMIT = { free: 0, plus: 1, pro: 5 }`)
- Modify: `workers/api/src/app.ts` (register), `workers/api/src/email.ts` (`helperInviteEmail`)
- Test: `workers/api/test/helpers.test.ts`

**Interfaces:**
- Consumes: Task 1 queries, `getEventForUser`, `getWorkspace`, `isFlagOn`, `accountLink`.
- Produces (all except accept are owner only, via `getEventForUser(...,'owner')`, and 404 otherwise):
  - `GET /v1/events/:id/helpers` → `{ members: [{userId,name,email,role,you:boolean}], invites: [{id,email,role,sentAt}], limit: number }`. `limit` is `-1` when unlimited.
  - `POST /v1/events/:id/helpers` `{ email, role: 'editor'|'viewer' }` → 201 `{ invite }`. It refuses with these errors:
    - `self` (400): "That’s you. Type a helper’s email."
    - `already` (409): "{email} already helps with your page."
    - `plan` (403): "Helpers come with Plus and Pro."
    - `limit` (403): "Your plan includes {n} helper(s). Remove one to invite someone else."
    - A pending invite to the same email is refreshed and re-sent instead of duplicated.
  - `POST /v1/events/:id/helpers/invites/:inviteId/resend` → `{ invite }`. Within 60 s of the last send it answers 429 `too_soon`: "We just sent it. Try again in a minute."
  - `DELETE /v1/events/:id/helpers/invites/:inviteId` → `{ ok: true }`.
  - `DELETE /v1/events/:id/helpers/:userId` → `{ ok: true }`. Removing the owner answers 400 `owner`: "The owner can’t be removed."
  - `POST /v1/invites/accept` `{ token }` (any signed-in person) → `{ eventId, title, role }`. It refuses with:
    - 404 `invite_gone`: "This invite has expired or was cancelled. Ask for a new one."
    - 403 `wrong_email`: "This invite was sent to {masked}. Sign in with that email." `{masked}` keeps the first letter and the domain.
    - Accepting again as an existing member returns success.
  - `helperInviteEmail(to, inviterName, title, role, link)` → subject "{inviterName} asked you to help with {title}". The body says what the role allows ("change the page" / "see replies"). The button "Join as a helper" opens the link `accountLink(env, '/join?t=' + token)`.

- [ ] **Step 1: Write failing tests** (accept as the second signed-in user from `api.signIn`):
  - Free plan with beta off → 403 `plan`. Plus → one invite allowed, the second refused with `limit`. Beta on → unlimited.
  - The invite email goes to the address, with a link containing `/account/join?t=`. The token is not in the GET response, and D1 holds only its SHA-256.
  - Accept by the right person → they are a member with the role. The event appears in their `GET /v1/events`.
  - "wrong email": another person gets 403 with a masked address, and the invite is still pending.
  - An expired or cancelled invite → 404 `invite_gone`.
  - Resend within 60 s → 429. After 60 s (with `now` moved by the clock helper) → a new token, and the old one stops working.
  - Removing a member → their next `GET /v1/events/:id` is 404. Removing the owner → 400.
  - An editor calling any helpers route → 404.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api test -- helpers`. Expected: FAIL.
- [ ] **Step 3:** Implement. Use the Web Crypto `crypto.getRandomValues` and `crypto.subtle.digest('SHA-256')`. Lower-case and trim emails. Never log an email.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(api): helpers: invite, accept, remove`.

### Task 9: A viewer can't write anywhere

**Files:**
- Test: `workers/api/test/viewer-cannot-write.test.ts`
- Modify: any route the test catches.

**Interfaces:**
- Consumes: `createApp` (`app.routes`), Task 8 accept to make a viewer and an editor.

- [ ] **Step 1: Write the test.**
  - Build the app. Collect `app.routes` with method in POST/PUT/PATCH/DELETE and path starting `/v1/events/:id`, de-duplicated by method + path.
  - Assert the list is not empty and includes `PUT /v1/events/:id/content`-style routes, the guests routes, media, domain and helpers. This guards against an empty walk.
  - For each route, send the request as the viewer with the app origin. Replace `:id` with the event id and other `:params` with `x_test`. The body is `{}` (or a small valid body for known routes, where needed).
  - Expect status 403 or 404.
  - Afterwards the event's `draftContent`, guest count and member count are unchanged.
  - A second case does the same as an editor for the owner-only routes: password, domain PUT/check/DELETE, and every helpers route.
- [ ] **Step 2:** Run `pnpm --filter @linksmyevent/api test -- viewer-cannot-write`. Expected: PASS if every route already checks the role; any failure names the route to fix.
- [ ] **Step 3:** Fix any route it names (the role check comes before the body is read), then re-run. Expected: PASS.
- [ ] **Step 4:** Commit `test(api): a viewer can't write on any route`.

### Task 10: Helpers and Join screens, read-only for viewers

**Files:**
- Create:
  - `apps/app/src/routes/Helpers.tsx` at `/more/helpers`.
  - `apps/app/src/routes/Join.tsx` at `/join` (signed in; the sign-in redirect keeps `?t=`).
  - `apps/app/src/lib/role.ts`: `canEdit(role)`, `isOwner(role)`.
- Modify:
  - `apps/app/src/main.tsx`.
  - `apps/app/src/components/AccountBar.tsx`: viewers get the tabs Home, Guests, Share and More.
  - `apps/app/src/routes/Home.tsx`: viewers see no Publish or change buttons. Add the line "You can see replies. Ask the page owner if something needs to change."
  - `apps/app/src/routes/Guests.tsx`: viewers see no add, edit, remove, import or remind controls. The list download stays.
  - `apps/app/src/routes/More.tsx`: "Helpers" row for owners.
  - `/page*` and `/photos` send viewers to Home.

**Interfaces:**
- Consumes: Task 8 routes; `EventView.role`.

- [ ] **Step 1: Build Helpers** to match the board.
  - Title "Helpers". Line: "Family or friends who can help with your page. They sign in with their own email."
  - Rows: the owner ("Owner"); members ("Can change the page" / "Can see replies only", with "Remove", which asks to confirm); invites ("… · Invite sent", with "Resend" and "Cancel").
  - "Invite someone" form:
    - a labelled "Their email" field;
    - a "They can" radiogroup: "Change the page" (editor; hint "Edit words, functions, photos and guests") and "See replies only" (viewer; hint "Good for parents who want the headcount");
    - a "Send invite" button; on success, a toast "Invite sent to {email}".
  - Footer: "Plus includes 1 helper, Pro includes 5. Only you can delete the page or change the plan."
  - Locked state for Free: "Helpers come with Plus and Pro." with "See plans".
- [ ] **Step 2: Build Join.** It calls accept with `t`.
  - Success: "You’re a helper on {title}", then it sets the current page and offers "Open the page".
  - `wrong_email`: the message plus a "Sign out" button.
  - `invite_gone`: the message.
- [ ] **Step 3:** Make the viewer read-only as listed in Files.
- [ ] **Step 4:** Run `pnpm --filter @linksmyevent/app typecheck && pnpm --filter @linksmyevent/app lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(account): helpers, join, read-only for viewers`.

### Task 11: End-to-end, docs, full check

**Files:**
- Create: `e2e/helpers.mjs` (`pnpm e2e:helpers` in the root `package.json`)
- Modify: `docs/status.md`, `docs/01-architecture.md`, `docs/02-data-model.md`, `docs/04-design-system.md`, `docs/07-launch.md`

- [ ] **Step 1: Write `e2e/helpers.mjs`.** Use the local stack, where `beta_unlimited` is on.
  - The owner signs in and makes a page.
  - Own domain: the owner opens More → Your own domain and types `anuandrahul.in`. The screen shows `www.anuandrahul.in`. They pick Hostinger and see CNAME / `www` / `pages.linksmyevent.com`. "I’ve added it" shows the not-switched-on message.
  - The owner opens Helpers and invites a viewer by email.
  - A second browser context signs in as that email. It opens the join link, found in the API log's last `/account/join?t=` line, and sees "You’re a helper".
  - The viewer's Home shows the read-only line. The tabs lack "My page" and "Photos". Guests has no "Add guests" button.
  - The owner removes the helper. The viewer's next load no longer lists the page.
- [ ] **Step 2:** Run `node e2e/with-stack.mjs node e2e/helpers.mjs`. Expected: "helpers e2e passed".
- [ ] **Step 3: Update the docs.**
  - `docs/02-data-model.md`: the `domains` and `invites` columns as built.
  - `docs/01-architecture.md`: the own domain flow, the zone route and the `x-lme-site` hand-on, plus helpers.
  - `docs/04-design-system.md`: the screen rows for Own domain, Helpers, Join and Domains.
  - `docs/status.md`: Part 6 done, Part 7 next.
  - `docs/07-launch.md`, new owner steps:
    - turn on Cloudflare for SaaS on the zone;
    - add DNS `pages` AAAA `100::` (proxied) and set it as the fallback origin;
    - **before merging**, add the Worker route `linksmyevent.com/*` → None;
    - make an API token with "SSL and Certificates: Edit" on the zone and put it in `CF_SAAS_TOKEN` on staging and production;
    - for the staging check, add a route `<test address>/*` → `lme-render-staging`, then add the address in the staging account and watch it go live.
- [ ] **Step 4:** Run `pnpm test && pnpm typecheck && pnpm lint`, then the e2e scripts `page-settings`, `try-first` and `couple-flow`. Expected: all pass.
- [ ] **Step 5:** Commit `docs: sharing and team are done; Part 7 next`, then do the final review and push.
