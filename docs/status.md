# Where we are (read this after CLAUDE.md)

Updated 27 Dec 2026. The owner sets the order of work; this page records it so no session forgets it.

**Fifth kit: five more designs (owner, 29 Dec 2026).** The owner uploaded three zips with five kits. Each is built as
a premium design, with the kit's stylesheet and movement code kept almost word for word (names prefixed), its opening
film copied as it is, and its own couple photos on the sample page:

- **Peony Cake** (`peony-cake`, `pk-`): a dark velvet scrapbook; flower-covered doors open in a film; cakes on lace,
  a cake whose tiers settle with the scroll, painted flowers that sway (WebGL, plain pictures without it).
- **The Ring Box** (`the-ring-box`, `rx-`): for engagements first; a velvet box opens on silk; a gold leaf heart to
  rub away for the date, a locket with two photos, a flower beside each function, a diamond-band countdown. The kit's
  three flower rows repeat in a cycle, so no flower lies over words when there are four or more functions.
- **Garden Gate** (`garden-gate`, `gg-`): watercolour gates swing open; goldfinches cross the page and draw the
  trail between functions. Two colour sets, Bluebell and Fern, as the kit has.
- **Orchard Lights** (`orchard-lights`, `ol-`): past a lantern and through the blossom to a party table; lanterns on
  a string count down; the orchard turns from day to night at the end. Two colour sets, Orchard and Plum.
- **Ink and Petal** (`ink-and-petal`, `ip-`): an ink couple waltz and the ink turns to poppies; drawings that draw
  themselves. Two colour sets, Petal and Ink.

Notes for each are in `docs/design/templates/<id>.md`. In all five: the closing line is left out (no content field),
the reply is the platform's form in the kit's dress, photos open in the platform's viewer, and calendar buttons are
the platform's calendar files. All five are on the website and in the account, with pictures, films and share
pictures, and the Deploy workflow publishes them on staging as premium. **Not checked:** real phones and Safari.

