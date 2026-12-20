# Functions only, photos that follow the design, the Pro album, and one website (3 Dec 2026)

> **Note, 20 Dec 2026:** the owner removed the Pro plan, the photo album after the day and face search. What this
> document says about them is history; see `docs/status.md`.

Owner's decisions from the brainstorm of 2–3 December 2026, after looking at a competitor (TheWedLink) and a
photographer's client gallery. Designs: canvas https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP (boards named
below). **Nothing here is built until the owner approves the designs.**

## Why

- Weddings and the family functions around them are the product. Festivals (Onam, Diwali, Christmas, Eid) are not.
- Photo storage on every plan costs money and makes Free and Plus pages heavy. Most couples only need the photos
  their design has room for; the big album belongs to Pro, after the wedding, when the photographer's photos arrive.
- Couples should never share a second link. The page link they already sent becomes the album.
- One website: no `app.` address. Couples' pages keep their own short address.

## Decisions

### 1. Look (already on the canvas, every board)

- Offer bar: light blush-peach (`#FDE8D7 → #FCE4E1 → #F9E1EA`), a small orange flower, "Wedding season offer"
  in `#A93A0A`, the countdown in a white pill. No dark brown.
- Footer: light peach `#FFF1E6` with a scalloped top edge, the drawn logo and wordmark, orange column headings.
  Full footer on the home page, Reviews, Our story and the Invitation guide; a compact one (same colour, edge,
  logo and links, the old footer's height) on the other website pages and the account.

### 2. Functions only

- Occasions: wedding, engagement, birthday, baby shower, anniversary, something else (housewarming, naming
  ceremony …). The `festive` occasion, its suggestions (Diwali party, Onam sadhya …) and every festival word on
  the website, in admin and in stickers go. Production has no pages, so nothing to migrate.
- The Quran sticker is used only on Nikah pages.

### 3. Plans

| | Free | Plus | Pro |
| --- | --- | --- | --- |
| Price | ₹0 | yearly or monthly (sample) | yearly or monthly (sample) |
| Open to guests | **30 days**, then paused (see 7) | while the plan runs | while the plan runs |
| Live pages | 1 | 3 | 10 |
| Designs | free designs | free and premium | free and premium |
| Functions per page | 2 | unlimited | unlimited |
| Maps, countdown, replies | yes | yes | yes |
| Replies per page | **50** (was 100) | unlimited | unlimited |
| Photos on the page | as many as the design has spots | same | same |
| Photo album after the wedding | no | no | **10 GB per page, face search** |
| Own domain, password page, badge, helpers | unchanged | unchanged | unchanged |
| Built for you (our team makes the page) | add-on | add-on | add-on |

The old photo storage (Free 100 photos, Plus 5 GB, Pro 25 GB) goes. Every limit is checked on the server
(Part 9 enforces them all in one place).

### 4. Photos follow the design (AppPhotos, AppPhotosDesk, AppMyPage, design cards)

- Each design declares its photo spots in its manifest (for example Céleste: cover, our story, gallery 1–4 = 6).
  The template checker requires the number; design cards and design pages show it ("6 photos", "No photos").
- The account's Photos tab shows the spots to fill. The API refuses more photos than the design has spots.
- Switching to a design with fewer spots keeps the extra photos, hidden, with a note ("2 photos are kept, not
  shown"). Golden rule 2: switching designs never loses anything.
- No separate album on Free and Plus. "Download all photos" becomes the Pro album's download.

### 5. The Pro album (AlbumBuilder, GuestAlbumPage, GuestAlbumDesk, AfterDay, DownloadAll)

- Sections come from the page's functions (Haldi, Mehendi, Sangeet, Wedding, Reception …). The couple and their
  helpers upload into each; guests never upload.
- Up to 10 GB per page, counted on the server; photos kept full size for download, shown through resized copies.
- **Publish album** is possible any time after the wedding date. The page's own link then opens the album
  (it takes the place of the thank-you page). The couple can switch back.
- Guests see a white, quiet album (redesigned 3 Dec 2026 from the owner's reference; our own design):
  - a full cover photo with the couple's names and date and a "View the photos" button;
  - a toolbar that stays at the top: "Find yourself and others" (pick one or more faces, then "Show photos of
    N people"; each picked person can be removed), the functions (a "Go to" sheet on phones, tabs on computers),
    Select, and a menu with Share, Download all (if the couple allows) and Favourites;
  - one section per function, photos in a masonry grid (2 columns on phones, 4 on computers), a few per section
    first, then "See all N photos"; hearts are favourites kept on the guest's phone;
  - Select mode: tap photos, then "Download" the chosen ones (only if the couple allows downloads);
  - smooth, gentle motion (cover zoom, photos fading in, sheets sliding up); all of it off with
    `prefers-reduced-motion`.
- **Face search**, off unless the couple turns it on, with a consent line:
  - faces are found **on the couple's own phone or computer while photos upload** (a small face model in the
    account, never on guest pages); only face groups and their photo lists are stored, with the album;
  - guests tap a face to filter; there is **no selfie search** and no outside face service;
  - the couple can hide a face; everything is deleted with the album; nothing is shared across accounts
    (India's DPDP Act: faces are personal data).

### 6. One website, short page links

- Pages live at `name.linksmyevent.com` (as production already does). `linksmyevent.com/name` forwards there.
  Reserved names (www, app, api, admin, account, pricing …) stay blocked. Cloudflare's free certificate covers one
  level of subdomain, so this costs nothing.
- Everything else is on `linksmyevent.com`; the couple manages pages at `/account`. The `app.linksmyevent.com`
  address is removed (today it only forwards). `api.` and the staff-only `admin.` and `studio.` stay.
- Own domains (Plus, Pro) are unchanged.

### 7. Free is open to guests for 30 days (GuestPaused, FreeEnding)

- The 30 days count from the day the page first goes live, once per account (a new page does not restart them).
- After that the page is **paused for guests**: they see the couple's names, the date and "This invitation is
  paused", with no details. The couple and their helpers can still open and change it; nothing is lost.
- The couple sees the days left on Home and gets an email 5 days and 1 day before. Choosing Plus (or Pro) reopens
  the page at once.

### 8. Built for you (BuiltForYou, BuiltForYouPhone, AdminBuilds, the pricing pages)

- A paid add-on on any plan (₹1,499 once is a sample; the owner sets the price with the others in Part 9).
- The couple, signed in, sends names, the occasion, functions with dates, times and places, a few lines, a design
  choice ("Choose for us" allowed) and photos, then pays.
- Our own staff (never an outside company; `CLAUDE.md`) build the page inside the couple's account. Admin gets a
  "Built for you" queue: New, Building, With the couple, Done. Only the assigned staff member can open that
  page, and every opening and change is in the audit log.
- The couple gets an email when it is ready, checks it and asks for changes, then shares the link as usual.

### 9. "Continue where you left off" (SaasHome2, SaasHome2Mobile)

- When a visitor has a page saved on their phone or computer from "Make your page" (Part 4 keeps drafts on the
  device), every website page shows a slim bar: "Your page for Anu & Rahul is saved. Continue where you left off."
  Closing it hides it for that visit. Nothing about the draft is sent to the server for this.

## Approaches considered

- **Face search:** an outside face service (better matching, selfie search, a new monthly bill, faces leave our
  system) or **on the couple's device** (no bill, faces stay with us, tap-a-face only). Owner chose the device.
- **Album storage:** 25 GB (old Pro) or **10 GB** (about 2,000 full-size photos, roughly ₹13 a month per Pro
  page in storage). Owner chose 10 GB.
- **Page links:** `linksmyevent.com/name` or **`name.linksmyevent.com`**. Owner chose the subdomain.
- **Free:** free forever (with the badge) or open for a while then paused. Owner chose **30 days**, free designs
  only, 2 functions. After the 30 days: paused for guests (owner accepted the proposal; the competitor's "10 more
  people can open it" was set aside as harder to explain).
- **Built for you:** included in Pro, its own plan, or **a paid add-on on any plan**. Owner chose the add-on.

## Not doing

Festival pages; photo storage on Free and Plus; selfie search; guest uploads; video; an `app.` address.

## Left to the builder

The face model (a small browser library, checked for size and licence before adding), how resized copies are made
(Cloudflare Images or resizing at upload), the album's data tables, and the exact wording of the consent line.
