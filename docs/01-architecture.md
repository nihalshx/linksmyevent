# 01 · Architecture

One shared platform serves every event. Nothing is built or deployed per customer: an event is rows in D1 plus a published JSON snapshot in KV, rendered by one Worker with the event's chosen template.

## Domains

| Address | Served by | Purpose |
| --- | --- | --- |
| `linksmyevent.com` | `apps/site` (Astro, static assets) | Marketing site |
| `linksmyevent.com/<slug>` | `workers/render` | Event page by path (Linktree style) |
| `<slug>.linksmyevent.com` | `workers/render` (wildcard DNS `*`) | Event page by subdomain |
| couple's own domain, e.g. `priyawedsrahul.com` | `workers/render` via Cloudflare for SaaS | Event page on a custom domain (phase 2) |
| `app.linksmyevent.com` | `apps/app` (static) + `workers/api` | Couple app |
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

## Couple app

- React SPA served as static assets. Talks only to `workers/api` with the Better Auth session cookie (`Domain=.linksmyevent.com`, `SameSite=Lax`, `Secure`, `HttpOnly`).
- Phone first: bottom tab bar; desktop: sidebar. Same routes.
- Live preview: the editor calls `POST /v1/events/:id/preview` which renders the draft with the real renderer code (shared package) and returns HTML shown in an iframe sized like a phone.

## Workspaces (do this from day one)

Every event belongs to a **workspace**, not directly to a user. A normal couple has one personal workspace created at sign-up. Co-editors (phase 2) and planners with team seats (phase 3) are just extra workspace members with roles. This avoids a database rebuild later.

Roles: `owner`, `editor`, `viewer`. Admin staff roles are separate (see data model).

## Storage keys

| Store | Key | Value |
| --- | --- | --- |
| KV | `slug:<slug>` | eventId |
| KV | `host:<hostname>` | eventId |
| KV | `pub:<eventId>` | published snapshot JSON |
| KV | `site:published` | published marketing-site settings (logo, colour, featured templates, homepage sections) |
| KV | `tpl:<templateId>@<version>` | compiled template bundle |
| R2 | `media/<workspaceId>/<eventId>/<mediaId>/<size>.webp` | photos (original + 400/800/1600 widths) |
| R2 | `templates/<templateId>/<version>.zip` | uploaded template package |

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
