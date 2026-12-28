# 04 · Design system and screens

Approved design canvas (new look, 27 Nov 2026): https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP — pages **Website**, **Couple app**, **Guest pages**. Spec: `docs/superpowers/specs/2026-11-27-new-look-design.md`. Light theme only.

## Tokens

The marketing site carries these in `apps/site/src/styles/global.css`; `packages/ui/tokens.css` (couple app and admin) moves to them in phase B of the launch roadmap.

```css
:root {
  --font-sans: 'Inter Tight', system-ui, sans-serif;
  --font-accent: 'Cormorant Garamond', Georgia, serif; /* inside wedding templates only */

  --ink: #231815;
  --muted: #5F534D;
  --primary: #C2410C;
  --primary-hover: #A93A0A;
  --accent: #FF8A3D;
  --peach: #FCE6CC;
  --sky: #D7ECF0;
  --mint: #DDF0E3;
  --lilac: #EAE2FA;
  --section: #FFF1E6;
  --mint-section: #F4F9F5;
  --surface: #FBF8F5;
  --surface-2: #F4EEE9;
  --line: #F0E6DF;
  --white: #FFFFFF;

  --radius-pill: 999px;   /* buttons, chips */
  --radius-card: 24px;    /* 22–30 px */
  --shadow-float: 0 18px 40px rgba(35,24,21,.12);
}
```

Status pills: coming `#DDF0E3`/`#1F5A37`, waiting `#FFF0D1`/`#7A4A00`, not coming `#F7E3E3`/`#8A2B2B`.

Wordmark (owner, 30 Nov 2026): the name next to the logo mark is "links*my*event" in Fraunces semibold (600), letter-spacing −0.02em, cocoa `#5A2A10`, with "my" in orange italic `#E04500`; on dark backgrounds white with "my" in `#FFC58F`. It is drawn once and shipped as an SVG for the header and footer (the favicon stays the mark alone), so pages do not download Fraunces. Options compared on the canvas board "The name next to the logo".

Type scale: 13 / 15 / 17 / 20 / 28 / 40 / 58 / 82 px. Headings weight 500, letter-spacing −0.04 to −0.045em. Body 15–19 px, line-height 1.55–1.6.

## Components (`packages/ui`)

All values come from `packages/ui/tokens.css` (one source for the site, the couple app and admin); `packages/ui/base.css` holds the shared pieces:

Button — pills: primary (orange), dark (ink), secondary (warm grey), white, WhatsApp green, ghost, danger; 52 px tall, `btn-sm` 44 px, `btn-lg` 56 px · Input, Select, Textarea with the label above (52 px, 18 px corners) · Switch (52 × 32 track inside a 44 px tap area, green when on) · Chip / filter pill (44 px, ink when picked) · Card (white, 24 px corners; `card-warn` amber, `card-lilac`, `card-mint`) · Status pill (Coming, Waiting, Not coming, Maybe, Live, Draft) · Empty state · Toast (ink pill) · Sheet (bottom sheet with a grab handle on phones, dialog on computers) · Logo (the hand-drawn "me" mark plus the Fraunces wordmark as one SVG, `Logo({ size, label })`).

The Free badge ("Made with linksmyevent", owner, 27 Dec 2026): a white pill with the moving orange ring, the logo mark that waves and the drawn name; 56 px tall floating over a guest page, 66 px at its end. Still with less motion. Only `packages/renderer/src/badge.ts` draws it.

App-only pieces (`apps/app`, the account at `/account`): the website's header (logo with the drawn name, the website's links on computers, the account's initial, a menu on phones), the account bar (six tab pills; on computers also the page's badge and "View my page") and the website's footer · Sign-in frame with the dotted hand and two real phones (computers only download the phone picture) · Home link card, reply tiles, reminder card, function rows, "Finish your page" list · Guest rows with soft initials and the floating "Add guest" · Section rows (drag, tinted tile with a count, status, switch) · Three-column editor on computers (sections, form, live preview) · The steps for making a page (`.make-*`: the step list with dots on wide computers, "Step 1 of 3" above one card per step, Back and Next).

