# The Pro album and face search (Part 8d, plan C) Implementation Plan

> **Note, 20 Dec 2026:** the owner removed the Pro plan, the photo album after the day and face search. What this
> document says about them is history; see `docs/status.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Pro page gets a photo album of up to 10 GB, by function; after the wedding day the page's own link can open it; guests can find themselves by tapping a face.

**Architecture:** Album photos live in their own D1 table and under the page's R2 folder (never in content: an album holds thousands). The content only carries the album's switches (`photoAlbum`: published, face search, cover), saved through page settings so a live page changes at once. The page server has no database, so it asks the API over the service binding (`api.internal` only) for the album's list and ZIPs, and serves the files itself from R2. Faces are found in the couple's browser with a small open model; the server keeps one group per person (its average face numbers, a small face picture, its photo list) and nothing else.

**Tech Stack:** Zod (`packages/content`), Drizzle + D1 migration `0021`, Hono API, the renderer package, React account, `@vladmandic/face-api` (MIT) in the account only.

**Spec:** `docs/superpowers/specs/2026-12-03-functions-photos-album-design.md` (sections 3, 4, 5). Boards: AlbumBuilder, AlbumBuilderDesk, GuestAlbumPage, GuestAlbumDesk, AfterDay, DownloadAll.

## Global Constraints

- The album is Pro only: `workspace.planId === 'pro'`, or the `beta_unlimited` switch (on until Part 9). Checked on the server on every album route; the account only shows a lock.
- 10 GB per page (`ALBUM_BYTES`), counted on the server over everything stored (full size and the small copies). At most 5,000 photos (`ALBUM_MAX_PHOTOS`), one photo at most 30 MB (`ALBUM_MAX_FILE`).
- Only the couple and their editors upload. Guests never upload. No video.
- Publish album only after the wedding date (the page's `mainDate`, in the page's time zone) and only with at least one photo. It wins over the thank-you page. Switching back loses nothing.
- A page with a password guards the album too: its list, photos, face pictures and ZIPs. A taken-down page shows none of it.
- Faces are personal data (DPDP Act). Off unless the couple turns it on. Found on the couple's device; no outside face service; no selfie search. Face numbers never reach guests, logs, Sentry, exports or another account. Turning face search off, or deleting the album's photos, deletes them.
- The guest album stays inside the page weight budget: the page and its script under 150 KB before photos; photos lazy-loaded; all motion off with `prefers-reduced-motion`.
- The face model loads only on the album screens of the account, and only when face search is on. Nothing of it is added to guest pages.
- Location is removed from full-size photos before they are stored (guests may download them).
- IDs: `aph_` for album photos, `fce_` for face groups.
- Plain words; phone first; touch targets 44 px; real buttons and labels.

## Decisions (left to the builder by the spec)

- **Resized copies** are made in the browser at upload (600 px and 1600 px WebP), like page photos. No Cloudflare Images, no new bill.
- **Album data:** `album_photos` (one row per photo: page, function or none, sizes, bytes), `album_faces` (one row per person), `album_face_photos` (which photo shows whom).
- **Sections** are the page's functions, in page order. Photos whose function was removed, or uploaded without one, show under "More photos".
- **The download switch** is the page's existing "Guests can download photos" (`content.album.allowDownload`): one switch, one meaning.
- **Downloads are ZIP files of at most 300 photos or 1 GB.** The couple's "Download the whole album" makes them in the queue and emails the link (the photos ZIP of Part 8 becomes this). Guests get one ZIP per function, streamed.
- **The face model:** `@vladmandic/face-api` 1.7.x, MIT licence, with its SSD MobileNet detector, 68-point landmarks and recognition net (about 12 MB of model files in total, copied from the package at build, fetched once by the couple's browser). To be confirmed in Task 6 before it is added; if the licence or size is not as expected, stop and ask the owner.
- **Consent line (from the board):** "Faces are found on your own phone or computer while photos upload. They stay with this album and are deleted with it. Turn this on only if your guests are happy to be found."

## Review Focus

- Two uploads at once near 10 GB: the total never ends above the limit, and a refused upload leaves no file behind.
- A password page with a published album: no album address answers without the password cookie.
- A deleted photo: its files are gone, it leaves every face group, and a group with no photos left is removed.
- Face search turned off: no face data remains in the database or R2, and guests see no faces at once.
- A function removed from the page after photos were uploaded to it: the photos are still in the album ("More photos").
- An account that is not Pro (limits on): every album route refuses, and a published album stops showing when the switch goes off.

---

### Task 1: The contract: album switches, limits, ids

**Files:**
- Create: `packages/content/src/photo-album.ts` (exported from `index.ts`), `packages/content/test/photo-album.test.ts`
- Modify: `packages/content/src/schema.ts` (`photoAlbum` optional), `page-settings.ts` (`photoAlbum` in `PageSettingsSchema`, `applyPageSettings`), `account-tools.ts` (`pageSettingsOf` carries it; `copyContent` drops it), `limits.ts`, `ids.ts` (`aph`, `fce`), `CLAUDE.md` (id prefixes)

**Interfaces (produced):**

```ts
export const PhotoAlbumSchema // { on: boolean; faces: boolean; cover?: string /^aph_/ }
export type PhotoAlbum
export function photoAlbumOf(content: EventContent): PhotoAlbum // { on:false, faces:false } when missing
export function albumCanPublish(content: EventContent, now: Date): boolean // mainDate has passed in content.timeZone
export interface AlbumSection { id: string | null; name: string } // null = "More photos"
export function albumSections(content: EventContent): AlbumSection[] // the functions in order, then { id:null, name:'More photos' }
export const ALBUM_BYTES = 10 * 1024 ** 3, ALBUM_MAX_PHOTOS = 5000, ALBUM_MAX_FILE = 30 * 1024 * 1024
export const ALBUM_ZIP_PHOTOS = 300, ALBUM_ZIP_BYTES = 1024 ** 3
export function zipParts<T extends { bytes: number }>(photos: T[]): T[][] // split by both limits, order kept
export function stripLocation(jpeg: Uint8Array): Uint8Array // empties the GPS part of EXIF; other bytes untouched; non-JPEG returned as is
```

- [x] Tests first: defaults; `albumCanPublish` is false on the day and true the day after (Asia/Kolkata); sections follow function order and end with "More photos"; `zipParts` splits 650 small photos into 300/300/50 and splits by bytes; `stripLocation` on a hand-built JPEG with a GPS IFD leaves no GPS entries, keeps orientation, and returns a WebP or a JPEG without EXIF unchanged; `applyPageSettings({photoAlbum})`; `copyContent` drops it.
- [x] Implement, `pnpm --filter @linksmyevent/content test`, commit `feat(content): the photo album's switches and limits`.

