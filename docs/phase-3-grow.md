# Phase 3 · Grow — about 2–3 months

**Goal:** win wedding planners (Business plan), let the design team edit templates visually (visual editor step 1), and add the extras couples ask for.

Start only when phase 2 is live and stable.

---

## A. Business plan

### 3.1 Business workspaces
- Workspace `kind = business`: planner's logo, brand name, own subdomain `<planner>.linksmyevent.com` (lists their public events, optional).
- White label: planner logo instead of the Linksmyevent badge on their events.

### 3.2 Planner dashboard
- All client events in one list: status, date, replies coming/waiting, quick actions. Filters by month and status.
- Client reports PDF (RSVPs and headcounts per function).

### 3.3 Team seats
- Planner invites staff as editors/viewers across all events in the business workspace.
- **Check:** automated permission tests across two businesses (no data leak).

### 3.4 Hand over to client
- Invite the couple as editor (reuses co-editors), or transfer ownership of an event to the couple's own workspace.

## B. Visual editor, step 1 (studio)

### 3.5 Edit templates visually
- Open any published template version in the studio's visual editor (see design "Template studio · visual editor").
- Change: palette colours, fonts (from approved list), spacing, sizes, alignment, photos in the template's own assets, section order defaults.
- Changes are saved as a **theme override file** on top of the code template (CSS variables + a small JSON), not by rewriting template code. This keeps it safe.
- Run the checker on save; submit for review like an upload.

### 3.6 Animation picker in the editor
- Select an element → pick a preset from `packages/motion`, set delay and strength. Stored as `data-anim` attributes in the override file.
- Requires the GSAP permission or the Motion adapter (phase 2 check).

### 3.7 Designer accounts
- Invite-only accounts for the design team (staff role `designer`), lead reviewer role.

## C. Couple extras

### 3.8 Memory page
- After the event date: one-tap switch to a thank-you + album page.

### ~~3.9 Venue slideshow~~ (dropped by the owner, 30 Nov 2026: "Photos slideshow for TV. Don't want that.")
- Not built. The album stays a normal page guests scroll on their phones.

### 3.10 Guestbook wishes
- Guests leave a short written wish (moderated by the couple; Turnstile protected).

### 3.11 Background music
- Couple uploads their own audio or picks from a small licence-free library; play button (no autoplay).

### 3.12 RSVP alerts, duplicate event, version history, download all photos
- Email (and optional daily summary) when someone RSVPs.
- Duplicate an event (e.g. engagement → wedding).
- Version history: list of publishes, restore one.
- Download all photos as ZIP (background job via Queues, emailed link).

## D. Growth

### 3.13 Coupons and offers (admin + checkout)
### 3.14 Blog, comparison pages and more city pages
- Blog with a simple article editor in admin; comparison pages (`/vs/printed-cards`); expand city pages only where the first 10 perform well.

---

## Phase done when
- [ ] At least 5 planners use the Business plan for real clients.
- [ ] Designers change a template's look in the visual editor and publish it without code.
- [ ] Extras shipped with no drop in event page speed.
