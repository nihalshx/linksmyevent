# 01 · Architecture

One shared platform serves every event. Nothing is built or deployed per customer: an event is rows in D1 plus a published JSON snapshot in KV, rendered by one Worker with the event's chosen template.

## Domains

| Address | Served by | Purpose |
| --- | --- | --- |
| `linksmyevent.com` | `apps/site` (Astro: static assets; `/` and `/pricing` render on request from the website settings in KV) | Marketing site |
| `linksmyevent.com/account` | `apps/app` (static, the `lme-app` Worker) through the site's Worker (`APP` binding) | The couple's account (build roadmap Part 1, 30 Nov 2026) |
| `linksmyevent.com/<slug>` | `apps/site` Worker | Forwards (301) to `<slug>.linksmyevent.com` in production (`PAGE_HOST`); on staging and locally pages are served on the path (build roadmap Part 8d) |
| `<slug>.linksmyevent.com` | `workers/render` (wildcard DNS `*`) | Event page: the link couples share |
| couple's own address, e.g. `www.priyawedsrahul.com` | `workers/render` via Cloudflare for SaaS (the zone-wide route `*/*`, KV `host:`) | Event page on the couple's own address (Plus and Pro; build roadmap Part 6) |
| `api.linksmyevent.com` | `workers/api` | JSON API |
| `admin.linksmyevent.com` | `apps/admin` behind Cloudflare Access | Admin panel |
| `studio.linksmyevent.com` | `apps/studio` behind Cloudflare Access | Template studio |

Reserved slugs (never available to users): `www, app, api, admin, studio, mail, help, support, blog, pricing, templates, login, signup, static, assets, cdn, status, docs` plus a profanity list in `packages/content/reserved.ts`.

## Request flow: a guest opens an event page

1. Request hits `workers/render`.
2. Work out the event from the host or path:
   - `*.linksmyevent.com` → slug = subdomain
   - `linksmyevent.com/<slug>` → slug = first path segment
   - anything else → look up `host:<hostname>` in KV (custom domains)
3. Read `pub:<eventId>` from KV: the published snapshot `{ content, templateId, templateVersion, palette, plan, publishedAt }`.
4. Read the template package `tpl:<templateId>@<version>` from KV (bundle stored in R2, copied to KV on publish for speed).
5. Render HTML with LiquidJS (`content` + small runtime: RSVP endpoint URL, Turnstile site key, reduced-motion flag).
6. Cache: `Cache-Control: public, s-maxage=86400`, one cached page per event for every guest (one link for everyone: no personal guest links, owner 30 Nov 2026).
7. Images come from R2 through Cloudflare Images transformations (`/cdn-cgi/image/width=…,format=auto/…`) or pre-made WebP sizes.

Publishing (API) writes the new snapshot to KV and purges the cached URLs for that event (all its hostnames).

## Request flow: guest sends an RSVP

`POST api.linksmyevent.com/v1/public/events/:eventId/rsvp`
- Turnstile token required. Rate limit by IP + event (Workers rate limiting binding).
- Validate with the Zod schema from `packages/content`.
- Insert into `rsvps` + `rsvp_function_answers`. The same phone number updates the earlier reply; the couple's guest list matches replies to guests by phone.
- Return a thank-you message the template shows.

## Request flow: page settings, the password, the save-the-date and visits (Part 5)

- Page settings (`PUT /v1/events/:id/settings`) and the password (`PUT /v1/events/:id/password`, owner only)
  change a live page at once by patching its snapshot in KV (and moving `publishedAt`, the cache key), without
  publishing the draft's other edits.
- A page with a password answers 401 with the password page until the guest's `lme_pass_<eventId>` cookie
  (HMAC signed with the stored hash, 180 days) checks out. `POST /_pass` sets it (rate limit `PASS_LIMITER`,
  10 tries a minute per IP and page). Such pages skip the shared cache, are always noindex, and `/_rsvp` refuses
  replies without the cookie.