### Task 2: Album storage and the couple's album API

**Files:**
- Create: `packages/db/migrations/0021_photo_album.sql`, `packages/db/src/album-queries.ts`, `workers/api/src/routes/album.ts`, `workers/api/src/album/access.ts`, `workers/api/test/album.test.ts`
- Modify: `packages/db/src/schema.ts`, `workers/api/src/app.ts` (register), `workers/api/src/routes/events.ts` (settings route checks; builder keeps the couple's `photoAlbum`; event view carries `album: { allowed, photos, bytes }`), `workers/api/src/data/delete.ts` (nothing new if keys sit under `media/<ws>/`: test it)

**Tables:** `album_photos(id, event_id → events cascade, function_id null, r2_key, width, height, bytes, full_bytes, full_mime, uploaded_by → users set null, created_at)`, index on `event_id`. Files: `media/<ws>/<evt>/album/<aph>/{600.webp,1600.webp,full}`.

**Routes (signed in; editor, or viewer where said; all refuse with 403 `plan` "The photo album is part of Pro." when not allowed):**
- `GET /v1/events/:id/album` (viewer) → `{ allowed, bytes, limit, photos, canPublish, sections: [{ id, name, photos, cover }] }`
- `GET /v1/events/:id/album/photos?section=<fn id|none>&after=<id>` (viewer) → 200 per page `{ photos: [{ id, w, h, fn }], next }`
- `POST /v1/events/:id/album/photos` (multipart `full`, `w600`, `w1600`, `width`, `height`, `fn`) → 201 `{ photo }`; 403 `limit_reached` past 10 GB or 5,000; 413 over 30 MB; 415 when the bytes are not JPEG/WebP; the full file is stored after `stripLocation`
- `GET /v1/events/:id/album/photos/:photoId/:file` (`600.webp`, `1600.webp`, `full`) (viewer)
- `POST /v1/events/:id/album/photos/delete` (built as a `POST`, not the `DELETE` first planned) body `{ ids: string[] }` (≤ 100) → files and rows removed
- `PUT /v1/events/:id/settings` with `photoAlbum`: `on: true` needs Pro, `albumCanPublish` and a photo (409 `too_early` "You can publish the album after your day, 14 February 2027." / 400 `no_photos`); `cover` must be a photo of this album; `faces` needs Pro. A builder cannot change it.

- [x] Tests first (`album.test.ts`): upload, list by section, counts and bytes; not Pro with limits on → 403 on every route; over the byte limit → 403 and no row or file left (set a small limit through an env override `ALBUM_BYTES_TEST` read only in tests, or seed rows with large `bytes`); four uploads at once with room for one → one 201; delete removes R2 files; publish before the date → 409; after → the live snapshot's content has `photoAlbum.on`; switching back; another account's editor → 404; a GPS JPEG is stored without GPS.
- [x] Implement with the insert-then-rank pattern of `media.ts` for both limits. Commit `feat(api): the Pro album's storage`.

### Task 3: The guest album page

**Files:**
- Create: `packages/renderer/src/album.ts`, `packages/renderer/test/album.test.ts`, `workers/render/runtime/album.ts` (built to `/_lme/album.js` by `scripts/build-runtime.mjs`), `workers/api/src/routes/internal-album.ts`, `workers/render/test/album.test.ts`
- Modify: `workers/render/src/app.ts`, `workers/api/src/app.ts`

**Interfaces:**

```ts
// API, only when the request's host is api.internal (the service binding); anything else is 404
GET /v1/internal/album/:eventId        → AlbumData
GET /v1/internal/album/:eventId/zip?section=<fn id|none>&part=<n>  → the ZIP, streamed
interface AlbumData { cover: AlbumPhoto | null; total: number; sections: { id: string | null; name: string; photos: AlbumPhoto[] }[]; faces: { id: string; n: number; photos: string[] }[] }
interface AlbumPhoto { id: string; w: number; h: number }
// renderer
export function renderAlbumPage(a: { content: EventContent; album: AlbumData; runtime: AlbumRuntime }): string
// page server
GET /                         → the album page when photoAlbumOf(content).on and the album has photos
GET /_al/:eventId/data.json   → AlbumData (60 s edge cache; never cached for a password page)
GET /_al/:eventId/p/:photoId/:file   (600.webp, 1600.webp; full only when downloads are allowed)
GET /_al/:eventId/f/:faceId.webp     (Task 6)
GET /_al/:eventId/zip?section=&part= (only when downloads are allowed)
```

- [x] Tests first: renderer (names, date, "View the photos", one section per function with at most 12 photos first and "See all N photos", no download controls when the switch is off, no face button without faces, everything escaped, the page under 150 KB with 2,000 photos in the data); page server (album wins over thank-you; off → the page; password page → every `/_al` address 404s without the cookie; taken down → 410/404; `full` 404s when downloads are off; internal route 404s on the public host).
- [x] Build per boards GuestAlbumPage and GuestAlbumDesk: cover, sticky toolbar ("Find yourself and others", Go to / tabs, Select, menu with Share, Download all, Favourites), masonry 2/4 columns, viewer with next and previous, hearts in `localStorage`, Select then Download, gentle motion that is off with `prefers-reduced-motion`.
- [x] Commit `feat: guests see the photo album at the page link`.

### Task 4: The album in the account

**Files:**
- Create: `apps/app/src/routes/Album.tsx` (`/photos/album`), `AlbumSection.tsx` (`/photos/album/:section`), `apps/app/src/lib/album.ts` (prepare 600/1600, upload queue, one at a time)
- Modify: `apps/app/src/routes/Photos.tsx` (album card; the old ZIP card goes), `components/AfterDay.tsx` ("Publish your photo album"), `components/PhotosDownload.tsx` (moves into Album as "Download the whole album"), `App` routes, `lib/role.ts` (builder cannot open the album), `styles/app.css`
- Test: `e2e/album.mjs` + `e2e:album` script

- [x] Screens per boards AlbumBuilder, AlbumBuilderDesk, AfterDay: count and "6.8 GB of 10 GB" bar; sections with counts and "Add photos"; the section screen (grid, add many with progress, select and delete, "Use as the album cover"); "Guests can download photos"; Publish card with the link, "Publish album", "See it as a guest", then "Your link now opens the album." / "Open the album" / "Show the invitation again"; before the day "You can publish any time after your wedding day, 14 February 2027."; not Pro → a locked card with what the album is.
- [x] e2e: make a page whose day has passed, upload three photos into two functions, publish, the page link shows the album with both sections, switch back, the invitation returns; at 390 px and 1280 px.
- [x] Commit `feat(account): build and publish the photo album`.

### Task 5: Download the whole album

**Files:**
- Modify: `workers/api/src/data/export.ts` (`buildPhotos` → album parts), `workers/api/src/routes/photos-download.ts`, `packages/db` (`exports.parts`, in migration `0021`), `workers/api/src/routes/internal-album.ts` (guest ZIP), `workers/api/src/ops.ts` (clean-up of every part), `workers/api/src/data/delete.ts`
- Test: `workers/api/test/album-download.test.ts`, the existing photos-download tests updated

- [x] Tests first: 650 photos → three ZIP parts, each listed with its size; the email goes once, after the last part; the couple's links work 7 days; the guest ZIP for a function holds that function's full files and refuses when downloads are off; the nightly clean-up removes every part.
- [x] Account: "Download the whole album" per board DownloadAll ("1,240 photos, 6.8 GB, in full size. We make the ZIP files and email you a link, usually within an hour."), then the list of parts. Guest: "Download all photos" opens a sheet with one button per function (and part).
- [x] Commit `feat: download the album as ZIP files`.

### Task 6: Face search

**Files:**
- Create: `packages/content/src/faces.ts` + test (pure maths), `apps/app/src/lib/faces.ts` (lazy model, detect on the 1600 px copy), `workers/api/src/routes/album-faces.ts`, `workers/api/test/album-faces.test.ts`, `apps/app/scripts/copy-face-models.mjs`
- Modify: migration `0021` (`album_faces`, `album_face_photos`), `album-queries.ts`, `routes/album.ts` (upload takes `faces`; delete tidies groups), `internal-album.ts` and the page server (faces in data, face pictures), `Album.tsx` (the card), `runtime/album.ts` (the picker)

**Interfaces:**

```ts
// packages/content/src/faces.ts
export const FACE_DIMS = 128, FACE_MATCH = 0.5, FACE_MERGE = 0.4, FACE_MIN_PHOTOS = 2, FACES_PER_PHOTO = 20
export const FaceSchema // { d: number[128] finite, each within −1…1 }
export function faceDistance(a: number[], b: number[]): number
export function nearestGroup(d: number[], groups: { id: string; centre: number[] }[]): string | null // within FACE_MATCH
export function addToCentre(centre: number[], n: number, d: number[]): number[] // running mean
// API (editor; Pro; content.photoAlbum.faces on, else 409 `faces_off`)
POST /v1/events/:id/album/photos           + `faces` JSON [{ d }] and `face0…faceN` 96 px WebP pictures
POST /v1/events/:id/album/photos/:photoId/faces   the same, for photos already in the album ("Find faces in the photos already here")
GET  /v1/events/:id/album/faces            → [{ id, n, hidden }]            (never the numbers)
GET  /v1/events/:id/album/faces/:faceId.webp
PUT  /v1/events/:id/album/faces/:faceId    { hidden: boolean }
POST /v1/events/:id/album/faces/tidy       merges groups closer than FACE_MERGE
settings `photoAlbum.faces: false`         → every group, link and face picture of the page is deleted
```

- [x] **First:** `pnpm view @vladmandic/face-api license dist.unpackedSize`, read its LICENSE and the model folder's sizes. Go on only if MIT (or as free) and the three models total under 15 MB; else stop and ask the owner.
- [x] Tests first: the maths; two photos with near-equal numbers land in one group, a far one makes a second; a group shows to guests only with `FACE_MIN_PHOTOS` photos and when not hidden; deleting a photo removes its links and empty groups; turning faces off empties both tables and R2; guests' data has ids, counts and photo lists only; another page's faces never match; nothing with numbers is logged (`console.log` spy).
- [x] Account card per the board: the switch with the consent line, "38 people found", the faces row, "Hide a face", "Find faces in the photos already here". Guest: "Find yourself and others" sheet, pick faces, "Show photos of N people", remove a picked person, "Show everyone".
- [x] e2e (`e2e/album-faces.mjs`): with a small set of face photos, the same person in two photos becomes one face a guest can tap, and the filter shows those two photos. If the model cannot run in the test browser, test the flow with numbers injected and say so in the report.
- [x] Commit `feat: find yourself by face in the album`.

### Task 7: Docs, full check, review

- [x] `docs/02-data-model.md` (tables, R2 and the internal routes), `docs/01-architecture.md` (storage keys), `docs/04-design-system.md` (screens), `docs/status.md`, the roadmap (plan C done; leftovers under Part 10), the "Download everything" README line (the album is downloaded from Photos).
- [x] `pnpm verify`; e2e `album`, `album-faces`, `photo-spots`, `guest-extras`, `account-tools`; guest album weight check.
- [x] One fresh whole-branch review with this plan's Review Focus; fix Critical and Important findings tests-first; record minors in the roadmap.

## Rulings made while building

- The Photos screen keeps its own "Download all photos" card; the album has "Download the whole album".
- "See it as a guest" was left out: once published, "Open the album" does the same.
- One faces route serves new and stored photos; the upload route takes no faces.
- Hiding a face reaches guests within about 60 seconds (the album data is cached that long).
- The face e2e runs the real model in headless Chromium with the library's demo photos.

## Final review (3 Dec 2026)

Fixed, each with a test: a hidden person stays hidden when groups merge; album switches are saved one at a time
(an old screen cannot delete faces or unpublish); faces that arrive while face search is being turned off are
not kept; a download's ZIP files follow one fixed list; files of a download that stopped, or whose page was
deleted, are removed; `/_al` reaches the page server where pages go by path; location is removed from WebP too.
Minors are listed in the roadmap, Part 10 step 1.
