# Linksmyevent — rules for Claude Code

Read this file first in every session. Then read the phase file you were asked to work on in `docs/`.

## What we are building

Linksmyevent (linksmyevent.com) is a SaaS that gives every celebration one beautiful link: a mobile-first event website with the invitation, functions (haldi, mehendi, sangeet, wedding, reception…), venue maps, countdowns, RSVP and a photo album. Weddings are the main focus; birthdays, baby showers, anniversaries and festive parties are also supported. Couples (and families) build their page in a very simple phone-first app. An internal design team creates the templates.

Users are often not technical (parents, first-time users). **Simple beats clever.** One question per screen, big buttons, plain words.

## Things we decided NOT to build (do not add them)

- No UPI / shagun / gift payments on event pages. We never handle money for couples.
- No guest photo uploads. Only the couple and their co-editors upload photos.
- No video uploads.
- No buying domains inside the app. Couples can only connect a domain they already own.
- No outside designers, marketplace, designer earnings or payouts. Designers are our own staff.
- No bulk WhatsApp sending (WhatsApp Business API). Reminders are one-tap `wa.me` links the couple sends themselves.
- No phone/SMS OTP login. Login is Google or email code.

## Tech stack (do not swap without asking)

| Layer | Choice |
| --- | --- |
| Hosting, compute | Cloudflare Workers (+ static assets) |
| API | Hono (TypeScript) on Workers |
| Database | Cloudflare D1 (SQLite) with Drizzle ORM and migrations |
| Fast lookups and published pages | Cloudflare KV |
| Photos and template files | Cloudflare R2 |
| Custom domains | Cloudflare for SaaS (custom hostnames API) |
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
  app/         React app for couples (app.linksmyevent.com)
  admin/       React admin panel (admin.linksmyevent.com, behind Cloudflare Access)
  studio/      React template studio for the design team (studio.linksmyevent.com)
workers/
  api/         Hono API (api.linksmyevent.com)
  render/      Event page renderer: *.linksmyevent.com, linksmyevent.com/<slug>, custom domains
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
5. **Speed and SEO are requirements, not extras.** Read `docs/06-seo-performance.md`. Marketing pages: Lighthouse mobile 95+ performance and 100 SEO; the build must fail if a page gets slower. **Fast event pages.** Guest pages are cached at the edge. Target: under 1 MB total, Largest Contentful Paint under 2.5 s on a mid-range Android over 4G. Images WebP, lazy-loaded below the fold.
6. **Accessibility.** Real `<button>`, `<a>`, `<label>`. Text contrast 4.5:1. Respect `prefers-reduced-motion` (turn animations off).
7. **Privacy.** Guest names and phone numbers are personal data (India DPDP Act). Never log them. Never expose one event's guests to another account.
8. **Plain words in the UI.** "Change my page", not "Builder". "Functions", not "Sub-events".
9. **Small steps.** Each task in a phase file is one session. Finish it, run tests, show what changed, then stop.
10. **Admin-editable marketing site:** the site's words, section order, featured templates, logo and brand colour come from `site_settings`; never hard-code them. Layout, CSS and animations stay in code.
11. **Ask before** adding a new paid service, a new dependency over 50 KB in the event page, or changing the stack.

## Coding conventions

- TypeScript strict everywhere. Zod for every input at API boundaries.
- IDs: `nanoid` strings with prefixes (`evt_`, `fn_`, `gst_`, `rsv_`, `usr_`, `wsp_`, `tpl_`, `med_`).
- Dates: store ISO strings in UTC plus the event's IANA time zone (default `Asia/Kolkata`); show in local time.
- Money: integers in paise.
- API errors: `{ error: { code, message } }` with correct HTTP status.
- Tests: Vitest for packages and API; Playwright for the main couple flow and the event page.
- Every table change is a Drizzle migration. Never edit production data by hand.
- Secrets only in Wrangler secrets / `.dev.vars`, never in code.

## Design system (match the approved designs)

- Fonts: **Plus Jakarta Sans** (400–800) for everything; **Cormorant Garamond italic** only for a few accent words in headings.
- Colours: ink `#0B0F0D`, muted text `#56605B`, primary green `#0E7A55`, dark green `#0B5E41`, mint `#E9F6F0`, mint accent `#7FD9B0`, surface `#F3F5F4` / `#F6F7F6`, lines `#E6EAE8`, warning `#B45309`, white `#FFFFFF`.
- Radius: buttons 12–14 px, cards 16–28 px, pills 999 px.
- Buttons: 46–58 px tall, bold 700. Primary = green; secondary = surface grey; dark = ink.
- Headings: weight 800, letter-spacing −0.03 to −0.045 em.
- Couple app on phone: bottom tab bar (Home, Guests, My page, Photos, More). On desktop: left sidebar.
- Approved design canvas: https://claude.ai/artifact/V5DkSzzFvEjm1jVP2v769G (the owner can export screenshots of any screen into `docs/designs/` for you).

See `docs/04-design-system.md` for components and every screen.