- While `saveTheDate.on`, the renderer draws Linksmyevent's save-the-date for any design (colours and fonts from
  the design) and the RSVP endpoint answers 409 `not_open`.
- Every guest page view writes one Workers Analytics Engine data point (`VISITS`): the event, where the visit came
  from and a visitor hash salted with a random value that changes daily (KV `stats:salt:<day>`, gone after two
  days). Robots and link previews are skipped; no IP, cookie or name is stored. The API reads the counts with
  Analytics Engine's SQL API (`CF_ACCOUNT_ID`, secret `CF_ANALYTICS_TOKEN`).

## Request flow: trying a page before signing in

`/account/make` keeps the visitor's draft in their browser only. The account calls three public routes, which
answer only the account's origin (CORS, and other origins' writes get 403):
- `GET /v1/public/make/designs`: the published designs with their colours.
- `POST /v1/public/make/pass`: one Turnstile check gives a signed pass for 30 minutes (HMAC with the auth secret).
- `POST /v1/public/make/preview` `{ pass, draft }`: the draft (schema `MakeDraftSchema` in `packages/content`)
  drawn by the real renderer; `no-store`, `noindex`, nothing written to D1, KV or R2, and the draft is never logged.
Both POST routes share the `MAKE_LIMITER` rate limit per IP. After sign-in, `POST /v1/events/from-draft` turns the
draft into the account's page (`draftToContent`); the Plus lock applies when it goes live, as for any page.

## The couple's account (linksmyevent.com/account)

- One responsive website (owner, 30 Nov 2026): the React SPA is built for `/account/` and served by its own
  assets-only Worker (`lme-app`), which has no public address; the site's Worker forwards `/account/*` to it
  through the `APP` binding and sends `/signin` and `/signup` to `/account/signin` and `/account/signup`. There
  is no `app.` address (removed 3 Dec 2026). Talks only to `workers/api` with the Better Auth session
  cookie (`Domain=.linksmyevent.com`, `SameSite=Lax`, `Secure`, `HttpOnly`); the API's `APP_ORIGIN` is the
  website.
- It wears the website: the website's header, the tabs Home, Guests, My page, Photos, Share, More (phones and
  computers), and the website's footer.
- **Shared origin.** Event pages by path (`linksmyevent.com/<slug>`) now share the account's origin, so a
  script on an event page could call the API as a signed-in couple. Event pages only run our own design code,
  and their CSP forbids inline and eval'd script (a renderer test pins it). Reviewed again before launch
  (build roadmap Part 10).
- Live preview: the editor calls `POST /v1/events/:id/preview` which renders the draft with the real renderer code (shared package) and returns HTML shown in an iframe sized like a phone.

## Workspaces (do this from day one)

Every event belongs to a **workspace**, not directly to a user. A normal couple has one personal workspace created at sign-up. Helpers are extra workspace members with roles. This avoids a database rebuild later.

Roles: `owner`, `editor`, `viewer`. Admin staff roles are separate (see data model).

### Helpers (build roadmap Part 6)

The owner invites a helper by email from More → Helpers as "Can change the page" (`editor`) or "Can see replies
only" (`viewer`). The email carries a one-time link, `/account/join?t=…` (32 random bytes; only its SHA-256 is
stored, valid 14 days, "Resend" makes a new one). The helper signs in with that same email; anyone else is told
which address it was sent to (masked). Plus includes 1 helper, Pro 5, Free none (pending invites count);
`beta_unlimited` lifts the limit to 10. One account sends at most 20 invite emails a day (new and resent; KV
`invite-sends:<workspace>:<day>`), so our address never becomes a spam source. Every route checks the role with `getEventForUser(…, needed)`, and
`workers/api/test/viewer-cannot-write.test.ts` walks every write route to prove a viewer gets 403/404 and an
editor can't use the owner's routes (password, own domain, helpers). Viewers see Home, Guests, Share and More
without any button that changes the page.

### Own domains (build roadmap Part 6)

1. The couple types an address they already own (`packages/content/src/domain.ts`: a bare domain gets `www.`),
   picks their shop, and adds one record: `CNAME <name> pages.linksmyevent.com`.
