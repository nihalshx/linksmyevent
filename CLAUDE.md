# Linksmyevent — rules for Claude Code

Read this file first in every session. Then read `docs/status.md` (what we are doing now and the order of what comes next), then the phase file you were asked to work on in `docs/`.

## What we are building

Linksmyevent (linksmyevent.com) is a SaaS that gives every celebration one beautiful link: a mobile-first event website with the invitation, functions (haldi, mehendi, sangeet, wedding, reception…), venue maps, countdowns, RSVP and a photo album. Weddings are the main focus; engagements and anniversaries are also offered, and birthdays since their first design (Balloon Post, 29 Dec 2026). Baby showers and other family functions are hidden until they have designs (owner, 26 Dec 2026). Couples (and families) build their page in a very simple phone-first app. An internal design team creates the templates.

Users are often not technical (parents, first-time users). **Simple beats clever.** One question per screen, big buttons, plain words.

## Things we decided NOT to build (do not add them)

- No UPI / shagun / gift payments on event pages. We never handle money for couples.
- No guest photo uploads. Only the couple and their co-editors upload photos.
- No video uploads.
- No own domains: couples cannot buy or connect a domain. Every page lives on its Linksmyevent link (owner, 20 Dec 2026).
- No outside designers, marketplace, designer earnings or payouts. Designers are our own staff.
- No bulk WhatsApp sending (WhatsApp Business API). Reminders are one-tap `wa.me` links the couple sends themselves.
- No phone/SMS OTP login. Login is Google or email code.
- No personal guest links, invite-only functions or per-guest function invites. One page link for everyone; every guest sees every function and replies with their name (owner, 30 Nov 2026).
- No photo slideshow for a TV or projector at the venue (owner, 30 Nov 2026).
- No festival pages (Onam, Diwali, Christmas, Eid): functions only (owner, 3 Dec 2026).
- One account, one page, one link (owner, 26 Dec 2026): couples change its design, names and dates; they never make, copy or switch between pages. (A helper can still open the page they help with.)
- No monthly plans. Paid plans are for one year, paid once (owner, 14 Dec 2026): Plus ₹399 with 1 live page. Free is open to guests for 14 days.
- No Pro plan, no photo album after the day and no face search (owner, 20 Dec 2026). The plans are Free and Plus. The page's own Photos section stays.
- No live Google map inside pages and no Google Maps key (owner, 28 Dec 2026): pages show the design's own map and a directions button that opens Google Maps.
- No floating badge and no badge on a page being tried (owner, 28 Dec 2026): the Linksmyevent badge stands once, at the end of a live page; admin picks its look for Free; Plus carries the quiet line, and a Plus couple can turn it off in Page settings.
- No emails about replies (owner, 28 Dec 2026): couples see replies in their account, never by email.
- No Business plan: no planner workspaces, planner dashboard, team seats, white label or planner subdomains (owner, 30 Nov 2026).

## Tech stack (do not swap without asking)

| Layer | Choice |
| --- | --- |
| Hosting, compute | Cloudflare Workers (+ static assets) |
| API | Hono (TypeScript) on Workers |
| Database | Cloudflare D1 (SQLite) with Drizzle ORM and migrations |
| Fast lookups and published pages | Cloudflare KV |
| Photos and template files | Cloudflare R2 |
| Couple app, admin, studio | React + Vite + TypeScript, React Router, TanStack Query |
| Marketing site | Astro (static) + GSAP |
| Event page rendering | LiquidJS templates rendered in a Worker |
| Auth | Better Auth (Google + email OTP), sessions in D1 |
| Payments (phase 2) | Razorpay (hosted checkout + webhooks) |
| Email | Resend |
| Bot protection | Cloudflare Turnstile |
| Monitoring | Sentry (free tier) + Workers logs |
| Package manager | pnpm workspaces (monorepo) |

## Repository layout

```
apps/
  site/        Astro marketing site (linksmyevent.com)
  app/         React account for couples (linksmyevent.com/account, through the site's Worker)
  admin/       React admin panel (admin.linksmyevent.com, behind Cloudflare Access)
  studio/      React template studio for the design team (studio.linksmyevent.com)
workers/
  api/         Hono API (api.linksmyevent.com)
  render/      Event page renderer: *.linksmyevent.com, linksmyevent.com/<slug>
packages/
  content/     Shared content schema (Zod) + TypeScript types  <- the most important package
  db/          Drizzle schema, migrations, queries
  ui/          Shared React components + design tokens
  motion/      Ready-made animation presets used by templates
  template-kit/  Starter kit + template checker CLI
templates/     Built-in templates (one folder each)
docs/          These documents
```

