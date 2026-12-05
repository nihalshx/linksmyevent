# Linksmyevent: building everything that is left (30 Nov 2026)

The owner approved the designs on the canvas (https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP) on 30 Nov 2026
and asked to build everything that is left, with **payments last**. This file is the build order (the "phase
section") and the plan for every part: what it builds, which canvas boards it follows, and how it is checked.

Each part also gets a step-by-step plan (exact files, tests first) in its own file, written when the part
starts, because it names code that the parts before it create. Part 1's is written now:
`2026-11-30-one-website.md`.

This replaces "Now, in this order" in `docs/status.md` and phases D to H of `2026-11-27-launch-roadmap.md`.
Every feature those phases listed is in a part below, unless the owner dropped it.

## What the owner decided (all on 30 Nov 2026 unless dated)

- **One responsive website.** There is no separate couple app and no `app.linksmyevent.com`. The account lives
  on the website at `linksmyevent.com/account`, with the website's header and footer. A phone app comes later,
  after the growth work.
- **Build what the canvas shows**, at 390 px and 1280 px wide.
- **Admin controls the whole home page**: words, section order, show/hide, photos, videos, stickers, real
  couples, reviews and the offer. Layout, CSS and animations stay in code, so admin can't break the site.
- **Stickers** go only in the hero (around the phone, never over the words), the promise section and
  celebrations. The Quran sticker is used only on Nikah pages.
- **Promise**: "Free to start. Cancel any time. Your page stays as a memory."
- **Try first**: anyone can make a page with a design before signing in. Signing in is asked only to make
  the page live. The plan choice comes after that, and Plus designs carry a small, quiet "Plus" tag.
- **Every design works whatever it shows**: a design with only names and a date still works; one without a
  map or replies simply leaves them out.
- **One offer** set in admin feeds the offer bar, the pop-up (first visit only) and the plans, with a real
  end date. Nothing appears when there is no offer. No fake urgency (India's 2023 dark-pattern rules).
- **Real numbers only**: the rating line, counts and reviews show only what admin enters, and hide when empty.
- **Wordmark**: "links*my*event" in Fraunces, shipped as a drawn SVG (see `CLAUDE.md`).
- **Dropped**: the Business plan, the TV slideshow, the help bubble, the newsletter, gift a plan,
  "show only differences", and personal guest links.
- **Payments are the last building part.** Until then the `beta_unlimited` switch keeps everything open.
  Part 9 adds every plan limit on the server, in one place.
- The owner merges to staging and production once the whole product is complete. Until then all work goes
  to the branch `claude/hopeful-maxwell-5yiqh4`, checked locally and in CI.
- **2–3 Dec 2026** (spec `docs/superpowers/specs/2026-12-03-functions-photos-album-design.md`): a light offer
  bar and light footer; **functions only**, no festivals; Free gets **50 replies**; on every plan a page holds only
  the photos its design has spots for; **Pro** gets a **photo album after the wedding** (10 GB, face search done on
  the couple's own device, tap a face, no selfie search) that the page's own link opens; pages live at
  **`name.linksmyevent.com`** and `app.linksmyevent.com` goes. Also (3 Dec): Free is open to guests for
  **30 days** (free designs, 2 functions), then paused; a paid **Built for you** add-on where our own team makes
  the page; a **"continue where you left off"** bar. Part 8d builds this once the owner approves its designs.

## The order

| Part | What it builds | Canvas boards |
| --- | --- | --- |
| 1 | One website: the account moves to `/account`, website header and footer in the account, wordmark | AppHome, AppHomeDesk, AccountMenu, the other account boards, LogoOptions |
| 2 | Admin controls the website: settings, media library, offer | AdminWebsite, AdminMedia, AdminOffer |
| 3 | The new website: home page, header and menus, offer bar and pop-up, pricing, designs | SaasHome2, SaasHome2Mobile, HeaderStates, OfferPopup(Phone), PricingPage, WebPricingPhone, DesignsGallery(Mobile), WebDesignPage(Phone), NotFound, SignIn(Mobile) |
| 4 | Try first, sign in only to go live | MakePage, MakePagePhone |
| 5 | Page features: page settings, save-the-date, look, stats | AccountSettings(Desk), GuestPassword, GuestAlbum, GuestSimple, AccountSaveDate, GuestSaveDate, LookPicker, PageStats |
| 6 | Sharing and team: own domain, helpers | OwnDomain, AdminDomains, Helpers |
| 7 | More website pages and admin | WebOccasion, WebCity, WebCompare, WebBlog, WebArticle, AdminBlog, WebReviews, WebStory(Phone), WebGuide(Phone), AdminDesigns, AdminSupport, YourData |
| 8 | Grow: studio editor, team, extras | StudioEditor, StudioTeam, AfterDay, GuestThanks, WishesInbox, MusicPicker, ReplyEmails, CopyPage, PageHistory, DownloadAll |
| 8d | Functions only, light bar and footer, photos follow the design, the Pro album, short page links (after the owner approves the designs) | every footer and offer bar, SaasHome2(Mobile), PricingPage, WebPricingPhone, DesignsGallery(Mobile), AppPhotos(Desk), AppMyPage, AlbumBuilder, GuestAlbumPage, GuestAlbumDesk, AfterDay, DownloadAll, MakePage(Phone), AdminWebsite, AdminMedia, GuestPaused, FreeEnding, BuiltForYou(Phone), AdminBuilds |
| 10 | Launch readiness | none |
| 9 | Plans and payments (last) | PlanBilling, AdminPayments, AdminCoupons, the plan parts of PricingPage |

## Part 1 · One website

The account (today's React app) is served at `linksmyevent.com/account`. The site's Worker forwards `/account`
paths to it, and the old app addresses redirect there. Step plan: `2026-11-30-one-website.md`.

1. Reserve every website path that is planned (`make`, `reviews`, `our-story`, `invitation-guide`, `ideas`,
   `celebrations`, `designs`, `compare`, `offers` and others), so no page can take them.
2. Build the account for `/account`. Old links like `app.linksmyevent.com/guests` redirect to
   `linksmyevent.com/account/guests`, and `/signin` and `/signup` go to `/account/signin` and `/account/signup`.
3. Point the API, sign-in and page previews at the website's address.
4. Draw the Fraunces wordmark as an SVG and use it in the site and the account.
5. Put the website's header, the account tabs (Home, Guests, My page, Photos, Share, More) and the footer in
   the account. The sidebar and the bottom tab bar go. Phones get the signed-in menu (AccountMenu).
6. Remove what is left of the Business plan (pricing data, live page limit, types).

**Check:** all tests pass, and every couple e2e passes on `/account`. A new e2e checks the account at 390 px and
1280 px. Old app links land on the same screen.

## Part 2 · Admin controls the website

1. **Settings schema** in `packages/content`: brand, header links, the offer, home sections (each with an id,
   shown or hidden, its words, its photos or video, and stickers where allowed), reviews, real couples, numbers,
   FAQ, and SEO title and description per page. The defaults are today's words, so nothing changes until admin
   edits.
2. **Storage and API.** `site_settings` holds numbered versions (draft and published) and `site_media` holds
   photos, videos and stickers in R2. Admin can save a draft, preview it with a secret link, publish it
   (written to KV `site:published`), and undo to any earlier version. Every publish goes in the audit log.
   Uploads: photos become WebP; stickers are WebP up to 300 KB; videos are MP4 up to 20 MB and 60 s (board AdminMedia), kept in
   R2 with no new paid service (see "Waiting on the owner").
3. **The site reads the settings at the edge.** Pages built from settings (home, pricing and later the
   reviews page) render in the site's Worker from KV and are cached for 60 seconds. Other pages stay static.
   This is how `phase-2-launch.md` 2.16 planned it ("reads published settings from KV at the edge"). A preview
   link renders the draft.
4. **Admin screens**: Website (sections: show/hide, drag to reorder, edit words, pick photos, video and
   stickers; real couples; reviews; FAQ; preview, publish, undo), Media (photos, videos and stickers, with
   upload) and Offer (one offer for the bar, the pop-up and the plans, with a preview of each).

**Check:** on the local stack, change the hero words, hide a section, change a sticker and set an offer.
Preview, publish, see it on the site, undo, and the site is back exactly as before (e2e `admin-website`).

## Part 3 · The new website

Built from Part 2's settings, matching the boards.

1. **Header**: menus for Designs, Plans and Help, the logo shrinking to the mark on scroll, the phone menu, and
   a sticky main button that hides when the section on screen has its own.
2. **Offer bar** with a live countdown, the **pop-up** (first visit only, remembered in the browser; a bottom card
   on phones), and the offer on the plans. All of it is hidden when there is no offer or it has ended.
3. **Hero**: words on the left and one phone on the right, playing the page by itself. The rating line shows only
   when there are real reviews. Stickers sit around the phone, and the circles hold the small icons.
4. **Sections**: strip; designs grid with neat cards (phone and flat card, New badge, heart saved in the
   browser, Céleste's card looping its opening); how it works; what a page includes (the phone scrolls to the part
   you read); numbers counting up (real ones only); quote lines; photos; demo picker (point at a name and the
   phone changes); team video; reviews; real couples; celebrations; promise; pricing; questions; text for search;
   dark footer.
5. **Pages**: pricing (offer, three plans, compare, questions), designs gallery (filters, hearts), design page
   (live demo, sections list), 404, and sign-in in the new look.
6. **Speed and motion**: Lighthouse mobile 95+ performance and 100 SEO on every page (the build fails
   otherwise); all motion off with reduced motion; stickers under 60 KB each; videos load only when near.

**Check:** `check-ui` and Lighthouse budgets pass. Each board matches at 390 px and 1280 px. No sample price
reaches production (the existing guard).

## Part 4 · Try first, sign in only to go live

1. `/account/make?design=<id>` works without an account. It asks the same one-question-per-screen steps as
   setup, keeps the draft in the browser only (nothing stored on our side), and shows the real design in a live
   preview. The preview comes from a public endpoint protected by Turnstile and a rate limit, and stores nothing.
2. "Make it live" asks for sign-in (Google or email code). The draft becomes the account's page, then the plan
   choice follows, with a quiet "Plus" tag on Plus designs.
3. The website's "Use it" and "Start free" buttons start this flow.

**Check:** e2e `try-first`: make a page while signed out, sign in, and the page exists with the same names,
date, functions and design. A Plus design follows the plan lock.

## Part 5 · Page features

Each feature goes into the content schema first, then the renderer, then the account.

1. **Page settings** (AccountSettings): album options (guests can download or not; names on photos), a
   password page (stored hashed; GuestPassword), "Bigger text" for guests (GuestSimple), and "Let Google show my
   page" (off by default).
2. **Save-the-date** (AccountSaveDate, GuestSaveDate): the page starts as a save-the-date (scratch to see the
   date, a photo booth strip). One tap turns it into the full invitation on the same link.
3. **Look** (LookPicker, 2.8): colours, fonts and the opening animation, from what each design allows. This
   needs written permission from GSAP, or the switch to Motion (`05-decisions-and-risks.md`).
4. **Page stats** (PageStats, 2.12): views, visitors, where they came from (WhatsApp, Instagram, direct) and
   the reply rate, using Workers Analytics Engine. No personal data is stored: visitors are counted with a hash
   salted each day.

**Check:** renderer tests for each setting. The template checker still passes on Simple and Céleste. Pages stay
within 1 MB (premium 2 MB). e2e `page-settings` covers the password, bigger text and save-the-date switch.

## Part 6 · Sharing and team

1. **Own domain** (OwnDomain, 2.10): Cloudflare for SaaS custom hostnames. The couple follows step-by-step guides
   (GoDaddy, Hostinger, Namecheap) with the exact record to add. Status updates live, an email arrives when the
   domain is active, and KV `host:` routes it. Admin gets Domains (status, re-check, remove).
2. **Helpers** (Helpers, 2.11): invite by email as an editor or a viewer; accept; remove. Viewers see replies
   but can't change anything.

**Check:** an automated test that a viewer can't write on any API route. A real domain goes live with HTTPS
on staging once the owner merges.

## Part 7 · More website pages and admin

1. **Occasion pages** and the first 10 **city pages** (WebOccasion, WebCity), with genuinely local content
   (`06-seo-performance.md`), plus the **comparison** page `/vs/printed-cards`.
2. **Blog** "Ideas" (WebBlog, WebArticle) at `/ideas`, with a simple article editor in admin (AdminBlog).
   Articles are stored in D1, rendered at the edge and listed in the sitemap.
3. **Reviews page** (real reviews from settings), **Our story** (the line draws itself; the owner's words) and
   the **Invitation guide** (Save as PDF through the print menu).
4. **Admin designs** (AdminDesigns): which sections each design shows, and the New badge with an end date.
5. **Support inbox** (AdminSupport, 2.15): the contact form (Turnstile) goes to the inbox, and replies go out by
   email through Resend.
6. **Your data** (YourData, 2.18): download everything (JSON, CSV and a photo ZIP made in the background by a
   Queue) or delete the account (R2 photos deleted, replies anonymised), with a clear confirmation.

**Check:** speed and SEO budgets on every new page. A deletion test proves nothing of the account is left except
anonymised counts.

## Part 8 · Grow

1. **Studio visual editor** (StudioEditor, 3.5): a theme override (CSS variables plus a small JSON) on top of a
   design version. The checker runs on save, and the change is reviewed and published like an upload.
2. **Animation picker** in the editor (3.6), on the same GSAP or Motion condition as Part 5.
3. **Design team accounts** (StudioTeam, 3.7): invite only, with the roles designer and lead reviewer.
4. **Thank-you page after the day** (AfterDay, GuestThanks, 3.8).
5. **Wishes** (WishesInbox, 3.10): guests write a short wish (Turnstile), and the couple chooses which ones show.
6. **Music** (MusicPicker, 3.11): the couple uploads a song or picks from a licensed set. Guests tap "Play our
   song"; it never plays by itself.
7. **Reply emails, copy a page, page history, download all photos** (ReplyEmails, CopyPage, PageHistory,
   DownloadAll, 3.12). The ZIP reuses Part 7's background job.

**Check:** a designer changes a design's look and publishes it with no code. Guest pages stay within their
weight budget with music and wishes on.

## Part 8d · Functions, photos, the Pro album and short links (3 Dec 2026)

The owner approved the designs on 3 Dec 2026. Spec: `docs/superpowers/specs/2026-12-03-functions-photos-album-design.md`.
Three step plans: A `2026-12-03-look-functions-links.md` (steps 1, 2, 4, 7, 10; **done 3 Dec 2026**); B
`2026-12-03-photo-spots-free-built.md`: photo spots, Free's 30 days and Built for you (steps 3, 8, 9; **done 3 Dec
2026**); C the Pro album and face search (steps 5, 6).

1. **Look**: the light offer bar and the light footer (full and compact) on the website and in the account, with
   the drawn logo and wordmark. `site_settings` still holds the words.
2. **Functions only**: remove the `festive` occasion, its labels and suggestions, festival words in the website's
   defaults, festival stickers and the "Festive" designs filter; update `CLAUDE.md` ("What we are building" and
   the do-not-build list).
3. **Photo spots**: designs declare their photo spots (manifest + template checker); the content keeps photos per
   spot; the API refuses more than the design has; switching designs keeps extras hidden; Photos tab
   (AppPhotos, AppPhotosDesk), My page count, design cards and design pages show the number.
4. **Free gets 50 replies** (server limit, with the friendly upgrade message; Part 9's `beta_unlimited` switch
   still applies until payments).
5. **Pro album**: tables and R2 storage for album photos by section, a 10 GB counter, upload and resized copies,
   Publish album after the wedding date (the page link opens the album; switch back), guests' album page
   (GuestAlbumPage, GuestAlbumDesk) with favourites, download all (couple's switch) and share; AfterDay offers it;
   DownloadAll becomes the album download.
6. **Face search**: on the couple's device during upload (a small browser face model, size and licence checked
   first), store face groups only, the consent line, hide a face, delete with the album; guests tap a face.
7. **Links**: page links become `name.linksmyevent.com` everywhere (emails, share sheet, QR, admin);
   `linksmyevent.com/name` forwards there; remove `app.linksmyevent.com` (staging and production) and its docs.
8. **Free is open for 30 days** (GuestPaused, FreeEnding): counted from first going live, once per account; then
   the guest page shows the paused screen while the couple and helpers keep full access; Home shows the days left;
   reminder emails 5 days and 1 day before; choosing a plan reopens it. Free keeps free designs and 2 functions.
9. **Built for you** (BuiltForYou, BuiltForYouPhone, AdminBuilds, pricing): the request form (signed in), a
   `build_requests` table, the admin queue (New, Building, With the couple, Done), staff access limited to the
   assigned person and audited, ready and change emails. The payment step joins Part 9.
10. **Continue where you left off**: the bar on website pages when a draft is saved on the device.

**Check:** a Free page pauses for guests on day 31 and reopens when a plan is chosen; only the assigned staff
member can open a Built-for-you page and the audit log shows it; a Free page refuses the 51st reply; a design with 6 spots refuses a 7th photo and keeps extras when
switching; a Pro album over 10 GB refuses uploads; publishing the album makes the page link open it and switching
back restores the page; face search finds a person in the e2e sample set and nothing about faces reaches logs or
other accounts; guest pages stay within their weight budget.

## Part 9 · Plans and payments (last)

1. **Plans and limits in one place** (2.1; done 3 Dec 2026, plan `2026-12-03-plan-limits.md`, except that
   Built for you is paid at checkout, which joins step 2): Free, Plus and Pro with the owner's real prices. Every limit is checked
   on the server: live pages, replies (Free 50), Free's 30 days open, Plus designs, own domain, password page,
   helpers, photo spots, the Pro album (10 GB), music. Each limit has a test. The Built-for-you add-on is paid
   for at checkout like a plan.
   Steps 2 to 5 have a step plan: `2026-12-03-payments.md`.
2. **Razorpay checkout, yearly** (2.2): hosted checkout, webhooks, GST invoices. The admin offer and **coupons**
   (AdminCoupons, 3.13) apply at checkout.
3. **Monthly plans with auto-renew** (2.3).
4. **Plan and billing** (PlanBilling): when a plan ends the page goes to memory mode (2.4). Admin gets
   **Payments** (refund, extend, free months; AdminPayments, 2.5).
5. Turn `beta_unlimited` off on staging and pay for real once, end to end.

**Check:** limit tests for every action. Webhook replay is safe (the same event twice changes nothing).
Invoices are correct. A refund from admin works.

## Part 10 · Launch readiness

1. **Security leftovers** from the review of 3 Dec 2026 (done that day: taken-down pages stay down, design files
   served sandboxed, no query values in logs, the helper ZIP check, staff restore, JSON-LD, page passwords of 6+,
   own domains that never go live removed after 7 days). Still to do:
   - ~~a password page must also guard replies, wishes, photos (`/_m`), the song, the calendar file and the
     album~~ (done 3 Dec 2026: the page server checks the password cookie on each, and the API takes replies and
     wishes for a password page only from the page server);
   - ~~refuse design uploads whose SVGs carry script, and keep design files apart from the address the account
     lives on~~ (done 3 Dec 2026: an SVG with script stops the upload; live samples (`/_demo`) run boxed in, as
     a stranger to the address, and a design's own files were already served that way);
   - ~~the helper invite email: no free text from the inviter, and words that say a helper sees every page of
     the account~~ (done 3 Dec 2026: it names the sender by their sign-in address only);
   - ~~the 2-step wrong-code counter (two tries at once can count as one)~~ (done 3 Dec 2026: counted in the
     database before the code is looked at; migration `0023_staff_code_fails`);
   - small things from the review of the Pro album (3 Dec 2026). Done the same day: album photo addresses close
     when Pro ends; a couple no longer on Pro can still switch the album and faces off; face pictures are kept
     5 minutes, and only on the guest's phone; two devices sending one photo's faces at once count them once; guests'
     ZIP files are limited to 6 a minute; on the guest album "Go to" works while a filter is on, Select says when
     it stops at 20, and the picked-person chips are 44 px; the privacy policy names the album, face search and
     that deleted things can stay in backups for up to 30 days. a page edit saved while album photos are
     being removed is kept. Checked: helpers who can only look cannot open the album screens at all. Left as it
     is: a person's small face picture stays when the photo it was cut from is deleted but they are in others
     (a new picture can only be cut in the couple's browser);
   - small things noted while building Part 8d. Done 3 Dec 2026: `app` is in the page server's list of other
     Workers; `linksmyevent.com/<name>` forwards only when the page server knows the page (otherwise the website's
     own "not found" page); the old link shape in `HowItWorks.astro` and `guide.ts`; the Free reply limit holds
     when two replies arrive at once; Built-for-you requests are in the "Your data" file (`built-for-you.json`).
     the continue bar leaves out a second name left from another kind of function. Saved website settings that
     still name old limits: staging checked 5 Dec 2026 (none saved, so the website shows the words in code);
     production is looked at on launch day, before the first publish;
   - from the review of plan B: ~~two change notes sent in the same second can lose one~~ (done 3 Dec 2026).
     Left as they are: after a failed save the last photo spot can look taken for up to 10 minutes (it frees
     itself); a paused Free page's photos stay on phones that already opened them;
   - ~~a second review of what the first did not read~~ (done 3 Dec 2026: the account and admin apps, the backup
     script, `packages/sheets`, dependency advisories, the workflows). Fixed the same day: the admin website's
     way in to the API could pass as the page server and skip a page's password (it now uses its own name and
     never hands on the page server's routes); the guest-list reader refuses files that are too big; the zip
     library is on its fixed version; the sign-in email no longer rides to Sentry in a screen address; the
     deploy job gives the Cloudflare token only to the steps that deploy. The nightly backup no longer holds who is signed in or
     waiting sign-in codes, and a production deploy stops when admin is not behind Cloudflare Access. GitHub Actions
     are pinned to exact commits (5 Dec 2026). The live headers were checked on staging on 5 Dec 2026: the website, account, admin, API and a guest page
     all send HSTS, nosniff and a framing rule; the account, admin and guest pages send a CSP; staging is
     noindex. Checked again on production after its deploy.
     Advisories left are in tools used only while building.
   Also the SEO launch list in `docs/06-seo-performance.md` ("Research, December 2026"): IndexNow is built (5 Dec
   2026); Search Console, Bing and Cloudflare's AI-bot settings are the owner's launch-day steps
   (`docs/07-launch.md` section O).
2. **Deploy the branch to staging**: database migrations, the `lme-exports-staging` queue (it does not exist yet),
   secrets (`pnpm preflight` stops the deploy when one is missing), designs uploaded and approved in admin.
3. **Full runs on staging**: every e2e, a load test of event pages and replies, speed and SEO checks, payment once.
   Done 4 to 5 Dec 2026: the signed-in runs, payments paid for real in test mode, the load test (600 page loads
   and 38 replies, nothing lost, the reply limit holding) and Lighthouse (website 97 to 100, a guest page 99);
   results in `docs/status.md` (phase D).
4. **Clean Cloudflare** (staging's `app.` address and `_domainconnect` removed 3 Dec 2026; the rest waits for
   the production deploy): remove the `app.linksmyevent.com` and `app.staging.linksmyevent.com` addresses and DNS
   records (with Part 8d step 7; ask the owner first), the coming-soon Worker and its routes at launch, and the
   leftover `_domainconnect` record.
5. **Legal pages** reviewed by a lawyer; the licence for the phone photos; real prices, reviews and numbers in
   admin.
6. **Production**: create `lme-exports`, set secrets, migrate, deploy, upload designs, remove the coming-soon
   page. The owner merges to staging and production.

## What is left, in order (3 Dec 2026)

| Phase | What | Plan |
| --- | --- | --- |
| A (done 3 Dec 2026) | Part 8d: light bar and footer, functions only, Free 50 replies, short page links, continue bar | `2026-12-03-look-functions-links.md` |
| B (done 3 Dec 2026) | Part 8d: photos follow the design, Free open 30 days, Built for you | `2026-12-03-photo-spots-free-built.md` |
| C (done 3 Dec 2026) | Part 8d: the Pro album and face search | `2026-12-03-pro-album-faces.md` |
| D | Part 10 steps 1–4: security leftovers, staging deploy, full runs, Cloudflare clean-up | written when C is done |
| E | Part 9: plans, limits and payments (needs real prices, Razorpay KYC and GSTIN) | written when D is done |
| F | Part 10 steps 5–6: legal, real words and numbers, production launch | `docs/07-launch.md` |

## Waiting on the owner

| Needed for | What |
| --- | --- |
| Part 2 | Videos: the plan keeps them in our own storage (MP4, up to 20 MB and 60 s), so there is no new bill. Say if you would rather pay for Cloudflare Stream. |
| Part 3 | Real reviews, couples and numbers, entered in admin (until then those parts stay hidden). The sign-up hand pattern (canvas board "Sign-up hand"). |
| Part 5 and 8 | Written permission from GSAP for the animation pickers, or the switch to Motion (free, MIT licence). |
| Part 7 | The words for "Our story". |
| Part 8 | Songs with a licence for the music picker. |
| Part 9 | Real prices; Razorpay KYC and GSTIN. |
| Part 10 | Lawyer review of the legal pages; licence for the phone photos. |

## How each part is built and checked

- At the start of a part, its step plan is written (`docs/superpowers/plans/`); tasks are done tests-first, in
  order, and each task ends with a commit.
- When a part ends: `pnpm -r typecheck`, `pnpm test`, the part's e2e and the couple e2e pass. Its boards are
  compared at 390 px and 1280 px. `docs/status.md` and the phase files are updated, and the branch is pushed.
- The golden rules in `CLAUDE.md` apply to every task: phone first, plain words, limits on the server, the speed
  budgets, reduced motion, and no guest names or phone numbers in logs.
