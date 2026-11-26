# Phase 1 · MVP (free beta) — about 8–10 weeks

**Goal:** a couple can sign in, set up their event in minutes, pick a beautiful template, publish one link, share it on WhatsApp and collect RSVPs per function. Our team can make templates with the starter kit and run the platform from admin. No payments yet: everyone is on Free with the `beta_unlimited` flag.

Do the tasks **in order**, one per Claude Code session. Each task ends with its checks passing.

---

## A. Foundation

### 1.1 Monorepo setup
- pnpm workspace with the layout in `CLAUDE.md`. TypeScript strict, ESLint, Prettier, Vitest.
- `wrangler.toml` for `workers/api` and `workers/render` with dev/staging/production D1, KV, R2 bindings.
- GitHub Actions: lint + test on every push; deploy to staging on `main`.
- **Check:** `pnpm i && pnpm test && pnpm dev` runs; a hello route answers on `workers/api` and `workers/render` locally.

### 1.2 Shared content schema (`packages/content`) — most important task
- Write `EventContent` exactly as in `docs/02-data-model.md` with Zod, plus TypeScript types, defaults per occasion (`defaultContent('wedding')` gives sections, RSVP settings, food options), and `migrateContent()`.
- Reserved slug list and slug validator (3–40 chars, a–z 0–9 and `-`).
- Sample data files: wedding with 5 functions, birthday, long names, no photos, Malayalam text.
- **Check:** unit tests validate every sample; invalid inputs give friendly errors. **Stop and ask the owner to review the schema before continuing.**

### 1.3 Database (`packages/db`)
- Drizzle schema for phase 1 tables: users (+ Better Auth tables), workspaces, workspace_members, events, guests, guest_groups, rsvps, rsvp_function_answers, reminders_log, media, templates, template_versions, staff, reports, audit_log, feature_flags.
- First migration; seed script with one staff super admin and sample templates.
- **Check:** migrations apply on local D1; seed runs; query helpers tested.

### 1.4 Auth
- Better Auth in `workers/api`: Google OAuth and email OTP (codes sent with Resend; 6 digits, 10 minutes, 5 tries).
- On first sign-in create a personal workspace.
- Session cookie for `.linksmyevent.com`. Turnstile on the email-code request.
- **Check:** sign in with Google and with email code locally; sign out; session survives refresh.

## B. Event page rendering (the product guests see)

### 1.5 Motion presets (`packages/motion`)
- Implement presets from `03-template-spec.md` with an engine adapter (GSAP for now; see licence note). `data-anim` scanner. No-op under reduced motion.
- **Check:** demo page shows every preset; Lighthouse mobile performance not reduced by more than 5 points.

### 1.6 Template runtime + renderer (`workers/render`)
- Load template package, render with LiquidJS, filters: `date_local`, `time_local`, `countdown`, `img`, `maps_embed`, `maps_directions`, `wa_share`.
- Resolve event by subdomain, by `/slug` on the main domain (custom domains come in phase 2).
- Read published snapshot from KV; 404 page for unknown slugs; "taken down" page for removed events.
- Edge cache with purge-by-event helper.
- Open Graph tags: title = event title, description = main date + city, image = cover photo (resized to 1200×630 WebP; fallback: a plain image with the names). This is the WhatsApp preview.
- **Check:** a seeded event renders at `priya-rahul.localhost` and `localhost/priya-rahul`; WhatsApp preview checked with a link-preview tester on staging.

### 1.7 First template + starter kit (`packages/template-kit`, `templates/royal`)
- Build the Royal template to match the design (cover with arch, countdown, story, functions with map + Get directions + "In 80 days" + **Add to calendar** (.ics download and Google Calendar link per function), RSVP form, album, live stream, links, footer badge).
- Starter kit: plain base template, sample data, local preview server (`pnpm dev`, phone-size frame), kit `CLAUDE.md` with template rules.
- **Check:** Royal renders with all sample data; looks right at 360, 390, 768 and 1280 px.

### 1.8 Template checker
- `pnpm check` implementing all 9 checks in `03-template-spec.md`, JSON report.
- **Check:** Royal passes; a deliberately broken template fails with clear messages.

### 1.9 RSVP endpoint
- Public RSVP POST with Turnstile, rate limit, validation; per-function answers; thank-you response; duplicate detection (same phone or name+event within 10 minutes → update instead of new).
- **Check:** submit from the Royal page; row appears; spam without token is rejected.

## C. Couple app (`apps/app`) — phone first, matches the designs

### 1.10 App shell
- React + Vite, design tokens and components from `packages/ui`, bottom tab bar (phone) / sidebar (desktop), auth guard, toasts, loading and error states.
- **Check:** looks like the designs at 390 px and 1440 px.

### 1.11 Sign-in screens
- "Let's make your page": Continue with Google, or email → code entry screen.
- **Check:** full sign-in on a real phone.

### 1.12 Setup flow (one question per screen)
1. What are you celebrating? (tiles)
2. Names (+ hosts line for weddings)
3. Functions: add/edit (name, date, time, venue name, **Google Maps link**, dress code); "+ Add haldi, mehendi, reception…" quick-adds
4. Choose your link name (live availability check, suggestions)
5. Pick a design (shows each template with their own names)
6. "Your page is ready" with confetti + Share on WhatsApp
- Saves a draft after each step; can leave and come back.
- **Check:** a new user goes from sign-in to a live page in under 5 minutes on a phone.