## Golden rules

1. **The shared content schema in `packages/content` is the contract.** Every template, the editor, the API and the renderer read and write the same shape. Never add a field in one place only. Change the schema first, then a migration, then the UI.
2. **Templates only decide how things look.** They read content; they never store their own content. Switching template must never lose data.
3. **Limits are enforced on the server.** The browser only shows locks.
4. **Phone first.** Design every screen at 375–390 px wide first. Touch targets at least 44 px.
5. **Speed and SEO are requirements, not extras.** Read `docs/06-seo-performance.md`. Marketing pages: Lighthouse mobile 95+ performance and 100 SEO; the build must fail if a page gets slower. **Event pages.** Guest pages are cached at the edge. Designs have no size or speed limit: the design team looks after quality, and the checker only shows each design's weight and speed score (owner, 5 Dec 2026). Images WebP at the size phones draw them, lazy-loaded below the fold.
6. **Accessibility.** Real `<button>`, `<a>`, `<label>`. Text contrast 4.5:1. Respect `prefers-reduced-motion` (turn animations off).
7. **Privacy.** Guest names and phone numbers are personal data (India DPDP Act). Never log them. Never expose one event's guests to another account.
8. **Plain words in the UI.** "Change my page", not "Builder". "Functions", not "Sub-events".
9. **Small steps.** Each task in a phase file is one session. Finish it, run tests, show what changed, then stop.
10. **Admin-editable marketing site:** the site's words, section order, featured templates, logo and brand colour come from `site_settings`; never hard-code them. Layout, CSS and animations stay in code.
11. **Ask before** adding a new paid service, a new dependency over 50 KB in the event page, or changing the stack.

## Coding conventions

- TypeScript strict everywhere. Zod for every input at API boundaries.
- IDs: `nanoid` strings with prefixes (`evt_`, `fn_`, `gst_`, `rsv_`, `usr_`, `wsp_`, `tpl_`, `med_`, `bld_`).
- Dates: store ISO strings in UTC plus the event's IANA time zone (default `Asia/Kolkata`); show in local time.
- Money: integers in paise.
- API errors: `{ error: { code, message } }` with correct HTTP status.
- Tests: Vitest for packages and API; Playwright for the main couple flow and the event page.
- Every table change is a Drizzle migration. Never edit production data by hand.
- Secrets only in Wrangler secrets / `.dev.vars`, never in code.

## Design system (match the approved designs)

The new look (approved 27 Nov 2026, spec `docs/superpowers/specs/2026-11-27-new-look-design.md`). Light theme only.

- Fonts: **Inter Tight** (400–800) for everything. **Cormorant Garamond** (500–700, italic for a few accent words) only inside wedding templates.
- Wordmark (the name next to the logo mark): "links*my*event" in **Fraunces** semibold, cocoa `#5A2A10`, with "my" in orange italic `#E04500` (white and `#FFC58F` on dark). It ships as a drawn SVG logo file, so the website loads no extra font for it (owner, 30 Nov 2026).
- Colours: ink `#231815`, muted text `#5F534D`, primary (buttons) `#C2410C` with hover `#A93A0A`, accent orange `#FF8A3D`, logo gradient `#FF9A2E → #FF6600 → #E04500`. Pastels: peach `#FCE6CC`, sky `#D7ECF0`, mint `#DDF0E3`, lilac `#EAE2FA`; sections `#FFF1E6` and `#F4F9F5`. Surface `#FBF8F5` / `#F4EEE9`, lines `#F0E6DF`, white `#FFFFFF`.
- Status: coming `#DDF0E3` on `#1F5A37`, waiting `#FFF0D1` on `#7A4A00`, not coming `#F7E3E3` on `#8A2B2B`.
- Shape: buttons and chips are pills (999 px), 46–58 px tall, weight 600; cards 22–30 px radius.
- Headings: weight 500, letter-spacing −0.04 to −0.045 em.
- Templates are shown in the owner's real phone photos (screen cut out, live content inside).
- The couple's account wears the website (owner, 30 Nov 2026): the website's header, the tabs Home, Guests, My page, Photos, Share, More under it on phones and computers, and the website's footer. No sidebar, no bottom tab bar.
- Approved design canvas: https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP (pages Website, Couple app, Guest pages).

See `docs/04-design-system.md` for components and every screen.