**Staging is open to people with the link (owner, 31 Dec 2026).** The owner wants friends to try it, so
Cloudflare Access no longer stands in front of `staging.linksmyevent.com` (the Access application "Linksmyevent
staging" now covers `admin.staging.linksmyevent.com` only; the admin panel and its test door are unchanged). To
keep the copy out of Google, every answer from staging carries `X-Robots-Tag: noindex, nofollow`: the site Worker
adds it when `NOINDEX = "1"` (staging only, `apps/site/worker/noindex.ts`), and `scripts/staging-noindex.mjs`
adds it to the built `_headers` for the ready-made files. Still true on staging: the person check uses
Cloudflare's always-pass test key, payments use Razorpay's test key, and `beta_unlimited` is on. **To close it
again:** add `staging.linksmyevent.com` back to that Access application.

**Ninth kit: two more designs (owner, 30 Dec 2026).** Both premium, built like Silver Locket, each with its own
couple photos on the sample page and two colour sets:

- **Painted Lotus** (`painted-lotus`, `lo-`): a lotus bud opens at sunrise in a silent film; a painted scene stays
  still behind every part while the page scrolls over it; lace heart, porcelain plate, calendar page, gold frame
  painted in with a brush stroke, a dove with a letter; the lotus closes and two swans meet at the end. Dawn and Pond.
- **White Curtains** (`white-curtains`, `wj-`; the kit's "jasmine version"): sheer curtains open in a silent film
  onto a misty garden with falling jasmine; photo in an arched window whose curtains open; plaster medallions for
  the functions; the curtains close again at the end. Garden and Mist.

The website and the account list 37 designs. **Not checked:** real phones and Safari.

**Eighth kit: five more designs (owner, 29 Dec 2026).** Five more zips, built the same way, all premium, each with
its own couple photos on the sample page:

- **Silk Peacocks** (`silk-peacocks`, `sp-`): a tied silk bundle falls open in a film; needles sew two peacocks and an
  embroidery for each function.
- **Paper Palace** (`paper-palace`, `pp-`): a paper crane flies to a palace of layered paper; each function is a lit
  paper room; the reply leaves as a paper boat.
- **The Garden Walk** (`the-garden-walk`, `gw-`): a bud opens in a film; scrolling walks through wisteria and birch
  arches; each function fills the screen; the reply rises as a lantern.
- **Silver Locket** (`silver-locket`, `sv-`): a silver locket opens on brown satin and lace butterflies fly out; two
  photos in its hearts (the cover photo and the first other album photo: there is no `coverPhotos` field). Two
  colour sets, Rose and Silver.
- **Velvet Hour** (`velvet-hour`, `vh-`): a velvet curtain lifts onto silk; a photo machine prints four photos; a
  record counts the days. Two colour sets, Velvet and Noir.

**Opening music.** The films of Silk Peacocks, Paper Palace and The Garden Walk have a sound track, and their kits
show Sound and Skip buttons. Both are kept: the music starts only after the guest's tap and the Sound button turns
it off. The couple has no switch for it. A design's own "reply sent" scene may now run up to 8 s before the
platform's thank-you scene (`thanksWait`, was 5 s), so Paper Palace's boat and The Garden Walk's lantern finish.
The website and the account listed 35 designs after these. **Not checked:** real phones and Safari, and the music by ear.

**Balloon Post, and birthdays open (owner's kit, 29 Dec 2026).** The owner uploaded `Balloon Post.zip`: a child's
birthday design (a teddy in a hot-air balloon rises through candy clouds in a film; the balloon travels with the
scroll; kites count down; the reply is an airmail letter). Built as `templates/balloon-post/` (`bp-`), premium, for
birthdays only, with one name; notes in `docs/design/templates/balloon-post.md`. It is the 30th design.

The owner's rule was "birthdays are hidden until they have designs", so birthdays are open again for new pages:
`OPEN_OCCASIONS` includes `birthday`, and a new birthday page starts on Balloon Post. So that a child's design is
never drawn for a wedding (or a wedding design for a birthday), the account now offers only the designs made for the
page's celebration (`designsFor`), choosing another celebration swaps a design not made for it, and a design picked
on the website brings its own celebration with it ("Use it" on Balloon Post makes a birthday page with one name).
"Leave a wish" says the family reads the wishes on a birthday page. Journey: `e2e/birthday.mjs`.

**Open for the owner:** (1) Balloon Post is premium like every new design, so a Free birthday page cannot go live on
it; admin can make it free. (2) The website has no birthday landing page (`/birthday-invitation-link` still opens
the designs) and its words speak of weddings. (3) The birthday sample page is thin: one function, no story. (4)
There is no field for the child's age.

**Sixth kit: four more designs (owner, 29 Dec 2026).** Four more zips, built the same way, all premium, each with
its own couple photos on the sample page:

- **Sakura Drive** (`sakura-drive`, `sd-`): cherry blossom on a windscreen, swept away by the wipers (the kit has no
  opening film: the opening is drawn in the page); a yellow car drives one road with the scroll, past every part.
  The kit's horn sound is left out; the car still hops and throws petals when tapped.
- **Wisteria Court** (`wisteria-court`, `wc-`): pink drapes part in a film, a garden paints itself in, two swans
  meet. Two colour sets, Rose and Sage. The kit's second, painted opening is not built.
- **Willow River** (`willow-river`, `wr-`): a curtain of willow that follows the finger parts in a film onto a river
  in oils; scenes paint themselves in and ripple (WebGL, plain paintings without it).
- **Moonrise** (`moonrise`, `mr-`): a lotus opens in a film and its sparks become the moon; the sky turns from
  sunset to night to dawn with the scroll. Two colour sets, Moonrise and Emerald.

Notes for each are in `docs/design/templates/<id>.md`. The website and the account listed 29 designs after these. **Not checked:**
real phones and Safari.

**Staging publishes what the project holds (owner, 29 Dec 2026: "publish everything as premium, don't worry about
that").** The Deploy workflow now runs `packages/template-kit/src/staging-sync.ts` on staging only: a design in
`templates/` that staging has never seen is checked, uploaded and published at its own tier (the API's next 10-minute
tick rewrites the website's list, `site:designs`), and the songs in `library/songs/` are added to the song library.
A new version of a design staging already has still goes through admin. Production stays by hand. **Songs:** one
instrumental is in the library ("Jasmine at dusk", made with the owner's ElevenLabs account); five more could not be
made because that account ran out of credits.

**A design's sample page shows its own kit's couple (owner, 29 Dec 2026).** The owner's kits come with couple photos
(people who don't exist), and the sample pages showed our one shared sample couple instead. A design listed in
`workers/render/src/demo-photos.json` now shows its kit's photos on its sample page ("Try it live", the website's
pictures and films); `node workers/render/scripts/demo-photos.mjs <design> <folder> cover=… story=… album=…` adds one
(files in `workers/render/public/_demo/m/`). The owner sent the kit zips again (29 Dec 2026) and every one was checked. **Twelve designs show their own kit's
couple:** Kingfisher Courtyard, Kavad Nights, Kesar Mahal, Raj Bagh, Thirumanam, Shikara Lake, Riviera Garden, Jacaranda
House, Candlelit Garden, Photo Booth, Blue Florence and Pearl (one photo, used in every place). **Eight keep the shared
sample couple, because their kits hold no couple photo:** Peony, Nacre and Midnight Lace (their kit photos are blurred
placeholders with no people), Ruby (its couple is part of the design's art), Bordeaux, Calla and Rosé Swan (none in the
kit), and Céleste (no zip was sent). The photos are kept in the project at 1600 px
(`workers/render/public/_demo/m/`).

**Fourth kit: Kingfisher Courtyard (owner, 29 Dec 2026).** The owner uploaded `kingfisher-courtyard.zip` (and its
originals): a painted Kerala courtyard with a film of carved doors opening and kingfishers that fly through the page.
Built as the 20th design, premium, in `templates/kingfisher-courtyard/`; notes in
`docs/design/templates/kingfisher-courtyard.md`. The kit's stylesheet and movement code are kept almost word for word
(names prefixed `kc-`). Its movement runs on GSAP's scroll and path plugins, so `packages/motion` gained
`@linksmyevent/motion/scroll` (built to `/_lme/motion-scroll.js`): only a design that imports it downloads it, and the
page's import map lists it (its hash in the page's security header changed with it). Listed on the website and in the
account; website pictures, film and share picture made from the real page.

**Making a page: Couple, Details, Extras, Publish (owner, 28 Dec 2026).** The owner compared a competitor's
builder and asked for ours to be as easy to follow, with music in it. The signed-out steps in
`apps/app/src/routes/make` are now Design, Couple, Details, Extras, Publish (`MAKE_STEPS` in `lib/draft.ts`): "Step 2 of
5" with a meter, the steps by name as pills with a tick when done, a "Saved" mark, each step a few titled cards, and a
bottom bar with Back, Preview and "Next: <step>". Only the names and the day are needed. **Extras** (all optional): a
line under the names (`cover.tagline`), the other functions as chips, and Music: our library songs with a play button
each, or "No music" (their own song is still uploaded in the account's Music screen). **Publish**: "Everything needed is
filled in" or what is left with a way to it, and "Your page link", made from their names, with Change and a live check.
The draft contract (`packages/content/src/make-draft.ts`) gained `tagline`, `song` (library only) and `slug`; the API
gained `GET /v1/public/make/songs` and `GET /v1/public/make/link/:slug`, and `from-draft` gives the link asked for when it
is free (then "Choose your link" is not asked again after sign-in) and drops a song no longer in the library. The two names are asked as "Bride's name" and "Groom's name" (owner, 29 Dec 2026; "first name, second name is not
good"), here and in the page editor. The library is filled in Admin → Media (kind Song); songs need a licence
(owner's item). This replaces "the three steps in a bar (Design, Names, The day)" below.

**The home headline ends in three pearls (owner, 27 Dec 2026).** They replace the orange oval with three dots, which looked
like a page still loading (two linked rings were tried and refused). `apps/site/src/components/home/Pearls.astro`: the
pearl is the Pearl design's own; they roll in, touch, and a soft light passes over them. Never a loop of bouncing dots.

**Every design says thank you; a badge people see (owner, 27 Dec 2026).**
- **Thank-you scenes**: each of the 19 designs has `thank-you.liquid` + `thank-you.css`, made from its own pictures, fonts
  and colours. They show after a reply or a wish (with the guest's name) and at the top of the page after the day.
  Nothing else in the designs changed, so the films and still pictures only had their version number raised.
  How to write one: `docs/03-template-spec.md`, "The thank-you scene".
- **Badge**: Free pages carry a large moving "Made with linksmyevent" (floating after the opening, and at the end), also on
  the save-the-date, the thank-you page, the paused page, "Try it live" and the previews. Plus pages have none, and the
  account's preview now shows it only on Free. One file: `packages/renderer/src/badge.ts`.

**One account, one page, one link; My page and Photos redesigned (owner, 26 Dec 2026).**
- Couples never make, copy or switch pages: they change the design, names and dates of the one they have. The server
  refuses a second page (`one_page`). Older accounts with several keep them, reached from More → "Pages you can open".
- **My page** is one list where a tap only opens a part; arranging is its own screen (`/page/arrange`).
- **Photos** arrange themselves into the design's places, by shape; tapping one moves, zooms, swaps or changes it.
  Designs say the shape of their places in `photoSpots.shapes` (width ÷ height). Every design got them with a patch version
  and no change to its look, so the films and still pictures only had their version number raised.
- Journeys: `pnpm e2e:one-page`, `pnpm e2e:photo-spots`.
- On staging since 27 Dec 2026, with all 18 updated designs published (Céleste 1.4.1 has the owner's film).

**Céleste 1.4.0 opens with the owner's film (26 Dec 2026).** The envelope lifts, the curtains part, and the film's last
picture is the cover, with the names inside its swan oval. Notes in `docs/design/templates/celeste.md`. Staging's
saved website settings use the new stickers since version 15.

**The home page's stickers are cut from our own designs (owner, 26 Dec 2026).** Since 28 Dec 2026 (owner's
picks): a calla lily, two sky lanterns, white blossoms, golden jasmine, a lotus and two swans sit around the phone; the
hummingbird, gramophone, butterfly, candle and letter left the page and can still be picked in admin; the headline's three circles show a haldi pot, music and a heart. The list is
`packages/content/src/design-stickers.ts` (`art_…` ids beside uploaded `med_…` ones), the pictures come from
`apps/site/scripts/design-stickers.mjs`, and admin → Website → the top section picks among them. Saved settings
that name older stickers keep them until someone publishes a new choice. Staging's saved settings name the owner's
new seven since version 17 (28 Dec 2026).

**The openings play wherever a design is shown (owner, 26 Dec 2026: "the opening animations are not seen
everywhere").** The website used to show still pictures only, and the account's preview skipped the opening.
- **Films of the real designs.** `cd apps/site && node scripts/design-films.mjs <page server> <design id>…` records
  the real page (closed, a tap, the opening, the names, a glide down) into `public/designs/films/<id>.mp4` and
  `<id>-360.mp4`, with the version in `src/content/design-films.json`. The page server can be the local one
  (`node e2e/with-stack.mjs sleep 14000`, then `http://localhost:8788`). It refuses a film whose opening was skipped.
  **Film a design again whenever its version changes, before pushing to main**: the site test
  `design-films.test.ts` fails otherwise, like the still pictures.
- **Where they play:** the home hero, the home row, every design card, the design page's phone and the account's design
  cards. One player (`@linksmyevent/ui/films`): only on screen, at most 3 at once on phones and 7 on computers,
  never with less motion, data saver or 2G (the still picture stays).
- `worker/film.ts` sends films in parts; without that iPhones play nothing.
- **Tap to open.** On a design page, tapping the phone loads the real page and opens it (the sample is
  boxed in, so the website asks it with a `lme:open` message; `workers/render/runtime/page.ts` answers). The hero phone goes to its
  design's page.
- **Account preview:** picking a design starts on its opening; editing goes straight to the page. "Play the opening" and
  "Skip the opening" sit under the preview. It is the renderer's `opening` option; no design file was changed.

**Simple is gone; Midnight Lace is the free design (owner, 26 Dec 2026).** The website, the account and new
databases no longer have the Simple design. Midnight Lace is the only free one: a new page starts on it, "Go live
free with…" uses it, and a preview falls back to it (`FREE_DESIGN`). The starter kit in
`packages/template-kit/template` stays as the design team's kit and a test design; it is never published.
**Birthdays, baby showers and other functions are hidden** until the owner gives designs for them: new pages are
for weddings, engagements and anniversaries (`OPEN_OCCASIONS` in `packages/content`; the server refuses the others).
Pages already made keep working. To bring one back: add it to `OPEN_OCCASIONS`, give a design that occasion, and
restore its website page, filter and footer link (`HIDDEN_PAGES` in `apps/site/worker/route.ts`).

**Design team section is orange (owner, 20 Dec 2026).** The home page's design team section is no longer dark
brown: an orange gradient (`#FFC27A → #FF9A3D → #F2701D`) with dark words, the video in a white frame, the three
lines with 01, 02, 03 chips, and soft shapes behind (light, two rings, dots on computers, the faint "me" mark). The
owner asked for no phones and no design pictures there, and nothing on top of the video. Built in
`apps/site/src/components/home/Team.astro`; the home boards on the canvas show it. 

**Blog (Ideas list) has its new look (owner approved, 20 Dec 2026).** The website's own colours and real pictures:
three phones with real designs beside the heading, the newest guide as one wide card, then every guide as a card.
A guide shows admin's cover photo, or a real design screen in a phone chosen by its topic
(`apps/site/src/lib/blog-pictures.ts`, `components/ShotPhone.astro`). Boards WebBlog and WebBlogPhone. The
owner rejected pastel colours, and palettes that are not the website's (green and gold, navy), for these pages.
**Reviews page: words only, no pictures (owner, 20 Dec 2026). Built.** The rating sits in a soft card beside the
heading, the first review admin listed is one big card, and the rest are cards with the couple's initials and
"See their page" as a link when they shared one. No phones, photos or design pictures on this page (the UI check
`reviews-page` fails if one appears). Boards WebReviews and WebReviewsPhone.

**Real phone photos only (owner, 23 Dec 2026).** Wherever the website shows a design in a phone, it uses the owner's
real phone photos (`RealPhone`), never a phone frame drawn in code. The blog list and the invitation guide had drawn
frames for a few days; `ShotPhone` now wraps `RealPhone` + `DesignShot`, and their checks fail without a real phone
photo. The same goes for canvas boards.

**Opening films (owner's kit "Wedding templates", 25 Dec 2026).** Ten finished designs came as a kit: Nacre,
Rose Swan, Ruby, Blue Florence, Pearl, Peony, Bordeaux, Calla (each opens with a film), Midnight Lace and Photo
Booth (code only). Owner: keep each look and animation exactly; the opening film matters most. A design may now
carry a film (`.mp4`): it is kept in file storage at `tpl/<id>@<version>/<path>` and served in parts by the page
server. All ten are built, pass the ten design checks and are published on staging as premium (26 Dec 2026): Rosé Swan
1.1.0, Nacre 1.0.1, Pearl 1.0.1 (its Bismillah is fixed design, owner: "this template is for Muslims"), and Ruby,
Blue Florence, Peony, Bordeaux, Calla, Midnight Lace, Photo Booth 1.0.0. Each design's notes
(`docs/design/templates/<id>.md`) list where it differs from the kit and why. All are on the website's designs
page; the home page shows the first three unless admin picks others (eight cards took it past its weight budget).
Owner's answers (26 Dec 2026): the designs stay as drawn and the couple gets switches in Functions, for designs
whose manifest lists them in `options`: "Show a live Google map" (`settings.liveMap`, off as it comes; Blue
Florence 1.0.1, Nacre 1.0.2, Ruby, Peony, Bordeaux, Midnight Lace, Photo Booth 1.0.1) and "Show the design's dress
colours" (`settings.dressColours`, on as it comes; Peony, Bordeaux, Midnight Lace). Calla's story block stays.
The switches were seen working in the account on staging; a real Google map inside the frames was not seen (this
workspace cannot reach Google). Order when a design's version changes: upload it to staging and retake its website
pictures (`scripts/design-shots.mjs`) BEFORE pushing the version to main, or the site test stops the deploy. The kit is not in the
repository (77 MB); films go into a design as web copies (`ffmpeg -crf 21 -preset slow`, same picture size).

**Second kit: five more designs (owner, built 25 Dec 2026).** Riviera Garden, Raj Bagh, Candlelit Garden (1.0.2),
Thirumanam and Kesar Mahal, the others 1.0.0: same rule (look, animations and opening film unchanged), each checked a
second time by a fresh reviewer against the kit and the owner's screen recording, published on staging as premium and
listed on the website and in the account. Raj Bagh is one walk through a palace: the page stays still and its halls
pass sideways, so `design-shots.mjs` reaches its parts by their links. What came out of the second checks:
design zips may be up to 20 MB (30 MB unzipped), because two films in one design need it; and a page reloaded halfway
down must end its opening on the cover, so a design sets `history.scrollRestoration = 'manual'` and scrolls to the top
while the opening covers the page (fixed in Céleste, Midnight Lace and Candlelit Garden too). Not checked anywhere:
real iPhones and Safari, a real Google map in the frames, a real song.

**Third kit: Jacaranda House, Shikara Lake, Kavad Nights (owner, 25 Dec 2026).** Done: built, checked twice against the kit, published on staging (1.0.0, premium), and listed on the website and in the account. The kit's closing line ("Your boat will be waiting.") is left out until the owner decides on a "Closing line" box; it needs a new content field.
- **Home page shows the new designs** (26 Dec 2026): the moving row shows every design (admin's ticked ones first) and the cards nine (`HOME_DESIGNS_DEFAULT`), newest near the front. Their pictures wait until the visitor gets near (`apps/site/src/lib/later.ts`), and a card's opening plays once scrolling stops.

**Shared page fixes found on the way.** On the save-the-date page, long names stay on the screen and photos keep their shape. In the photo viewer, a tapped photo stands whole above the buttons. Two tests now open both in every design.

**No live Google map (owner, 28 Dec 2026: "drop it").** There is no Google Maps key and there will be none. The
account no longer offers "Show a live Google map", the go-live check no longer asks for the key, and every page
shows its design's own map and a directions button that opens Google Maps. The designs keep their dormant live-map
markup (nothing is drawn without a key), so no design had to change. What follows is the earlier note.

**No Google Maps key anywhere (found 26 Dec 2026, owner's item).** `MAPS_EMBED_KEY` is empty in
`workers/render/wrangler.toml` for dev, staging and production, so the `maps_embed` filter returns nothing and no
design draws a live map (Rosé Swan, Céleste, Simple, Pearl and Calla included, and the couple's "Show a live Google
map" switch). The owner makes a Google Maps Embed API key (free), restricted by website to
`*.linksmyevent.com/*` and `linksmyevent.com/*`; it then goes into the staging and production vars (it is not a
secret: every guest's browser sees it in the map's address, the restriction is what protects it). Until then the
frames are verified for layout only. This workspace may now reach Google's map hosts.

**Home page scroll on computers: slow frames (found 26 Dec 2026, open).** The `smooth-computer` page check
(`apps/site/scripts/check-ui.mjs`, not in CI) now really scrolls the page; before, the site's smooth scrolling made
its scripted scroll sit at the top. It finds 50 to 80 ms frames while the design strip and the design cards pass,
with three cards as with eight, and no long task: paint cost in headless Chrome without a graphics card. Not yet
looked at on a real computer. `smooth-phone` passes. The first-visit pop-up opens only when the visitor has not
scrolled for half a second, and loads its pictures then, so it never stutters a scroll.

**Demo couple and website pictures (owner's pictures, 24 Dec 2026).** The designs' sample pages show a generated demo couple (not real people): `workers/render/public/_demo/m/med_sample0001`–`0006` (cover, story, four gallery photos). After changing them, retake the design pictures with `scripts/design-shots.mjs`. On staging, the six guides have cover pictures and the design team section has the designers picture, all uploaded in admin → Photos, videos and stickers; they must be uploaded again on production. The first-visit pop-up shows a live card (owner, 25 Dec 2026): one of the real phone photos with Céleste, whose envelope opens by itself, on computers and phones; it shows when admin → Website → Pop-up → Picture is "A design’s cover". A picked picture replaces it (computers only). The phone-in-a-garden picture stays in the library, unused. No stickers were supplied yet.

**Invitation guide has its new look (owner approved, 22 Dec 2026). Built.** Same words, the website's own colours.
"On this page" is a numbered card beside the heading; each of the five parts opens with a big number and one short
line; the checklist, "When to send what", the wording examples and the mistakes are cards; the closing box is soft
peach, no longer dark brown. Only "Choose a style" has pictures: the real designs in the real phone photos (`ShotPhone`). Save as
PDF and the Copy buttons work as before. Boards WebGuide and WebGuidePhone.

**Our story page: words only, no pictures (owner, 20 Dec 2026). Built.** The owner's line sits in a quote card
beside the heading, signed "Nihal N, Founder, Linksmyevent" (the signature is in `apps/site/src/content/site.ts`;
the line comes from the website settings and the card stays hidden until it is written). Each part of the story is
one large card with a big number, joined by the line that draws itself. Numbers in one band; a peach closing.
Boards WebStory and WebStoryPhone. The UI check `story-page` fails if a picture appears.

**Design canvas, four pages (owner, 20 Dec 2026).** Website, Your account, Admin and design studio, Guest pages.
"Account: more screens" and the couple extras from "Grow" now sit under Your account; the design studio boards sit
under Admin. The old Make-your-page boards, the old admin Payments board and the own-domain and album boards are
gone. In `docs/04-design-system.md` and older notes, a canvas page called "Admin" is now "Admin and design studio".

**No own domains (owner, 20 Dec 2026). Do not bring them back.** A page lives only on its Linksmyevent link.
Removed from the code, the database and every screen: "Your own domain" in the account (My page), admin "Own
domains", the `domains` table (migration `0028_no_own_domains`), the Cloudflare for SaaS client, the 10-minute
check, the "is live" email, the page server's zone-wide route `*/*` and its `host:` lookup, `CF_SAAS_TOKEN`,
`CF_ZONE_ID`, `DOMAIN_TARGET` and `DOMAIN_CAP`, and the words on pricing, terms and the pricing share image. Plus
now reads: every function, unlimited replies, every design, a password page, no badge, 1 helper. Nothing to set up
at Cloudflare for it before launch. Older notes below that mention own domains are history.

**No Pro plan (owner, 20 Dec 2026). Do not bring it back.** The plans are Free and Plus (₹399 a year, 1 live
page, 1 helper). Removed from the code, the database and every screen: the Pro plan and its price, the photo album
after the day with face search (account screens, guests' album page, its API routes, ZIP downloads, the 90-day
delete and its emails), going up from Plus to Pro with unused days taken off, the switch "Pro plan closed", "What
Pro stores" on the admin overview, the Pro column on pricing, the Pro percentage of an offer and Pro on coupons.
Migration `0027_no_pro` drops `album_photos`, `album_faces`, `album_face_photos` and the album columns, and turns
anything that still says Pro into Plus (staging only had such rows). A page saved with album switches still reads:
the switches are dropped. The page's own Photos section (`content.album`), "Download all photos" and the thank-you
page are not part of this and stay. Older notes below that mention Pro or the photo album are history.

**Seven home page sections removed for good (owner, 15 and 16 Dec 2026).** "Everything your guests need, on one
page" (`includes`), the orange numbers section "What if no one had to call…" (`numbers`), the big sentence "Made
for families." (`quote`), "From haldi to reception" (`photos`), "Open any design, the way your guests will"
(`demo`), "Not a wedding? Every celebration is welcome." (`celebrations`) and "Our promise: Free to start. Cancel
any time." (`promise`) are gone from `SECTION_IDS`, the website, the admin Website editor and the checks. Saved
settings that still name them resolve without them (`resolveSiteSettings`). Stickers now go only around the hero
phone. The big faint "me" mark that sat in the numbers section is now behind the design team section (orange since 20 Dec 2026)
(owner, 16 Dec 2026). "Couples who made a page" (`stats.couples`, used by the hero and Our story) is now typed
under "Top of the page" in admin Website. The home page is: hero, strip, designs, how it works, design team,
reviews, real couples, plans, questions, text for search. Do not bring them back.

**Leftovers closed (20 Dec 2026).** More shows the plan beside the name. The Make flow's top button says
"Preview". Plan and billing says until which day a Free page is open (checked by `e2e:plan` with the limits on).
The home page weight stopped flipping in CI: the hero design's card and strip tile now ask for the same picture
size as the hero phone (`heroShotSizes` in `apps/site/src/content/design-shots.ts`), so the browser loads one file,
not two. The seed gives each design version's report its own id, so `pnpm dev:data` no longer stops after a design
moves to a new version. `check-report.json` files are local only: run `pnpm template:check templates/<id>/` after a
version change, or the local studio shows "Not on file".

**Make your page, new look (owner approved 18 Dec 2026; canvas section "Make your page, redesigned").** Built in
`apps/app/src/routes/make`. The three steps show by name in a bar (Design, Names, The day). On phones the step is
the screen itself with no card; occasions and designs swipe sideways and the designs are big cards; the main button
stays at the bottom and says what comes next (`nextLabel` in `lib/draft.ts`). Step 2 shows "Your page so far" on
phones; step 3 ends with a short summary. On computers the live preview keeps its place, with a tag and a line. The
owner rejected the redesigns of the home page and of a design's own page: leave those two pages as they are.

**Design canvas tidied (owner, 17 Dec 2026).** Six pages now: Website, Your account, Launch, Admin, Grow, Guest
pages. The newer boards took the place of the ones they replaced, under the old file names so links between boards
still work (the "New plans", "Admin: new look" and "Your account: new look" pages are gone). 33 boards were removed:
the old-plan copies, the old account look, and the two "pick one" boards for the hand and the logo. 110 boards remain.

**Your account, new look (owner, 17 Dec 2026; canvas page "Your account").** Built in
`apps/app`. Tabs: all six fit on a phone, each with its picture (`AccountBar`). Home: one "Your next step" card
(`lib/steps.ts`: `pageSteps`, `nextStep`, `homeTitle`), then the link card with a small phone (`MiniPhone`), then
replies as three coloured boxes that open Guests with that filter. Guests: "Add guest" is the first big button (it no
longer floats), new replies have "Add all", a yellow "Remind on WhatsApp" card, the reply boxes are the filters, and a
waiting guest with a number has "Remind" on their own row. My page: "See my page", the design card, "What guests see"
with Shown or Hidden under each switch, and six tiles under "Make it yours" (colours and fonts, music, page settings,
link name, page history). Share: link, WhatsApp message, QR card. More: five named groups; page settings,
colours and fonts and link name moved to My page. Plan and billing: Free shows a yellow card with the days left and a bar (`freeDaysUsed`), plan cards have a big price and ticks, Plus is outlined, the code is a row. On wide
screens My page keeps the live preview beside the list. The old test failures are fixed (20 Dec 2026): `couple-flow`, `page-settings` and `studio-look` pass.

**A shared link shows the design's own picture (owner, 28 Dec 2026).** With no cover photo of the couple's, the
preview had no picture at all. Each design now has one, made to be opened: "You're invited" and a "Tap to open"
button beside a small scene made of the design's own art pieces on the design's own colour, composed by
hand for each design so it makes sense (sky lanterns float, bells hang on cords, the boat sits on water). Never the
design's opening or cover (owner: "don't put any front face"), and no names. The pieces are chosen per design in
`workers/render/scripts/og-images.mjs` (`ART`), which writes `workers/render/public/_og/<design>.jpg` and
`src/og-designs.json`; it needs no servers. A couple's own cover photo still comes first. The words under it read
"You're invited. <day>, <city>. Open the invitation for the functions, the way there and to reply." Not seen in a
real WhatsApp chat.

**The QR card is designed (owner, 28 Dec 2026: "very blank").** Share → QR card is a framed card: round dots, soft
corner eyes, a small heart in the middle, the names, the day and the link. "Download image" is the whole card
(1200 × 1680) and the PDF matches it (`apps/app/src/lib/qr.ts`). The code uses error correction Q so the heart never
stops a scan; read back with a decoder on screen, at 110 px, from the picture and from the PDF. Not tried with a
real phone camera.

**"What's inside" says how many photos (owner, 28 Dec 2026).** Each design's page starts that list with its own
count, from `photos` in `apps/site/src/content/templates.ts` (`photosLine`): "Room for 8 of your photos".

**Wishes and Page stats open from Guests (owner, 28 Dec 2026).** The "From your guests" group left More: both are
tiles on the Guests screen, under the add buttons, and Wishes shows how many are new. Page stats also answers at
`/guests/stats`, so the Guests tab stays lit.

**A Plus couple can turn the badge off (owner, 28 Dec 2026).** It is on until they do: More → Page settings →
Linksmyevent badge (`settings.badge` in the content, `badgeOn()`). The server refuses the switch on Free
(`plan_needed`), and the page server shows the badge on Free whatever the content says. Pricing says "You can turn
the badge off".

**The badge stands only at the end of a live page; admin picks its look (owner, 28 Dec 2026).** It no longer floats
over the design, and a page being tried (the website's "Try it live", the make-a-page preview, the account's
preview) shows none. Three looks (`packages/renderer/src/badge.ts`): `simple` (a small white pill),
`quiet` (one soft line, the start: owner's choice) and `bold` (the large moving pill). Admin → Website → Logo, colour and badge chooses the one
on Free pages (`brand.badge` in the website settings; the page server reads it from KV). Plus pages always carry the
quiet line, so pricing now says "Only a small credit line" where it said "No badge".

**"Try it live" asks little (owner, 28 Dec 2026).** The sample shows every function but takes a reply for the main
day only (name, coming or not), with no food, note or extra questions and one question in "Good to know"
(`fewQuestions` in `workers/render/src/demo.ts`). Admin's review links still show the full sample.

**Showcase pictures start at each part's own top (28 Dec 2026).** They used to leave 56 px for the phone's clock, which
is gone, so each picture began with a sliver of the part above. Thirumanam's and Kesar Mahal's long-page pictures were
mostly an empty green stretch (their functions stand in a scene that stays): they are now their first parts, one
under the other. All 19 designs were photographed again.

**No emails about replies (owner, 28 Dec 2026: "I don't want that function").** The choice in More, its screen
(`/more/emails`), the email on each reply, the 8 pm summary and the `reply_emails` table (migration
`0030_no_reply_emails`) are gone. A reply is saved and shows in Guests and on Home; nothing is emailed. The 8 pm
tick now only looks after Free's 14 days. The privacy page says so.

**The account's small phones show the page itself (owner, 28 Dec 2026: "why is that very basic").** Home, My page,
the "page so far" card and the after-the-day offer used a drawn box with the names. They are now the owner's phone
photo with the real page inside, drawn by the renderer (`MiniPhone`, `PageMiniPhone`; the same request as the big
preview). The after-the-day offer shows the real thank-you page of the couple's design. People who can only look,
and the moment before the page arrives, get the names in the design's colours.

**Admin, new look (owner, 15 Dec 2026; canvas page "Admin and design studio").** Built for the shell and four
screens; task #182:

- The menu is in groups (Needs you, Couples, Money, Website, Team; `navGroups` in `apps/admin/src/lib/overview.ts`),
  and every screen has a search on top (a receipt number opens Payments, a page link Pages, anything else People)
  and a health chip.
- Overview opens with "Needs you today" (reports, messages, Built for you, designs to review, notes, each with how
  long the oldest has waited), then money, plans right now (Free and Plus) and from joining to paying.
  The numbers come from `overviewExtras` in `packages/db/src/admin-queries.ts`.
- Designs, Payments and People start with a summary row. Designs shows how many live pages use each design
  (`livePages`), Payments has `GET /v1/admin/payments/summary`, People shows each person's plan and filters by it
  (`/v1/admin/users?plan=`).
- Reports, Support, Built for you, Pages, Offers, Coupons, Blog, Photos and videos, and Team start with a summary
  too (`apps/admin/src/lib/summaries.ts`; Pages reads `pages` from the overview). Domains and Notes from couples
  already had one. Website (the editor) and the audit log keep their layout.
- Not built: face searches and emails sent today (nothing records them yet).
- Check: `pnpm e2e:admin-look`.

**Plans changed (owner, 14 Dec 2026).** On `main` and on staging:

- Free is open to guests for **14 days** (it was 30): `FREE_OPEN_DAYS` in `packages/content/src/limits.ts`.
- Paid plans are sold **by the year only**. The website shows one price a year (no Monthly switch), the monthly
  plan ids are empty everywhere and `pnpm preflight` warns if one is set. The monthly code in the API and the
  account stays, switched off, for the people on staging who have a monthly plan.
- ~~Admin can close Pro with a switch~~: gone with the Pro plan (owner, 20 Dec 2026).
- **Plus is ₹399 a year** (it was ₹4,000) and has room for **1 live page** (it was 3): `PLAN_PRICES` in
  `packages/content/src/prices.ts`, `PLUS.livePages` in `limits.ts`. An account that already has more live pages than its plan allows keeps them
  live; it cannot put another one live.
- The owner also said (same day): do not use the Cloudflare connection, it is now another account. Staging
  deploys go through GitHub (pushes to `main`), which the owner allowed the same day.

**Templates are stopped** (owner, 29 Nov 2026: "Let's stop the templates right now. Can we build the remaining
section of our project"). Work moves on to "Next, in this order" below. The designs built so far stay
(Simple and Céleste); parts 2–4 of the Céleste list below are parked, not dropped.

## Templates (stopped 29 Nov 2026; this is how to add one when they restart)

The owner designs the guest-page templates in another chat and sends them here (claude.ai links,
HTML files or screenshots), together with changes to existing ones. For each one:

1. Build it in `templates/<id>/` (the shared section family in `packages/template-kit/family/` can be reused:
   own cover, words and palettes; add the id to `FAMILY_MEMBERS`; see the earlier plans
   `docs/superpowers/plans/2026-11-28-six-designs.md` and `2026-11-29-four-designs.md` for the method).
2. It must pass all ten checks: `CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check templates/<id>`.
3. Compare with the owner's design at 390 px and 1280 px; tell the owner about anything it needs that does
   not exist yet (a new animation, a new question for couples) before building it.
4. Copy the owner's design into `docs/design/canvas/` and add it to `docs/04-design-system.md`.

Built so far: **Céleste** (29 Nov 2026, premium; notes in `docs/design/templates/celeste.md`) and **Rosé Swan**
(5 Dec 2026, premium, from the owner's finished kit: "Just approve it"; notes in
`docs/design/templates/rose-swan.md`). Rosé Swan passed all ten checks, is published on staging and is on the
website (card, design page, sharing picture). It goes to production with the other designs at go-live.

Agreed with the owner after their reference video (29 Nov 2026), one at a time, in this order (2–4 parked
when the owner stopped templates the same day):

1. Céleste: the reply card comes out of the mailbox; Add to calendar offers Google, Apple, Outlook (done).
2. Dress-code colours: couples pick a few colours per function; guests see swatches.
3. Where to stay (hotel cards) and getting there (shuttle or travel times): new sections for every design.
4. More reply questions: each guest's name, food needs per guest, "Do you need the shuttle?"; couples choose.
   Each of 2–4 changes the content schema first, then the app, then the designs. Gifts: words only (no payments).
   Music (phase 3, 3.11) and the guest language switch (phase 4, 4.2) stay in their phases.

Designs have no size limit, free or premium (owner, 5 Dec 2026; it was 1 MB and 2 MB), and a design may bring its
own animation code in `script.js` if the checker passes it. Owners' packages often arrive with large images:
re-encode them to the size phones draw them (see the Céleste notes) rather than changing the look.

### Owner's rule: free or premium is chosen in admin (done)

The owner and the design team (super admin, designer) pick Free or Premium on each design card in admin;
the change is audited. Uploading a new version and re-running the seed keep the choice. A design's
`template.json` `tier` is only the starting value for a new design.

### Website: adding a design

The home page cards, the strip, the gallery and the header's "Just added" all list the designs in
`apps/site/src/content/templates.ts`. For each new design: add it there (`slug`, `description`, `features`,
`colours`, `isNew`, `opening`, `shows`, `look`), publish it, then photograph its real sample page from a site
that serves its demo: `node scripts/design-shots.mjs https://linksmyevent.com <design id>:<cover name>` in
`apps/site` (add `DEMO_HEADER` with the Access pass for staging). That saves its opening, cover, countdown,
functions, dress code, reply, photos and wishes (`public/designs/<cover>[-<part>].webp`, 600 px with a 300 px
copy), the long page for the cards, and the version they came from in `src/content/design-shots.json`. The
website shows only these pictures, never a drawing (owner, 5 Dec 2026): a test fails when a design on the
website has no pictures, or when its `template.json` version moves on and they are not taken again. Show the
cover from `apps/site/src/components/covers/<id>.html` (and an opening from `covers/<id>-opening.html`) with
the same `srcset` as the others, registered in `TemplateCover.astro`; regenerate the sharing pictures
(`node scripts/make-images.cjs` in `apps/site`), and update the `gallery` and `strip` checks' list of real
designs in `apps/site/scripts/check-ui.mjs`.

The home page (strip, cards, "open any design") shows the designs admin ticks in admin → Website → Designs and
top line, in admin's order (4 Dec 2026); none ticked means every design in the order of `templates.ts`. It
draws at most eight (`HOME_DESIGNS_MAX`); the gallery (`/templates`) always shows them all. The website still
draws only designs that are in `templates.ts`: a ticked design that is not there (or is retired) is skipped, so
a new design needs the steps above before ticking it does anything.

### Website: logo, small icon, designs on the home page and the line at the top (done 4 Dec 2026)

Admin → Website can now do three more things; all are website settings (`packages/content/src/site-settings.ts`),
saved in the draft and published like the rest. No database migration (settings are JSON; a media kind is text).

- **Logo and small icon** (tab "Logo and colour"; also Media → Logos, Small icons): `brand.logo` and
  `brand.favicon` are media ids, null = our drawn logo and icon. Pictures only, never SVG: admin's browser draws
  the chosen file (an SVG too) into a WebP logo (at most 800 × 240 px, 100 KB) or a 192 px PNG icon (60 KB); the
  API checks the file's first bytes, reads its real size from the file and serves media with `nosniff`. The
  header and footer draw the logo with its width and height set (no jump), named "Linksmyevent".
  **Every website page wears them** (4 Dec 2026): the occasion pages, city pages, invitation guide, privacy,
  terms and printed cards now render on request too (`livePage` in `apps/site/src/lib/live.ts`), and are listed
  in the sitemap by `astro.config.mjs`. Only the 404 page is still built ahead of time and keeps the drawn logo.
  The couple's account and emails also keep the drawn logo. Changing that is a choice for the owner.
- **Designs on the home page** (tab "Designs and top line"): tick and order with up/down buttons; see above.
- **Line at the top of the website** (same tab): `announcement` with a switch, words, a link (a page on the
  website or https only) and an optional start and end, typed in India time and stored in UTC. The website checks
  the dates on every request (`siteChrome` in `apps/site/src/lib/chrome.ts`; these pages are not cached), so a
  start or end is honoured to the second; a change admin publishes shows within a minute (the settings' edge
  cache). While an offer's top bar shows, the offer wins and the line is hidden.

Tests: `packages/content/test/site-brand.test.ts`, `workers/api/test/site-brand.test.ts`,
`apps/site/src/lib/chrome.test.ts`, `apps/admin/test/website-controls.test.tsx` (admin's first unit tests:
`pnpm --filter @linksmyevent/admin test`). `pnpm e2e:website` does not cover the three new controls yet.

## Now, in this order (the owner finished templates on 29 Nov 2026)

Phase C, remaining steps:

1. ~~Premium lock~~ (done 29 Nov 2026, `docs/superpowers/specs/2026-11-29-plus-lock-design.md`): the server
   refuses a Plus (premium) design on the Free plan unless the `beta_unlimited` switch is on (it is on until
   payments go live; Phase D turns it off with `pnpm flag set beta_unlimited off --env production`). A live
   page keeps its design. The app shows "Plus" with a lock and offers "See plans" or "Use a free design".
   "Use it" on the website starts setup on that design. Every occasion still starts on Simple (the only new
   design, Céleste, is Plus). Test: `pnpm e2e:plus`.
2. ~~A page per design on the website~~ (done 29 Nov 2026, `docs/superpowers/specs/2026-11-29-design-pages-design.md`):
   `/templates/<slug>` for each design in `apps/site/src/content/templates.ts` (Céleste, Simple), with "Try it
   live": the real design with a sample couple, served by the page server at `/_demo/<id>` (the site's Worker
   forwards it). Upload a design to an environment and its sample works there; nothing else to deploy.
3. ~~Studio uploads for the design team~~ (done 29–30 Nov 2026, `docs/superpowers/specs/2026-11-29-studio-upload-design.md`):
   admin → Designs → Upload a design, review on the page server with any sample couple, publish. The server runs
   seven checks; speed, reduced motion and phone width come from the designer's own `pnpm check` (owner's
   choice). Test: `pnpm e2e:studio`. Phase C is complete.

Phase E's 2.7 (groups, import and export) and 2.13 (many pages per account) were done on 30 Nov 2026.

**From 30 Nov 2026 the order is `docs/superpowers/plans/2026-11-30-build-roadmap.md`.** The owner approved
every design on the canvas and asked to build everything that is left, payments last ("let's build this ...
the payment section make last"). Ten parts, in order:

1. ~~One website~~ (done 30 Nov 2026, `2026-11-30-one-website.md`): the account is at `linksmyevent.com/account`,
   served through the site's Worker; `/signin` and `/signup` redirect there (the `app.` address was removed on 3 Dec 2026). It wears the
   website's header (with the drawn Fraunces name), the tabs Home, Guests, My page, Photos, Share, More, and the
   footer. The Business plan's leftovers are gone. Test: `pnpm e2e:account`. Before the first deploy, read
   `docs/07-launch.md` section E.
2. ~~Admin controls the website~~ (done 30 Nov 2026, `2026-11-30-website-settings.md`): admin → Website (sections in
   order, show/hide, words, photos, video, stickers in the hero/promise/celebrations only, reviews, real couples,
   questions, colour, search titles; autosaved draft, preview link, Publish, Go back), Photos and videos (library;
   deleting something in use is refused), Offers (one offer for the bar, pop-up and plans). The site renders `/` and
   `/pricing` on request from KV (one-minute edge cache). Test: `pnpm e2e:website`. The new home page sections
   (how, team, couples, promise, seo) and the words of today's other sections are drawn in Part 3.
3. ~~The new website~~ (done 2 Dec 2026, `2026-11-30-new-website.md`): the round 3 boards are built: header with
   menus, offer bar/pop-up/plans strip, the split hero with the playing phone and stickers, strip, cards with
   hearts, how it works, what your page includes, real numbers, quote, photos, try it live, team video, reviews,
   real couples, celebrations, the promise, pricing with the offer, questions, words for search, the gallery
   with address filters, the design page's screen stepper and the 404. Publishing the website now stores the
   names of the pictures it uses (captions and alt text). Tests: `check-ui` (42 checks), `pnpm e2e:website`.
4. ~~Try first, sign in only to go live~~ (done 2 Dec 2026, `2026-12-02-try-first.md`): `/account/make` asks
   what, names, functions, when and where, design and colours with no account; the draft stays in the browser
   (`localStorage`) and the real design is drawn beside it (phones: "See my page") by
   `POST /v1/public/make/preview`, which stores nothing. Turnstile is checked once for a 30-minute pass, and the
   `MAKE_LIMITER` rate limit (namespace 1003, 60 a minute per connection) is in the wrangler files for every
   environment, so nothing is needed from the owner. "Make my page live" asks for sign-in, the draft becomes the
   page (`POST /v1/events/from-draft`), then the link and going live. A Plus design while Plus is locked gets the
   plan choice: "Go live free with Simple" now, or "See Plus plans" (it becomes payment in Part 9). Every
   function starts on the main day's time and place; the go-live screen says so. The website's "Use it", "Try it
   with your names" and "Start free" open `/account/make`; the paid plans still sign in with `?plan=`. Tests:
   `pnpm e2e:try-first`, `check-ui` (`start-free`).
5. ~~Page features~~ (done 2 Dec 2026, `2026-12-02-page-features.md`):
   - **Page settings** (More → Page settings): photo downloads and names on photos (a photo viewer on every page),
     a password stored hashed (guests type it once per phone), the "Bigger text" button, and "Let Google show my
     page" (off by default). They change a live page at once without publishing other edits.
   - **Save-the-date** (More → Save-the-date): names, date, scratch card, countdown and photo strip on the same
     link; replies wait for "Turn it into the full invitation".
   - **Colours, fonts and opening**: Simple and Céleste (now 1.1.0) offer two font choices each. The opening
     picker shows only for designs with more than one opening (none yet, so the GSAP/Motion question waits).
   - **Page stats**: visits, people, sources and the reply rate, without cookies or names.
     **Owner:** add the `CF_ANALYTICS_TOKEN` secret (`docs/07-launch.md` G).
   - Tests: `pnpm e2e:page-settings`, renderer/API/page-server tests, `template:check` on both designs.
6. ~~Sharing and team~~ (done 2 Dec 2026, `2026-12-02-sharing-and-team.md`):
   - **Your own domain** (More → Your own domain; Plus): the couple's address, their shop's steps, one
     CNAME record to `pages.linksmyevent.com`, then "Waiting for your record" → "Live, with a secure lock", checked
     every 10 minutes, with one email when it's live. Admin → Domains lists every address (Check again, Remove).
     **Owner:** turn on Cloudflare for SaaS and add the `CF_SAAS_TOKEN` secret (`docs/07-launch.md` H) before the
     merge; until then adding an address says own domains aren't switched on yet.
   - **Helpers** (More → Helpers; Plus 1): invite by email as "Can change the page" or "Can see replies
     only"; the helper joins from the email link with their own sign-in. Viewers can't change anything (checked
     on every API write route).
   - Tests: `pnpm e2e:helpers`, the API tests for domains, helpers and the viewer route walk.
7. **Part 7, more website pages and admin**, in two plans:
   - ~~7a, website pages and blog~~ (done 2 Dec 2026, `2026-12-02-website-pages-and-blog.md`): five occasion pages,
     ten city pages with their own local words, `/vs/printed-cards`, the Ideas blog (admin → Blog, D1, published to
     KV), Reviews, Our story and the Invitation guide. **Owner:** `docs/07-launch.md` I.
   - ~~7b, admin designs, support inbox and your data~~ (done 2 Dec 2026,
     `2026-12-02-admin-support-and-data.md`): what each design shows and its New badge in admin, the contact form
     and the account's Help form into an admin support inbox (replies by email), and Your data: download
     everything (a ZIP prepared in a queue) and delete my account (only counts kept). Tests: `pnpm e2e:your-data`,
     `check-ui` (`contact`), the API tests for support, exports and deleting. **Owner:** `docs/07-launch.md` J.
8. **Part 8, Grow**, in three plans:
   - ~~8a, studio visual editor and design team~~ (done 2 Dec 2026, `2026-12-02-studio-editor-and-team.md`):
     designs mark their parts (`data-part`); admin → Designs → Edit the look changes colours, font, size, space and
     line up per part as a look file on top of the design, with the server checks on save, then "Send for review"
     makes the next version for a lead reviewer to publish. The animation picker is built but switched off until
     the GSAP question is settled. People → Design team invites designers and lead reviewers (designers can no
     longer publish). Tests: `pnpm e2e:studio-look`, the API tests for looks and the team. **Owner:**
     `docs/07-launch.md` K.
   - ~~8b, the guest page extras~~ (done 2 Dec 2026, `2026-12-02-guest-extras.md`): after the day, Home offers to
     turn the page into a thank-you page (photos, the song, the wishes; replies close); guests leave a wish, which
     waits in More → Wishes until the couple shows it; a "Play our song" button (the couple's own MP3, or a
     library song admin adds in Media → Songs) that loads nothing until the tap. Tests: `pnpm e2e:guest-extras`,
     the API tests for wishes and music, the renderer tests. **Owner:** `docs/07-launch.md` L.
   - ~~8c, account tools~~ (done 2 Dec 2026, `2026-12-02-account-tools.md`):
     - ~~Emails about replies~~: removed for good (owner, 28 Dec 2026). Couples see replies in the account only.
       The owner can add helpers.
     - Copy a page (More → Make a copy of a page): words and functions, with the design, guests and photos if
       chosen. Replies never copy.
     - Page history (My page → Page history), with "Go back to this", which keeps today's settings, guests and
       replies.
     - Download all photos (Photos): one ZIP, emailed as a link.
       Tests: `pnpm e2e:account-tools`, the API tests for each. **Owner:** `docs/07-launch.md` M.
       Grow, from the roadmap: studio visual editor, design team, thank-you page, wishes, music, copy, history, ZIP (reply emails were removed, 28 Dec 2026).
       **Part 8 is done (2 Dec 2026).**
       **Part 8d (owner approved the designs 3 Dec 2026), being built:** spec
       `docs/superpowers/specs/2026-12-03-functions-photos-album-design.md`, roadmap Part 8d.
       **What is left, in order** (the table "What is left, in order" in the roadmap):
   - ~~A. Light bar and footer, functions only (no festive occasion; migration `0018_no_festive`), Free 50 replies
     (`FREE_REPLY_LIMIT`), page links at `name.linksmyevent.com` (`linksmyevent.com/name` forwards in production,
     `PAGE_HOST`; no `app.` address), the continue bar~~ (done 3 Dec 2026, `2026-12-03-look-functions-links.md`).
     **Owner, at the next deploy:** remove the `app.` addresses in Cloudflare (`docs/07-launch.md` E2).
   - ~~B. Photos follow the design, Free open for 30 days, Built for you~~ (done 3 Dec 2026,
     `2026-12-03-photo-spots-free-built.md`):
     - Photos follow the design: each design says how many photos it shows; the Photos tab has one tile per spot;
       the server refuses one more; a design with less room keeps the rest (`pnpm e2e:photo-spots`).
     - Free is open to guests for 30 days from the first time a page goes live, once per account; then guests see
       "paused" and the couple keeps everything; Home shows the days left; emails 5 days and 1 day before
       (`pnpm e2e:free-days`). Off while `beta_unlimited` is on.
     - Built for you: More → Built for you sends the details and makes a draft page; admin → Built for you is the
       team's list; only the team member who starts a request can open that page (words, design, photos), and it
       is recorded (`pnpm e2e:built-for-you`). The pricing page has the add-on card with a **sample price
       (₹1,499)**; paying joins in Part 9, until then the button says "Send to our team".
   - ~~C. The Pro album and face search~~ (done 3 Dec 2026, `2026-12-03-pro-album-faces.md`):
     - The album (Pro): Photos → Photo album. Up to 10 GB and 5,000 photos, sorted by function. From the day
       after the main day the couple can publish it: the page link then opens the album, and they can switch back
       to the invitation (`pnpm e2e:album`).
     - Downloads: the couple gets the whole album as ZIP files by email link; guests can download photos and a
       ZIP per function only when the couple allows it. Location is removed from every stored photo.
     - Face search: off until the couple turns it on. Faces are found on the couple's own device with a free
       library (MIT; about 13 MB, loaded only in the account and only when face search is on); guests tap a face
       to see that person's photos. The couple can hide a face. Turning it off deletes all face data
       (`pnpm e2e:album-faces`). Nothing was added to guest pages besides a 9 KB script on the album.
       To check on staging (phase D): big ZIP files within the Workers limits.
   - D. Launch readiness, first half. **Step 1, security leftovers, is done in code (3 Dec 2026)**; the few things
     left on purpose are named in roadmap Part 10 step 1. A second review (the account and admin apps, backups,
     the guest-list reader, dependencies, the workflows) found one real hole, fixed the same day: the admin
     website's way in to the API could pass as the page server and skip a page's password.
     **Staging deployed 3 Dec 2026** (owner said "deploy to staging"; `main` was moved to this branch): migrations
     up to `0023`, the `lme-exports-staging` queue, Analytics Engine switched on by the owner, and the API on
     one schedule (the free plan allows 5 per account). Staging is behind Cloudflare Access, so the full runs
     there need the owner to try it or an Access service token; then the Cloudflare clean-up.
     **Staging checked 4 Dec 2026** with the owner's Access service token `claude-staging-tests` (policy
     "Staging tests" on the staging lock; its secret is a network secret of the cloud environment, for
     `staging.linksmyevent.com` only). Without sign-in: all 28 sitemap pages and 16 more linked pages open at
     375 px with no sideways scroll and no script errors, every linked file loads, the safety headers and file
     caching are right, and pages load fast. Found: `/_demo/celeste` is 404 because no design is uploaded on
     staging yet; the account's rules block Cloudflare's own visitor-count script (harmless console line).
     **Signed-in run on staging, 4 Dec 2026** (owner: "fix everything on staging first"): staging now uses
     Cloudflare's test bot-check key (`wrangler.toml` staging vars, the two `deploy:staging` scripts, and the
     test secret on `lme-api-staging`; production keeps the real key and `pnpm preflight production` refuses
     the test key). The cloud environment allows `challenges.cloudflare.com`; sign-in codes for
     `delivered+…@resend.dev` test addresses are read from Resend. Passed: email sign-in, setup, go live,
     guest page, guest reply, calendar file, report page, Home and Guests show the reply, photo upload,
     edit and publish (guests see it within seconds), preview, Share with the WhatsApp link.
     Fixed: pressing "Send me a code" before the bot check finished left the message on screen for ever;
     it now sends by itself. Designs on staging put right the same day: Simple 1.2.0 and Céleste 1.2.0
     uploaded with `pnpm template:upload … --env staging` (checker passed, Lighthouse 98 and 91), made the
     published ones by SQL with `site:designs` rewritten, and Royal retired (done outside admin, so staging's
     audit log has no entry). `/_demo/celeste` opens and the account offers Simple and Céleste. Wrangler
     works in the cloud environment through the owner's API token `claude-staging` (a network secret for
     `api.cloudflare.com`, expires 3 Jan 2027; it can reach production too, so staging only until "go live").
     **Second run on staging, 4 Dec 2026** (owner: "continue"). Passed: Céleste from envelope to reply;
     making a page from the website before signing in (the draft survives a reload, sign-in, link, go live,
     one page only); 21 account screens at phone size; every plan lock with the beta switch off (2 functions,
     50 replies, 30 days and the pause for couple and guests, Plus designs, password, own domain, helpers,
     album), then the switch back on; song and guest wishes; "Download everything"; "Delete my account";
     a helper invited by email who can look but not change; album upload, faces found, guest album, face
     search and the photo viewer. Fixed:
     - Staging showed production's old page files, so Céleste replies failed: the zone route
       `*.linksmyevent.com/*` runs before custom domains. `apps/site/wrangler.toml` staging now has its own
       route `staging.linksmyevent.com/*`.
     - "Choose your link" showed the address the wrong way round on staging (`linkAround` in
       `packages/content/src/links.ts`).
     - A screen opened just after a deploy said "Something went wrong": the account and admin now reload
       once when a file of the old version is gone (`packages/ui/src/update.ts`).
     - The couple was not told when a Free page had all its 50 replies: Home now says so, and warns for the
       last ten (`replyRoom` in `packages/content/src/limits.ts`).
     - Emails, the plain guest pages (not found, report, reply) and the tab icon still wore the old green
       look: they wear the new one, and guest pages use `/_lme/icon.svg`.
       Left as it is: a helper's invite email names the owner by email address when the owner has no name;
       own domain says "not switched on yet" until Cloudflare for SaaS is set up at launch.
       **Later on 4 Dec 2026 (owner tried Google sign-in on staging):**
     - Google sign-in is set up on staging (the owner made the Google client; `GOOGLE_CLIENT_ID` and
       `GOOGLE_CLIENT_SECRET` are secrets on `lme-api-staging`). Production needs the same two secrets at launch.
     - Signing in on staging looped back to sign-in: production's cookie (set for `.linksmyevent.com`) is also
       sent to staging and had the same name. Staging's cookie is now `lme-stg…` (`cookiePrefix` in
       `workers/api/src/auth.ts`).
     - The website did not know who was signed in. The account now leaves the note `lme.in` in the browser
       (`packages/ui/src/signed-in.ts`); the website header shows "My account" in place of "Sign in" and
       "Start free", and the sign-in screen sends a signed-in person to their account.
     - **Design first (owner, 4 Dec 2026):** making a page is now Design → Names → When, for people signed in
       or not (`apps/app/src/lib/draft.ts`, `routes/make/steps.tsx`). The kind of celebration and the colours
       are chosen on the design step; nothing asks for functions at the start (the page begins with the main
       one). New signed-in people and "Make another page" open `/account/make`.
     - **"Use it" goes straight to names (owner, 4 Dec 2026):** arriving at `/account/make?design=<id>` from a
       design's page skips the design step (`routes/make/Make.tsx`). The gaps in the home page's "what your
       page includes" list on computers are closed (`home/Includes.astro`).
     - **Designs shown better (owner, 4 Dec 2026, from the owner's reference pictures):** a design's card is the
       phone and the design's page lying side by side on soft paper in a hint of the design's colour (the page
       glides up on hover). The strip is a real sideways scroller with one tall rounded cover for each design, at
       two heights and with no phone frames: it keeps moving by itself, and a finger swipes it or a mouse drags
       it (`scripts/drift.ts`); each cover opens the design's page. Cards show the name and one short line (no
       "Shows …" list). The card's page picture comes from `scripts/design-shots.mjs`.
       - **Leaner website (owner, 4 Dec 2026):** the home page no longer shows "Not a wedding?" and "Our promise"
       (they start hidden in `packages/content/src/site-defaults.ts`; admin can show them again). The header
       has no "Celebrations" item, and the footer keeps three short columns (Product, Help, Company).
     - **Designs are "Premium", not "Plus" (owner, 4 Dec 2026):** a paid design is called a premium design on
       the website, in the account and in the API's messages. The plans are still Free, Plus and Pro.
     All four checked on staging with a new test page (`nila-arun`).
       Not checked (needs a person): the owner's own Google sign-in after the cookie fix, and the admin panel.
     - **The old setup screens are gone (4 Dec 2026, local only, not deployed):** the four e2e scripts that
       still made their page at `/account/setup` (`couple-flow`, `anniversary-setup`, `guest-import`,
       `plus-lock`) now use the design-first steps, and `routes/setup/Setup.tsx` is deleted. What the new
       steps lacked and now have: an anniversary's "Which year did you marry? (optional)" on Names, with the
       same rule and words as the page (`marriedYear` in the draft schema, `packages/content/src/make-draft.ts`);
       an older "Use it" link (`/signup?design=`) keeping its design through sign-in into `/make`. Moved:
       "Your page is ready" to `/make/ready`, and More → Change my link name to its own screen at `/more/link`
       (the same link form), which now says a live page's old link keeps bringing guests to the page (5 Dec 2026). Every `/setup` address goes
       on (`apps/app/src/lib/moved.ts`): ready and link to their new places, the rest to Home (with `?open=`
       for the page), which sends someone without a page to `/make`. Fixed on the way: the link form saved
       the old name when "Use this link" was tapped before the new name's check came back. Not brought back
       on purpose: the blessings line and the city (both in My page → Cover), and functions at the start (My
       page → Functions). The account has unit tests now (`pnpm --filter @linksmyevent/app test`). The canvas
       copy (`docs/design/canvas/AppSetup.dc.html`) still shows the old steps; it stays as the approved board.
     - **Launch readiness, 5 Dec 2026** (owner: "continue next phase"). GitHub Actions are pinned to exact
       commits. Staging has no saved website words with old limits (production is looked at on launch day).
       The live headers are right on the website, account, admin, API and a guest page. IndexNow is built:
       publishing an article, the website settings or a design tells Bing at once (production only;
       `docs/07-launch.md` section O has the owner's Search Console, Bing and Cloudflare AI steps).
       **Load test on staging** (a test account's Pro page, fake names, through the test door, so times include
       this machine's proxy): 600 guest-page loads, 30 at once, all 200 (160 a second, half under 141 ms, 95% under
       684 ms); the page script 200 times, all 200; 38 replies, all saved, none lost. The reply limit (10 a minute
       per connection and page) held: through the page the most from one address was exactly 10, and straight to
       the API the 12th and 14th were refused (Cloudflare's counter is approximate, so one extra can pass). The
       test replies were deleted afterwards. **Lighthouse on staging** (phone, slow 4G): home 97 speed / 100 SEO /
       100 accessibility, pricing 100/100/100, designs 100/100/100, a guest page 99 speed and 100 accessibility
       (its SEO is 60 only because guest pages are hidden from Google unless the couple turns it on). Largest
       paint 1.0 to 1.8 s, no layout shift, guest page 50 KB. Fixed: Cloudflare's visitor-stats script (Web
       Analytics, the one outside script `docs/06-seo-performance.md` allows) was blocked on guest pages, so
       real guests' load times never reached the owner; guest pages now allow it. Left as it is: the account and
       admin still block it (a harmless console line; they are not for Google).
     - **Easy link and design changes, 5 Dec 2026** (owner's suggestion: couples could not find how to change
       the link or the design; owner chose "preview first"; spec
       `docs/superpowers/specs/2026-12-05-easy-link-and-design-design.md`). Home's link card now says which design
       the page wears, with **Change design** and **Change link** buttons. Tapping a design in Change design shows
       the couple's own page in it (colours too, phone and computer) before anything changes; **Use this design**
       saves it and, on a live page, puts it live in the same tap. A premium design a Free page can't use can be
       looked at, with the Plus notice instead of the button. **The old link keeps working**: after a link change
       on a page that has been live, the old link forwards guests to the new one (301), nobody else can take the
       old name, the couple can switch back to it, and a page keeps three old names at most (table `old_links`,
       migration 0026). Deleting the account frees them.
   - E. Plans and payments (Part 9; needs real prices, Razorpay KYC and GSTIN).
     Step 1 is done (3 Dec 2026, plan `2026-12-03-plan-limits.md`): one table of limits
     (`packages/content/src/limits.ts`), one helper every API route asks (`workers/api/src/entitlements.ts`),
     and two limits that were promised but not checked: Free's 2 functions (at go-live and publish) and the
     password page (Plus and Pro). The beta switch still lifts them all. The payments plan is written
     (`docs/superpowers/plans/2026-12-03-payments.md`, 3 Dec 2026): it waits for the owner to read its
     "Calls made" list, and its real-payment steps need Linksmyevent's own Razorpay test keys.
     **Built, hidden and never tried with real money (4 Dec 2026; payments plan Tasks 2 to 9):** the switch
     `payments_on` (off), yearly and monthly plans, Built for you payment, receipts, coupons, the daily job that
     ends plans, admin Payments and Coupons, payments in "Your data". Razorpay was a pretend one in every test:
     there are no keys yet, and Razorpay's own documentation could not be opened from the build session
     (`docs/00-verification.md` lists what was and was not checked). With `payments_on` off nothing is charged
     and the account behaves as before. What is left is Task 10, with the owner: `docs/07-launch.md` section N.
     **Paid for real on staging (5 Dec 2026)** with the owner's Razorpay test keys: yearly plans, an upgrade,
     a coupon, refunds, giving a plan, receipts and their emails all work (`docs/00-verification.md`, "paid for
     real on staging"). Fixed on the way: the payment answer failed its check on every payment (a space or line
     break saved with the key), receipt numbers skipped, a refund of an upgrade dropped the couple to Free, and
     Razorpay's window had no logo. Monthly plans paid by bank mandate work too (plan ids from the owner, 5 Dec
     2026). Fixed then: a bank mandate's answer showed an error, picking monthly again after stopping charged a
     month early, and a paid year of Plus could be thrown away by going up to Pro monthly.
     **Must be read by the owner and a lawyer before live payments:** the refund policy page
     (`apps/site/src/pages/refunds.astro`). It is a DRAFT. Its numbers were written to fit what the product
     does, not given by the owner: 7 days to change your mind, no refund of Built for you once the page was
     sent to check, a reply in 2 working days, money back in 5 to 7 working days. Also new words in the terms
     ("Plans and payments") and the privacy policy (Razorpay named; receipts kept 8 years).
     The pricing page's words about paying were made true with payments on or off (no "pay by UPI, card or net
     banking", no GST invoice: a plain receipt). When payments are open the owner may want the ways to pay
     named again; that is a word change in `apps/site/src/content/site.ts`.
   - F. Legal, real words and numbers, production launch.
     **Started 5 Dec 2026** (owner: "continue next phase"):
     - Production was checked, reading only: 23 database updates are waiting, there is no exports queue yet,
       own domains aren't set up, and several keys are missing (staging also lacks the two Cloudflare tokens).
       Claude's read of production's database was blocked, so it waits for "go live".
     - `pnpm preflight` now also warns about the two Cloudflare tokens and missing monthly plan ids. It
       stops a production deploy that reuses staging's test plans.
     - **One ordered go-live list**, with who does what and step-by-step owner guides, is at the top of
       `docs/07-launch.md`.
     - **The legal pages were checked against the product** and corrected; the biggest fix is that guests
       do see the small face pictures in a Pro album.
     - The owner's and the lawyer's list is in `docs/legal-review.md`: refund rules, grievance officer, legal
       name, DPDP notice, guests' replies, face search, children, retention, data leaving India.
     - **Research applied (5 Dec 2026):** IT Amendment Rules 2026 times (24 h, 7 days, 2 h, 3 h), the GAC
       appeal, the full rule 3(1)(b) list, the DPDP notice, "Who we are" from `apps/site/src/content/business.json`
       (production preflight refuses while it is empty), sign-in records deleted after a year. So the pages
       promise only what exists: couples can delete a guest's reply or wish for good, the wish form has the
       privacy line, and the album says when face search is on.
     **Security review, 3 Dec 2026:** nothing serious found. Fixed the same day: a taken-down page could be put
     back through unpublish; design files could run script on the website's address; failed database queries put
     their values in logs; a removed helper could fetch the photos ZIP; support staff could restore suspended staff;
     page passwords are now 6+; an own domain that never goes live is removed after 7 days. The rest is listed in
     roadmap Part 10 step 1.
     **Cloudflare account, 3 Dec 2026:** nothing unwanted. Only this project's Workers, two databases, two KV stores
     and four buckets. Removed 3 Dec 2026 (owner: "complete remain things"): the `app.staging.linksmyevent.com` address (nothing
     used it; the website reaches the account's Worker directly) and the leftover `_domainconnect` record from the
     old registrar. To remove at launch, with the production deploy: `app.linksmyevent.com` (today it shows the
     coming-soon page; removed now it would fall to the old page server) and the coming-soon Worker and its routes.
9. Plans and payments (the last building part; `beta_unlimited` keeps everything open until then). Steps 1 to 4
   are built (4 Dec 2026) and hidden behind `payments_on`; step 5, paying for real once on staging, is done for
   yearly and monthly plans (5 Dec 2026). Production needs live keys, live monthly plan ids and the owner's go.
10. Launch readiness; then the owner merges to staging and production.

Each part's step plan is written when it starts. Phase 4 (`docs/phase-4-scale.md`) comes after launch.

**Production shows a coming-soon page** (owner, 2 Dec 2026): `linksmyevent.com`, `www` and `app.` show only the logo
and "Coming soon". Remove it at launch (`docs/07-launch.md`, "Coming-soon page on production").

## Waiting on the owner

- ~~Real plan prices~~ (owner, 3 Dec 2026; Plus changed to ₹399 a year on 14 Dec 2026, monthly no longer sold; Pro
  dropped on 20 Dec 2026), in `apps/site/src/content/site.ts`. Built for you is ₹1,499 (owner, 3 Dec 2026), so every price is real and
  `pricesFinal` is on. Production still deploys only from a `v*` tag, on the owner's go-ahead. The free plan keeps the name Free (owner, 3 Dec 2026).
- Razorpay: the account connected to Claude on 3 Dec 2026 belongs to another shop (homenhue.com) and is **not**
  for Linksmyevent (owner, 3 Dec 2026): never read from it or write to it. Linksmyevent needs its own Razorpay
  account, with test keys first.
- Videos on the home page: the plan keeps them in our own storage (MP4, up to 20 MB and 60 s, no new bill);
  say if Cloudflare Stream (paid) is wanted instead (Part 2).
- Real reviews, couples and numbers, entered in admin; until then those parts stay hidden (Part 3).
- Written permission from GSAP for the animation pickers, or the switch to Motion (Parts 5 and 8).
- The words for "Our story" (Part 7) and songs with a licence for the music picker (Part 8).
- The Resend plan: sign-in codes, helper invites, plan and free-days reminders and download links are the only
  emails (no emails about replies, owner 28 Dec 2026); check the free plan's 100 a day is enough (`docs/07-launch.md` M).
- Licence for the phone photos used on the website.
- ~~Razorpay test keys for staging~~, ~~the two monthly plan ids~~ and ~~`subscription.authenticated` on the
  staging webhook~~ (done 5 Dec 2026; production's webhook needs it too, `docs/07-launch.md` step 6). The receipt name
  is "LINKSMYEVENT" with no address (owner, 5 Dec 2026). Still: read the draft refund policy (`/refunds`) and say
  what the real rules are.
- Razorpay KYC on Linksmyevent's own account; lawyer review of the legal pages. The owner has no GST
  registration (3 Dec 2026): couples get a plain receipt and no GST is shown or charged.
- The sign-up hand pattern choice (canvas board "Sign-up hand: pick a pattern").
- A staff account in admin for nihalshx@gmail.com.
- Merge to staging and production: the owner merges, after the whole product is complete.
- Upload the new designs to staging and production (deploys do not do it) and approve them in admin.
- Two Cloudflare tokens for staging and production, `CF_ANALYTICS_TOKEN` (visit counts) and `CF_SAAS_TOKEN` (own
  domains), plus Cloudflare for SaaS, Workers Paid and the Resend plan: steps 3 to 6 of "Go-live day" in
  `docs/07-launch.md`.
- The answers in "What to send back" of the owner's go-live settings guide (5 Dec 2026): business details for
  `business.json`, refund rules, Built for you time, who handles a leak, face search on children's pages, the
  3-monthly rules reminder; then "go live" (`docs/legal-review.md` has the reasons).

## Known small issues (left on purpose)

- **TEMPORARY: staging test door for admin (owner said yes, 4 Dec 2026). The owner wants it kept until after
  the production launch, then removed (owner, 4 Dec 2026); do not remove it earlier.** It never works in
  production (the code checks for staging). On
  staging only, the Cloudflare Access test pass counts as the test account `delivered+admin-door@resend.dev`
  in the admin panel (`ACCESS_TEST_CLIENT_ID` and `ACCESS_TEST_EMAIL` in `workers/api/wrangler.toml`, code in
  `workers/api/src/admin/access.ts`). The account must still be on the staff list and pass 2-step login. To
  remove: delete the two settings, `accessTestDoor`, the `testDoor` option and its two tests; run
  `pnpm staff remove delivered+admin-door@resend.dev --env staging`; the owner deletes the network secret for
  `admin.staging.linksmyevent.com` in the cloud environment's settings.

- Emails show our logo from `https://linksmyevent.com/logo-512.png`: the picture appears once production is live
  (until then staging emails show the name without the picture).
- Admin money numbers are money paid minus refunds. Razorpay's fee, tax and running costs are not taken off, so
  it is not profit.
- The couple app's design picker draws every design's names in a serif font except the starter.
- After the event day, a cached page may say "Today is the day" for up to a day before "Thank you".
- Without JavaScript the countdown shows the days and 00 for hours, minutes and seconds.
- In the cover editor a half-typed year blocks Save until all four digits are in.
- The full couple-flow e2e takes about 13 minutes (it publishes the page in every design).