2. `PUT /v1/events/:id/domain` creates a Cloudflare for SaaS custom hostname (HTTP-validated certificate) with the
   `CF_SAAS_TOKEN` secret and the `CF_ZONE_ID` var, and stores it in `domains`.
3. "Check now", admin's "Check again" and a cron every 10 minutes (`*/10 * * * *`) read its status. Live means
   the hostname and its certificate are both active: then KV `host:<hostname>` → eventId is written and the
   owner gets one email. Waiting more than a day becomes "Needs help".
4. Traffic: the production page server has the zone-wide route `*/*` (Cloudflare's "Worker as fallback origin"
   setup). That route also matches linksmyevent.com itself, so the page server hands those requests to the
   website (`handsApexOn`) unless the website sent them (header `x-lme-site: 1` on its `RENDER` binding). A
   dashboard route `linksmyevent.com/*` with no Worker skips that hop (docs/07-launch.md H).
5. Removing deletes the Cloudflare hostname (and its certificate), the KV key and the row.
6. Limits that hold even with the beta switch: one own address per account, and at most `DOMAIN_CAP` (default
   100, the free custom hostnames) on the whole zone, so Cloudflare never bills by surprise. Past that, adding an
   address asks the couple to write to us; raise the var once the owner accepts the cost.

## Storage keys

| Store | Key | Value |
| --- | --- | --- |
| KV | `slug:<slug>` | eventId |
| KV | `host:<hostname>` | eventId |
| KV | `pub:<eventId>` | published snapshot JSON |
| KV | `site:published` | the published website settings `{ version, settings, publishedAt }` (build roadmap Part 2), read by the site's Worker with a 60 s edge cache |
| KV | `site:offers` | offers that are live or scheduled (top bar, pop-up, plans) |
| KV | `site:preview:<token>` | a draft of the website settings for a 24-hour preview link (`/?preview=<token>`) |
| KV | `tpl:<templateId>@<version>` | compiled template bundle |
| R2 | `media/<workspaceId>/<eventId>/<mediaId>/<size>.webp` | photos (original + 400/800/1600 widths) |
| R2 | `media/<workspaceId>/<eventId>/album/<aph>/{600.webp,1600.webp,full}` | the Pro album's photos (two sizes and the full file without location) |
| R2 | `media/<workspaceId>/<eventId>/album/faces/<fce>.webp` | a small picture of each person found by face search |
| R2 | `exports/<userId>/<id>.zip`, `exports/<userId>/<id>-<n>.zip` | downloads the person asked for (Your data, photos; the album in parts), kept 7 days |
| R2 | `templates/<templateId>/<version>.zip` | uploaded template package |
| R2 | `site/<mediaId>/<400\|800\|1600>.webp`, `sticker.webp`, `video.mp4` | the website's own photos, stickers and videos (staff only), served by `/v1/public/site-media/…` |

## Background jobs

Cloudflare Queues + Cron Triggers:
- `image-resize` queue (if not using on-the-fly transformations)
- nightly D1 export to R2 (backups, keep 30 days)
- phase 2: subscription expiry → downgrade to memory mode; domain SSL status polling
- phase 3: ZIP download of all photos

## Environments

`dev` (local, `wrangler dev` + local D1), `staging` (staging.linksmyevent.com), `production`. Each has its own D1, KV, R2 bindings in `wrangler.toml`. Deploy with GitHub Actions on merge to `main` (staging) and on tag (production).

## Security checklist (applies to every phase)

- Admin and studio behind Cloudflare Access (email allow-list) **and** app-level staff roles with 2-step login.
- Templates are our own code but still: Content-Security-Policy on event pages (`script-src 'self'` + our CDN, no inline eval), no third-party scripts.
- Uploaded images: check type by magic bytes, strip EXIF location, max 15 MB, convert to WebP.
- SVG uploads (studio only): sanitise with DOMPurify server-side.
- Every API route checks workspace membership.
- Audit log for every staff action.