Motion in the app UI (not templates): fade-and-rise on screen load, the hand and phones floating on sign-in, the logo drawing itself on "Your page is ready", confetti. Always off with reduced motion.

Checks: `e2e/lib/look.mjs` runs inside the couple and admin end-to-end flows on every screen (font, button colour and shape, 44 px touch targets, sideways scroll, "beta" wording, text contrast, nothing moving with reduced motion). Approved boards for every app screen: `docs/design/canvas/`.

## Screens

Designed = on the canvas now. To design = Claude Code builds from these rules and the nearest designed screen, then the owner reviews.

### Marketing site (`apps/site`)

Built in Part 3 (1–2 Dec 2026) from the round 3 boards (SaasHome2, SaasHome2Mobile, HeaderStates, OfferPopup,
PricingPage, DesignsGallery, WebDesignPage, NotFound). Every section's title and line come from admin's website
settings (golden rule 10); layout, CSS and motion stay in code.

| Screen or part | What it does | Status |
| --- | --- | --- |
| Header | Logo and drawn name, menus Designs / Plans (with the live offer's countdown) / Help, Celebrations, Sign in, Start free. The name folds into the mark after 40 px of scroll. Phone menu with everything. Escape closes and returns focus. | Built |
| Offer bar, pop-up, plans strip | Only while `liveOffer` returns one, each by its own switch. Countdown to the end; everything disappears the moment it ends, prices fall back. The pop-up opens once per visitor. The pop-up shows the year's price with the offer ("₹399" struck, "₹319 a year", "Paid once, for the whole year"); no price a month, plans are sold by the year only (owner, 14 Dec 2026). | Built |
| Free pop-up (owner, 6 Dec 2026) | `WelcomePopup.astro`. Admin picks in Website → Pop-up which pop-up a new visitor sees once: Free to start (the default), The offer, or none. The free one shows no price: a picture (a design's cover, or a library photo), a "Free to start" pill, big line, words, up to 4 lines with a tick, one button to "Make your page" and "Not now". No small print (owner, 6 Dec 2026). Words come from `site_settings.popup`. | Built |
| Hero phone design (owner, 6 Dec 2026) | The phone at the top of the home page starts on the design's opening (the invitation a guest taps), then the cover, functions, reply and photos, and loops. Admin picks the design in Website → Designs and top line (`site_settings.heroDesign`; null plays Céleste). A design with no pictures on the website yet keeps Céleste. | Built |
| Offer bar look (3 Dec 2026) | Light blush-peach `#FDE8D7 → #FCE4E1 → #F9E1EA`, a small orange flower, the name in `#A93A0A`, the line in `#5F534D`, the countdown in a white pill. No dark brown. |
| Footer (3 Dec 2026) | Light peach `#FFF1E6` with a scalloped top edge, the drawn logo and wordmark, orange column headings. Full (line, two buttons, columns, email) on the home page, Reviews, Our story and the Invitation guide; compact (logo, six links, © line) on every other website page and in the account. `Base.astro` prop `footer`. |
| Continue bar (3 Dec 2026) | A slim `#FFF1E6` bar under the header on every website page when "Make your page" has a page saved on this device (`localStorage['lme.make']`): "Your page for Anu & Rahul is saved. Continue where you left off" → `/account/make`. Closing hides it for the visit. Nothing is sent to the server; names are set as text, never HTML. |
| Hero | Rating line from verified reviews only (hidden without), couples number only when admin enters one; headline with three pearls and function icons; one phone playing Céleste's real sample page, in pictures of it (16 s, still with reduced motion); up to 8 stickers in fixed slots (6 on phones). | Built |
| Strip | The real designs' covers drifting (paused on hover, still with reduced motion), then the "every page includes" band. | Built |
| Design cards (`DesignTile`) | Same card on home, gallery and design pages: phone + flat card, New, heart (saved in this browser, shared across pages), name, quiet Plus tag, one line, "Shows …". Céleste loops its envelope. | Built |
| How it works | Three steps; on computers the list and picture hold still while steps scroll (IntersectionObserver); plain list on phones and with reduced motion. | Built |
| What your page includes | Removed for good (owner, 15 Dec 2026). | Removed |
| Numbers | Removed for good (owner, 16 Dec 2026). Its big faint "me" mark now sits behind the design team section (an orange gradient with dark words since 20 Dec 2026, no longer brown). | Removed |
| Team (the quote, the photos and Try it live were removed for good; owner, 15 Dec 2026) | Team: admin's video, muted, plays only on screen, pause button, never by itself with reduced motion. | Built |
| Reviews, real couples (celebrations and the promise were removed for good; owner, 15 Dec 2026) | Verified reviews only; couples only with written permission and three or more; stickers only around the hero phone (fixed slots, never over words). | Built |
| Occasion and city pages (WebOccasion, WebCity) | Breadcrumb, promise, a real design in a phone, features (occasion) or the city's timeline and tips, the real designs, three steps, questions, one last button. Built ahead of time, no scripts. | Built (Part 7) |
| Website or printed cards (WebCompare) | The honest table, the advice and the QR card. | Built (Part 7) |
| Ideas (WebBlog, WebArticle) | Topic chips, article cards; an article with its date, read time, cover, a "Try it" box and "More ideas". Empty: "New ideas are on their way." (noindex). | Built (Part 7) |
| Reviews page (WebReviews) | Rating and star bars (also as a table), occasion chips filtering with CSS alone, cards with "Occasion · City · Month" and "Verified couple". Empty: noindex. | Built (Part 7) |
| Our story (WebStory) | The owner's line and parts (empty parts hidden), a line that draws itself with CSS scroll timelines, real numbers only. | Built (Part 7) |
| Invitation guide (WebGuide) | On this page, checklist, when to send what, wording with Copy, real designs with their demos, mistakes, "Save as PDF" (print). | Built (Part 7) |
| Admin Blog (AdminBlog) | List with Published/Draft, editor with a Markdown toolbar, Google title and description counters, cover picture, preview, publish. | Built (Part 7) |
| Pricing, questions, words for search | Plans with the offer applied; questions as an accordion; a quiet search section. | Built |
| Designs gallery | Filters by occasion, plan (Free/Plus) and Saved; they read and write `?occasion=` and `?tier=`, and the page applies them on load. | Built |
| A design's page | Arrows and screen buttons step through its opening, cover, functions, reply and photos, each a picture of its real sample page (owner, 5 Dec 2026: never a drawing); Save; Try it live loads the real design; real couples' videos (the home page's, once three or more can show; owner, 5 Dec 2026). | Built |
| Legal pages, contact, 404 | Plain pages; the 404 is noindex with ways back. | Built |
| Contact form (board AdminSupport, website side) | "Write to us": name, email, What it’s about (Help with my page / Ideas and feedback / Report a page / Something else; `?topic=` chooses one), message, then the person check once someone starts writing. Sends without leaving the page; without JavaScript it posts and comes back with `?sent=1` or a short error code the page explains in its own words. The three "Email us" cards stay below. | Built (Part 7) |

Rules for the website: phones show only the page, with no clock, battery or camera cut-out over it (owner, 28 Dec 2026); stickers only in the hero (`Stickers.astro` slots), cut from our own designs unless admin
picks uploaded ones (`packages/content/src/design-stickers.ts`, `apps/site/scripts/design-stickers.mjs`); real numbers
only; every moving thing stands still with reduced motion (checked: no running animations on `/`); no sideways
scroll at 320 and 375 px; Lighthouse mobile 95+ and SEO 100 on `/`, `/pricing`, `/templates`, `/templates/celeste`
with the home page under 512 KB.

### Couple app (`apps/app`) — phone first
| Screen | Status |
| --- | --- |
| Sign in (Google, email code) | Built (new look) |
| Email code entry | Built (new look) |
| Make a page, signed in or not (`/make`, design first, owner 4 Dec 2026; boards MakePage, MakePagePhone): **Design** ("Pick a design": what it's for as chips, the designs with their names on them, colours), **Names** ("Whose wedding is it?": first name, second name for two people; for an anniversary also "Which year did you marry? (optional)", with "Please check the year you married." or "The year you married can’t be after the celebration."), **When** (date, time, place, Google Maps link). The real page beside it on computers, "See my page" on phones. "Use it" on a design's page (`/make?design=`, or an older `/signup?design=` link kept through sign-in) starts on Names. Functions are not asked: the page starts with the main one, and more are added in My page → Functions | Built (2 Dec 2026; design first 4 Dec 2026) |
| After sign-in: "Choose your link" (`/make/link`), "Ready to go live" (`/make/go-live`; the plan choice for a locked premium design), then "Your page is ready" (`/make/ready`: confetti, the link to copy, Share on WhatsApp, See my page, Go to Home, a quick feedback card) | Built (new look) |
| Change my link name (More → Change my link name, or Home → Change link; `/more/link`): the same live check and suggestions; on a live page it says "Your old link will still bring guests to your page": the old link forwards to the new one and stays reserved for the couple (three old names at most) | Built (4 Dec 2026; old links kept 5 Dec 2026) |
| The old step-by-step setup (`/setup`: what, names, functions, link, design; board AppSetup) | Retired 4 Dec 2026: `/setup/ready` opens `/make/ready`, `/setup/link` opens `/more/link`, every other `/setup` address opens Home, which sends someone without a page to `/make` |
| Home (link, replies, remind, to-do) | Built (phone + computer) |
| Guests (filters, search, status, groups) | Built (phone + computer); Add many and Download in the header (30 Nov 2026) |
| Add / edit guest | Built (sheet, with a group) |
| Add many (from a file or contacts: choose, which column is which, check and add) | Built (30 Nov 2026) |
| Headcount for the caterer (per function and food; WhatsApp or Save as PDF) | Built (30 Nov 2026) |
| One page, one link (owner, 26 Dec 2026): a couple never sees another page or a way to make one. "Make my page" on the website opens theirs, a design picked there opens on it to try, and a page made before signing in asks "You already have your page" (`/make/live`). Only someone who also helps with a relative's page sees "Pages you can open" in More, and "Make your own page" until they have one | Built (26 Dec 2026) |
| My page (owner, 26 Dec 2026: "arranging must not open things"): the design; **Change my page**, one row for each part with what is in it now, and a tap only opens it; "You can also add" (questions, live stream, links); **Order of your page** → "Change the order"; Make it yours (colours and fonts, music, settings, link name, history). Computers show the page beside it | Built (26 Dec 2026) |
| Order of your page (`/page/arrange`): every part top to bottom with up and down arrows (or drag) and a show switch. Saved at once; nothing here opens anything; "Done" goes back | Built (26 Dec 2026) |
| One part (`/page/story` and the others): "‹ My page", its show switch, its words, Save. Leaving with unsaved words asks first | Built (26 Dec 2026) |
| Change design (My page → Change design, or Home → Change design; `/page?design=1`): tap a design to see your own page in it, with its colours ("Back to designs", "Use this design"; "Keep this design" when nothing changed). On a live page "Use this design" also puts it live ("… is on your page now. Guests see it within a minute."). A locked premium design shows the Plus notice instead. Phones: the page fills the sheet and the button stays at the bottom; computers: choices beside the page | Built (5 Dec 2026) |
| Home link card: the link, Live pill, Share on WhatsApp, Copy, QR card link, then "Design <name>" with Change design and Change link (editors) | Built (5 Dec 2026) |
| Edit a section (form per section type) | Designed for Cover; others follow the same pattern |
| Functions list + add/edit function (My page → Functions; each with its own time, place and Google Maps link) | Built |
| Photos (boards AppPhotos, AppPhotosDesk): "Your design, {name}, has room for {n} photos.", one tile per spot (Cover, Story, Gallery 1…), "{n} of {m} photos added", "Write your story first", and "{n} photos are kept, not shown. They come back if you pick a design with more room." Design cards say "{n} photos" | Built (3 Dec 2026) |
| Photos arrange themselves (owner, 26 Dec 2026): "Add photos" takes many at once and each goes to the free place it fits best; what has no room is said. Each tile has the shape the design gives it. Tap one: move and zoom it in a frame of exactly that shape, "Put it in another place" (swap), "Change photo", "Remove" | Built (26 Dec 2026) |
| Free's days on Home (board FreeEnding): "Open to guests for {n} more days", "Keep it open: choose Plus", "What guests will see", "We email you 5 days and 1 day before."; paused: "Your page is paused for guests", "Open it again: choose Plus"; guests see "This invitation is paused" (board GuestPaused) | Built (3 Dec 2026) |
| Built for you (boards BuiltForYou, BuiltForYouPhone; More → Built for you, `/more/built-for-you`, open before the first page): the three steps, "Send us your details" (occasion, names, main date, functions as text, a few lines, design or "Choose for us"), "Send to our team" (paying joins in Part 9); then "Thank you. We have your details." with "Add your photos" and "Change what we sent"; "Your page is ready to check" with "Look at my page" and "Ask for changes" | Built (3 Dec 2026) |
| A team member building a page: only My page and Photos, a note "You are building this page for a couple…", no publish button | Built (3 Dec 2026) |
| Share & QR | Built (new look) |
| Page settings (photo album, password, Easy mode, Google; boards AccountSettings, AccountSettingsDesk) | Built (2 Dec 2026) |
| Save-the-date (board AccountSaveDate) | Built (2 Dec 2026) |
| After the day (board AfterDay; on Home once the main day has passed on a live page): "Congratulations! Your {wedding} was on {date}", "Turn your page into a thank-you page?" beside a small phone showing the real thank-you page of their design, "Switch to thank-you page" / "Keep it as it is" (hides it on this phone); when on, "Your page is now a thank-you page." with "Switch back"; below, the new wishes and "Add your favourite photos" | Built (2 Dec 2026) |
| Wishes (board WishesInbox; More → Wishes, `/wishes`): "Show wishes on my page", chips New / Shown / Hidden with counts, each wish with "Show it" and "Hide"; helpers who only see replies get the list without buttons | Built (2 Dec 2026) |
| Emails about replies (board ReplyEmails; More → Emails about replies, `/more/emails`, owner): "Sent to {email}", Every reply / Once a day / No emails, "Also send to {helper}", an example email, "Names stay in your account. The email shows counts only.", Save | Built (2 Dec 2026) |
| Page history (board PageHistory; My page → Page history, `/page/history`): each publish with its time and what changed; "What guests see now", "See it" (a preview), "Go back to this" | Built (2 Dec 2026) |
| Download all photos (board DownloadAll; a card on Photos): "{n} photos, in full size…", "Email me the link", "On its way to {email}. The link works for 7 days.", then "Download ({size})" | Built (2 Dec 2026) |
| Music (board MusicPicker; My page → Music, `/page/music`): "Play button on my page", "Your own song" (MP3, up to 10 MB) and the library songs with a Listen player, the licence note, Save | Built (2 Dec 2026) |
| Colours, fonts and opening (board LookPicker; the opening shows only for designs with more than one) | Built (2 Dec 2026) |
| Page stats (board PageStats) | Built (2 Dec 2026) |
| Helpers and Join (board Helpers; viewers see Home, Guests, Share, More without editing buttons) | Built (2 Dec 2026) |
| Help (More → Help): "Write to us", topic chips and a message; it says which page it's about and where the reply goes | Built (2 Dec 2026) |
| Your data (board YourData; More → Your data): Download everything (what's in it, "Prepare my download", "We're preparing it…", then "Download (ready until …)") and Delete my account (a sheet: "Delete everything?", type “delete”, "Keep my account"; helpers are warned). Afterwards the website's home says "Your account is deleted." | Built (2 Dec 2026) |
| Admin Domains (board AdminDomains) | Built (2 Dec 2026) |
| Plan & billing | Part 9 |

### Event page templates (`templates/`)
On 29 Nov 2026 the owner removed the eleven earlier designs to start fresh with their own (the old ones are
in git history, before commit "chore(templates): remove the eleven designs"). New pages start on
**Midnight Lace**, the one free design (owner, 26 Dec 2026, when Simple was removed; `FREE_DESIGN` in
`packages/content`). The starter kit in `packages/template-kit/template` is only for the design team and tests:
never publish it. New designs go in `templates/<id>/`; the shared sections in `packages/template-kit/family/` are
there to reuse (`pnpm template:family`). Free or premium is chosen in admin (Designs), not in code, and
any design can be either, whatever it weighs (owner, 5 Dec 2026: no size limit). Couples and visitors see premium designs as
**Plus** (the website's word): on the Free plan the app shows a lock and "<Name> is a Plus design" with "See
plans" and "Use a free design", and the server refuses to publish one. The owner's notes for each design and what was
changed to build it: `docs/design/templates/<id>.md`.

| Template | Made for | Tier | Status |
| --- | --- | --- | --- |
| Midnight Lace (`midnight-lace`): navy envelope, lace-framed cards; Midnight and silver | wedding, engagement, anniversary | free | Built (owner's kit, 26 Dec 2026) |
| Céleste (`celeste`): envelope and silk curtains, lace frames, swans; Powder blue | wedding, engagement, anniversary | premium | Built (owner's design, 29 Nov 2026) |

### Studio (`apps/studio`)
| Screen | Status |
| --- | --- |
| Template upload + checks + sample-data preview + details | Built in admin → Designs (30 Nov 2026): Upload a design, Review |
| Visual editor (layers, canvas, Design/Animate/Content) | Designed (build in phase 3 / 4) |
| Templates list, review queue, animation library, team | To design |

### Admin (`apps/admin`)
| Screen | Status |
| --- | --- |
| Overview (new look, 15 Dec 2026; canvas page "Admin and design studio"): a plain greeting, "Needs you today" (reports, messages, Built for you, designs to review, notes, each with how long the oldest has waited), the 30-day money chart with this month, all time, paid back and sales (only for roles that see payments), plans right now (one bar: Free and Plus; Free pages pausing this week), from joining to paying, latest payments, new people, and "Is everything working?". The menu is in groups (Needs you, Couples, Money, Website, Team); every screen has a search and a health chip on top; Designs, Payments and People start with a summary row. | Built |
| Website settings (logo, brand colour, featured templates order, homepage sections, announcement, preview/publish/undo) | Designed |
| Users, user detail, events, templates, moderation, payments, domains, support, settings, team & roles, audit log | To design (same style as overview: table + filters + detail drawer) |
| Designs (board AdminDesigns): each design's "Shows:" line (worked out from a full sample page) and a "New until" date with Clear | Built (2 Dec 2026) |
| Studio visual editor (board StudioEditor; Designs → Edit the look): parts on the left, the real page in the middle (Phone, Tablet, Computer; the chosen part outlined), Look (Colours: Background, Words, Accent, Lines; Font; Size; Space around; Line up) and Animation (when switched on) on the right; Undo, Save and check ("N of 10 checks passed"), Send for review | Built (2 Dec 2026) |
| Design team (board StudioTeam; People → Design team, super admin): Person, Role, Status, Change role (Designer / Lead reviewer / Remove from the team), Cancel invite; "Invite a designer" with Work email and the two role cards; /join accepts an invite | Built (2 Dec 2026) |
| Built for you (board AdminBuilds): Couple, Paid, Status (New, Building, With the couple, Done), Building it, Due; the request with "What they sent", "Changes they asked for", "Start building it", "Open their page", "Ready: email the couple to check it", "Done" | Built (3 Dec 2026) |
| Support (board AdminSupport): Open / Waiting / Done tabs with counts, the message with who, page and source, "Open their page", "Send reply" (by email), "Mark done" / "Open again"; a count on the menu | Built (2 Dec 2026) |
