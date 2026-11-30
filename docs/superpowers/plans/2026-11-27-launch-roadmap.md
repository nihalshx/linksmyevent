# Linksmyevent: road to the final launch

Date: 27 November 2026. Owner's goal: **launch the complete product**, not a beta. This roadmap covers everything from today to launch day, in phases. Each phase ends with a working product and a "done when" check. Each phase gets its own detailed step-by-step plan (in `docs/superpowers/plans/`) when we start it; Phase A's plan is already written.

Inputs: the approved designs on the canvas (https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP), `docs/superpowers/specs/2026-11-27-new-look-design.md`, `docs/phase-2-launch.md`, `docs/02-data-model.md` (plan limits), `CLAUDE.md` (rules and the "do not build" list).

## Where we are today

Already live (phase 1, version 1.0.0 on linksmyevent.com): sign-in with Google or email code, setup, the couple app (home, guests, my page, photos, share and QR), event pages with RSVP per function, the Royal design, admin with 2-step login, moderation, backups, monitoring, staging and production.

Not yet built: the new look, the new designs, plans and payments, and the rest of the launch features below.

## The premium designs rule (owner's requirement)

- **Free plan:** the free designs only. Premium designs show a "Plus" lock and an upgrade button.
- **Paid plans (Plus, Pro and Business):** every design, including all premium ones.
- Enforced on the server (golden rule 3): publishing or switching to a premium design on the Free plan is refused with a friendly "Upgrade to use this design" message. The browser only shows the lock.
- If a paid plan ends, the page keeps its premium design as a read-only memory page (nothing breaks for guests); changing to another premium design needs a paid plan again.

## Phases

Order changed by the owner on 30 Nov 2026 ("Can we payment last phase"): A, B, C, then **E, F, G, D, H**.
Payments are the last building phase; until then every limit stays open with the beta switch.

### Phase A · New look: website (plan: `2026-11-27-site-rebuild.md`)
New home page with real phones and the design showcase, designs gallery, pricing with plans and comparison, "page not found", contact and legal pages, smooth GSAP motion. No "beta" anywhere.
**Done when:** every page matches the canvas on phone and computer; speed and Google checks pass; smoothness check passes on a slowed-down computer; reduced motion and no-JavaScript visitors see everything.

### Phase B · New look: sign-up, couple app and admin
Sign-up screen with the dotted hand and real phones; shared colours and fonts for the app and admin; setup flow, home, guests (+ add guest sheet), my page, photos, share and QR, more, on phone and computer.
**Done when:** every app screen matches the canvas; the couple end-to-end test passes; nothing in admin is harder to read than before.

### Phase C · Designs (templates)
Build 10 new designs beside Royal: **Ivory, Marigold, Mehendi, Chapel, Kasavu, Noel, Balloons, Ring, Little star, Forever** (Royal stays). Mark **Mehendi, Royal, Ring, Forever** as premium (the owner can change the list). Each passes the template checker and the event-page budget (under 1 MB, fast on 4G). "Use it" on the website opens sign-up and starts setup with that design picked. A page per design on the website (`/templates/<name>`, live preview, related designs) so each can be found on Google. Studio upload, preview and review so the design team can add more designs without a developer.
**Done when:** a couple can pick any of the 11 designs and switch between them without losing a word or photo; premium designs are locked on Free; the design team publishes a test design through the studio.

### Phase D · Plans and payments
- Plan limits on the server for every action (live pages, functions, replies, photo space, **premium designs**, own domain, password page, co-editors), with lock icons and "Upgrade" in the app.
- Razorpay: yearly plans paid once first, then monthly plans with autopay and a 7-day Plus trial. Signed webhooks, no double activation.
- GST invoices (PDF, unique numbers) emailed and downloadable.
- When a plan ends: the page stays as a read-only memory page, extra pages are hidden (never deleted), photos over the free limit are kept 90 days with email warnings.
- App "Plan and billing" screen; admin payments list with refunds, extend plan, free months, all in the audit log.
- Real prices on the website (the live-site deploy refuses sample prices).
**Done when:** a real payment in production activates the plan, the invoice is correct, a refund works from admin, and every limit is refused on the server.

### Phase E · Guests and page features
Personal guest links (greets the guest by name, shows only their functions, pre-fills their reply); groups, invite a group to a function, import from Excel or phone contacts, export headcounts for the caterer; colours and fonts each design allows; album options (download on/off, watermark), password page, easy mode for elderly guests; page stats without personal data; many events per account with a switcher.
**Done when:** two guests invited to different functions see different pages; a messy 300-row Excel file imports correctly.

### Phase F · Sharing and team
Connect a domain the couple already owns (step-by-step guide for GoDaddy, Hostinger, Namecheap; live status; email when ready). Co-editors by email as editor or viewer.
**Done when:** a real domain goes live with HTTPS on staging without developer help; an automated test proves viewers can't change anything.

### Phase G · Admin and website control
Admin can change the website's words, section order, featured designs, logo and brand colour, with preview, publish and undo (layout and animation stay in code). Occasion pages and the first city pages for Google. Couples can download all their data and delete their account.
**Done when:** the owner changes the home page headline and featured designs on staging, previews, publishes and undoes without help.

### Phase H · Launch readiness
- Security review of the whole product (sign-in, staff access, RSVP and report endpoints, uploads, guest-data privacy, event-page XSS, rate limits, secrets).
- Legal pages (privacy, terms, refund policy) reviewed by a lawyer; DPDP consent and data-deletion flow checked.
- Load test: a busy wedding page (thousands of opens in an hour) stays fast; move to Workers Paid if needed.
- Full end-to-end runs on staging: sign up, pick a premium design, pay, invite guests, guests reply, export, plan ends, memory page.
- Monitoring and alerts checked, backups restored once more, launch checklist (`docs/07-launch.md`) updated.
**Done when:** every check above is green and the owner says go.

### Launch
Release on production, announce, watch errors and payments closely for the first week.

## Things only the owner can do (needed before the phases that use them)

| Needed for | What |
| --- | --- |
| Phase A (live site) | Real plan prices (monthly and yearly) |
| Phase A | Confirm the phone photos may be used commercially |
| Phase A | Real reviews from couples, or keep the reviews section hidden |
| Phase C | Final list of which designs are premium |
| Phase D | Razorpay account with business KYC done; GSTIN and invoice details (HSN/SAC code) from your CA |
| Phase E | GSAP permission from Webflow for couples picking opening animations, or we switch that one feature to the free Motion library (`docs/05-decisions-and-risks.md`) |
| Phase H | Lawyer review of privacy, terms and refund policy |
| Phase H | Decide on Workers Paid ($5 a month) before the first big wedding |

## After launch (not needed to launch)

From `docs/phase-3-grow.md`: Business workspaces for wedding planners, visual template editor for the design team, memory page, venue slideshow, guestbook wishes, background music, coupons and offers, blog and more city pages.

## How each phase is built and checked

For every phase: a detailed plan first, then build step by step with tests, compare every screen with the canvas, run the speed, Google, accessibility and smoothness checks, push to our branch, deploy to staging, owner checks staging, then production. Rules in `CLAUDE.md` apply throughout (server-side limits, privacy of guest data, phone first, plain words, nothing from the "do not build" list).