### 1.13 Google Maps link handling (API)
- Implement the resolving rules in `02-data-model.md`. Show "✓ Map and directions added" or "We'll show a Get directions button".
- **Check:** works for `maps.app.goo.gl/…`, `goo.gl/maps/…`, full `google.com/maps/place/…` links; bad links don't block saving.

### 1.14 Home
- Link card (Share, View, QR), replies bar (coming / no / waiting), "Remind on WhatsApp", to-do list, days to go.
- **Check:** numbers match the database.

### 1.15 My page (editor)
- Sections list: reorder (touch-friendly drag), show/hide toggles, tap to edit a section in a simple form (cover, story, functions, RSVP settings, album, live stream, links, FAQ).
- Change design: pick another template; content stays.
- Preview (phone / computer) using the real renderer.
- Publish changes button; unpublish in settings.
- **Check:** switching between two templates and back loses nothing; publish updates the live page within seconds.

### 1.16 Photos
- Upload from phone: resize + compress in the browser (max 2000 px, WebP), direct upload to R2 with a signed URL, progress, reorder, delete, choose cover photo. Only the couple uploads.
- **Check:** 20 iPhone photos (HEIC) and 20 Android photos upload on 4G; page weight stays under 1 MB above the fold.

### 1.17 Guests and RSVP
- Guests list: add/edit/delete, search, filter by status (Coming / Waiting / Not coming), headcount per function, food counts.
- RSVPs that don't match a guest show as "New from the page" and can be linked.
- One-tap reminder: opens `https://wa.me/<phone>?text=<message with the link>` for one guest at a time, logs it; "Next guest" button to move through the waiting list.
- **Check:** host can remind 10 guests in under a minute; counts correct.

### 1.18 Share & QR
- Copy link, share sheet, WhatsApp message template, QR code PNG/PDF download (for printed cards).
- **Check:** QR scanned from a printed A6 card opens the page.

## D. Templates and studio (minimum for launch)

### 1.19 Launch templates
- Design team builds templates with the starter kit (target 10: Royal, Chapel, Temple, Garden, Kerala Kasavu, Starry birthday, Blossom baby shower, Silver anniversary, Christmas/festive, Minimal).
- Developer adds them to `templates/`, runs the checker, seeds them. (Upload screen comes in phase 2.)
- **Check:** all 10 pass the checker; each looks right with every sample file.

## E. Admin (`apps/admin`) — minimum

### 1.20 Staff access
- Cloudflare Access on `admin.` and `studio.`; staff table with roles; 2-step login (TOTP) required; audit log helper used by every admin action.

### 1.21 Admin screens
- Overview (signups, live events, RSVPs, reports open), Users (search, view, suspend, "log in as" with audit), Events (view, unpublish, take down, transfer), Templates (list, publish/retire), Moderation (reports inbox, take-down).
- **Check:** every action appears in the audit log.

## F. Marketing site and platform

### 1.22 Marketing site (`apps/site`)
- Astro pages: Home, Templates, Pricing (shows plans as "coming soon" or "free during beta"), legal pages. GSAP animations as in the design: hero phone scroll, popping cards, template marquee, feature demos; loaded only after the page is visible; all off with reduced motion.
- Follow every rule in `docs/06-seo-performance.md`: self-hosted fonts, AVIF/WebP images, titles/descriptions, canonical, sitemap, robots.txt, Open Graph, JSON-LD (Organization, WebSite, SoftwareApplication, FAQPage).
- **Check:** Lighthouse mobile ≥ 95 performance, 100 SEO, ≥ 95 accessibility on Home, Templates and Pricing; Rich Results Test passes; site verified in Google Search Console and Bing.

### 1.22b Speed and SEO checks in CI
- Lighthouse CI, size-limit, link checker and JSON-LD lint in GitHub Actions with the budgets in `06-seo-performance.md`. Event pages get `noindex` by default.
- **Check:** a pull request that adds a 300 KB image to the homepage fails the build.

### 1.23 Safety and legal
- "Report this page" on every event page → `reports`. Keyword auto-flag on publish (loan, crypto, lottery, bank, KYC, OTP…). Consent line on the RSVP form. Privacy, terms pages.

### 1.24 Reliability
- Sentry in all apps and workers; nightly D1 backup to R2 (30 days); uptime check on the render worker; email templates (sign-in code, page published).

### 1.25 Beta launch
- Deploy production, invite 20 real couples free, collect feedback in a simple form, fix the top issues.

---

## Phase done when
- [ ] A non-technical person makes and shares a page on their phone without help.
- [ ] Event pages load fast on a cheap Android over 4G (Lighthouse mobile ≥ 85).
- [ ] Marketing pages score 95+ performance and 100 SEO on mobile; sitemap submitted; CI blocks slow changes.
- [ ] Switching templates never loses content (tested with all 10).
- [ ] RSVPs per function are correct; reminders work.
- [ ] Admin can find any user/event and take a page down; actions are audited.
- [ ] Backups run nightly; errors reach Sentry.
- [ ] At least 3 real events used it end to end.
