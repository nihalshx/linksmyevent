# Phase 2 · Paid launch — about 4–6 weeks

**Goal:** start earning, and make the product complete for real weddings: guest import and export, custom domains, co-editors, and Razorpay plans.

Start only when phase 1's "Phase done when" list is complete.

---

## A. Billing

### 2.1 Plans and entitlements
- `plans` table seeded (Free, Plus; Pro was dropped by the owner, 20 Dec 2026) with limits from `02-data-model.md`. The Business plan was dropped by the
  owner on 30 Nov 2026: remove it from the website's pricing, the live-page limits and the plan types.
- `entitlements.ts`: one function `can(workspace, action)` used by every API route that creates events, functions, RSVPs (counts), uploads (storage), premium templates, domains, passwords, co-editors.
- Remove `beta_unlimited` for new sign-ups; existing beta users keep Plus free for 1 year (flag).
- **Check:** each limit blocks on the server with a friendly "Upgrade" message; the app shows lock icons.

### 2.2 Razorpay checkout (yearly first)
- Start with **yearly plans paid once** through Razorpay hosted checkout (Orders API). No auto-renew yet: remind by email 14 and 3 days before expiry.
- Webhooks: verify signature; idempotent (store `razorpayPaymentId`); `payment.captured` → activate subscription period.
- GST invoice PDF (your GSTIN, invoice number series, HSN/SAC code from your CA) stored in R2 and emailed.
- **Check:** test-mode payment activates Plus; replaying the webhook doesn't double-activate; invoice numbers never repeat.

### 2.3 Monthly plans with auto-renew (Razorpay Subscriptions)
- **Not sold (owner, 14 Dec 2026):** paid plans are for one year, paid once. The code stays, switched off (the two monthly plan ids are empty).
- Add after 2.2 is stable. Handle `subscription.activated`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`. 7-day grace period on failed payments.
- 7-day free trial of Plus (Razorpay's checkout collects the mandate; we never see card or UPI details).
- **Check:** test-mode renewal, failure, grace, cancel all behave correctly.

### 2.4 Downgrade and memory mode
- When a plan ends: the event stays live as a read-only memory page with the badge back; extra events unpublished (not deleted); photos over the free limit kept 90 days then deleted with email warnings.
- **Check:** simulate expiry; nothing is lost; re-subscribing restores everything.

### 2.5 Plan & billing screen (app) and Payments (admin)
- App: current plan, renewal date, invoices, upgrade/cancel.
- Admin: payments list, refund (Razorpay refund API), extend plan, give free months, all audited.

## B. Guests

### ~~2.6 Personal guest links~~ (dropped by the owner, 30 Nov 2026)
- One page link for everyone. Guests reply with their name (and phone, which lets them change their reply);
  the couple's guest list matches replies by phone. Built once and removed the same day at the owner's request.

### ~~2.7 Groups, import, export~~ (done 30 Nov 2026; one group per guest, no tags, owner's choice)
- Groups (no invites per function: every guest sees every function).
- Import from CSV/Excel (map columns screen, phone number cleaning to E.164 with +91 default) and from phone contacts where the browser supports it (Android Chrome).
- Export the guest list to Excel, and the caterer's headcount as WhatsApp text or a printable page (Save as PDF).
- **Check:** import a messy 300-row Excel file correctly.

## C. Page features

### 2.8 Colours, fonts and opening animation
- Couples pick a palette the template offers, a font pair the template allows, and an intro animation from the template's `introAnimations`.
- **Before shipping the animation picker: get GSAP written permission or switch the motion adapter to Motion (see `05-decisions-and-risks.md`).**

### 2.9 Photo album options, password page, easy mode
- Album: download on/off, watermark with names.
- Password-protected page (hashed, simple password screen in the template).
- Easy mode: larger text and buttons for elderly guests (a toggle guests can tap).

## D. Sharing and team

### 2.10 Connect your own domain (removed by the owner, 20 Dec 2026)
- Cloudflare for SaaS custom hostname per event. Screen with step-by-step guide and screenshots for GoDaddy, Hostinger, Namecheap; shows the exact CNAME record to add; live status polling; email when active.
- Admin: domain status list, re-check, remove.
- **Check:** a real domain goes live with HTTPS on staging.

### 2.11 Co-editors
- Invite by email to the workspace as editor or viewer. Viewers see RSVPs but can't change the page. Owner can remove.
- **Check:** permissions tested for every API route (automated test that a viewer can't write).

### 2.12 Page stats
- Views, unique visitors, RSVP rate, where visitors came from (WhatsApp / Instagram / direct) using Workers Analytics Engine; no personal data stored.

### ~~2.13 Many events per account~~ (done 30 Nov 2026)
- Event switcher; plan limit on live events.

## E. Studio and admin

### 2.14 Studio: upload, preview, review
- Upload a template zip → server runs the checker → report → preview with each sample file at phone/tablet/desktop → details form (name, occasions, tags, free/premium) → submit for review → lead approves → published.
- Matches the "Template studio" design.

### 2.15 Admin additions
- Support inbox (or connect Crisp/Freshdesk), settings and feature flags, domain status.

### ~~2.16 Website settings~~ (done 30 Nov 2026, build roadmap Part 2: `docs/superpowers/plans/2026-11-30-website-settings.md`; logo and favicon upload, featured designs order and per-page announcement dates are not built yet)
- New admin area **Website** with: logo + favicon upload; brand colour picked from 4–6 tested choices (contrast checked automatically); featured templates and template gallery order per occasion (drag to arrange); homepage sections show/hide, reorder and edit their words (hero headline, sub-text, buttons, features, FAQ, testimonials); announcement bar / offer banner with start and end dates; SEO title and description per page.
- Sections and their animations stay designed in code. Admin changes words, order, visibility, logo and brand colour only, never layout or CSS, so the site can't break.
- Settings stored as one versioned JSON (`site_settings` table) with **Preview** (a secret preview link), **Publish** and **Undo** (restore any earlier version). Every publish is in the audit log.
- The marketing site reads published settings from KV at the edge (or triggers an Astro rebuild via a deploy hook on publish); either way changes go live within a minute.
- **Check:** change the logo, colour, hero text and featured templates on staging, preview, publish, then undo — the site returns exactly to before.

### 2.17 SEO pages that can rank
- Template detail page for every published template (`/templates/<slug>`): live preview, occasions, features, related templates, FAQ, JSON-LD BreadcrumbList.
- Occasion pages (`/wedding-website`, `/birthday-invitation-link`, …) and the first 10 city + occasion pages (`/wedding-website/kochi`, …) with genuinely local, useful content (see `06-seo-performance.md`; no thin copies).
- Setting for couples: "Let Google show my page" (off by default).
- **Check:** all new pages meet the speed/SEO budget; indexed in Search Console within 2 weeks.

### 2.18 Account deletion and data export
- Couple can download all their data (JSON + CSV + photos ZIP link) and delete their account (deletes R2 photos, anonymises RSVPs).

---

## Phase done when
- [ ] Real payments work in production; invoices correct; refunds work from admin.
- [ ] Plan limits are enforced on the server for every action.
- [x] ~~A custom domain goes live without developer help.~~ Own domains were removed (owner, 20 Dec 2026).
- [ ] Co-editor permissions pass automated tests.
- [ ] Designers can publish a template through the studio without a developer.
- [ ] GSAP permission received, or the motion adapter switched to Motion.
