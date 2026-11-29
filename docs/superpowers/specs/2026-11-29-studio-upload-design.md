# Design uploads in admin (the studio, short design)

Approved by the owner on 29 Nov 2026 ("Ok"). Phase C, remaining step 3 (`docs/status.md`); phase 2 task 2.14 in
`docs/phase-2-launch.md`. The owner chose: **our server runs the seven checks that need no browser; the three
browser checks come from the designer's own report.**

## Why

Today a design only reaches staging or production through `pnpm template:upload`, which needs a developer and
Cloudflare credentials. The design team (staff, roles `designer` and `super_admin`) should add designs
themselves.

## Goals

- **Where:** admin → Designs → **Upload a design** (no separate studio site; the same sign-in and 2-step).
- **Upload:** a zip of the design folder, after `pnpm check` on the designer's computer, so
  `check-report.json` is inside. Without it: "Run pnpm check before zipping, so the report is inside." Limits:
  10 MB zip, safe paths only.
- **Checks:** the server runs checks 1–6 and 8 (files, every sample, known content, safety, animations, page
  weight, contrast) with the same code as `pnpm check`. Checks 7, 9 and 10 (speed score, reduced motion, phone
  width) are taken from the designer's report, must have passed, and are shown as "from the designer's check".
  The report must be for the same design id and version. Any failure: nothing is saved, every problem is listed.
- **Saved as:** the bundle in KV `tpl:<id>@<version>`, the design and version rows "In review" (as
  `pnpm template:upload` does); a live version is never replaced; a version over 1 MB is refused for a design
  that is Free in admin. Audit `template.upload`.
- **Review:** the version previewed on the real page server (`/_demo/<id>`) with any sample couple and colour,
  at phone, tablet and computer width, through a signed link valid for an hour (in-review designs stay private).
  Name and occasions can be corrected; Free or Plus is the existing switch. A lead presses the existing Publish.

## Non-goals

A downloadable starter kit; the visual editor (phase 3/4); running the browser checks on our side.

## Approaches considered (checks)

1. GitHub Actions runs all ten. Fully checked, but a token and a few minutes per upload.
2. **Server runs seven, the designer's report gives three (chosen by the owner).** Instant, nothing to set up;
   the three browser results are trusted (staff only).
3. Cloudflare Browser Rendering. A new paid service, and Lighthouse is hard to run there.

## Builder's calls

- One checker: the static checks work on files in memory, so `pnpm check` and the server run the same code
  (`@linksmyevent/template-kit/server` for Workers: no file system).
- Zips are read with `fflate` in the API (not on event pages).
- Preview links are signed by the API with its existing secret and checked by the API when the page server
  asks for the design (`GET /v1/public/designs/:slug?version&exp&sig`), so no new secret is needed.
- Admin may frame the sample page: admin's `frame-src` allows the site origins, the event page CSP's
  `frame-ancestors` allows the admin origins.
- A new upload takes name and occasions from `template.json` again; the review form says so.
