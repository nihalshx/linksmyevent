# Silk Peacocks (premium wedding design)

The owner's design from the kit `silk-peacocks` (an invitation embroidered on ivory silk, 29 Dec 2026), built in
`templates/silk-peacocks/` the same day. A tied teal silk bundle falls open to plain silk, the names are written in
thread, and two needles sew a pair of peacocks under a flowering tree. Every function has its own embroidery, the
photo and the cards lie on silk panels with a flower border, and the page ends on a teal night silk. The owner's
order: the look and the animations are not changed, and the opening film matters most.

Prefix: `sp-`. It is of the same kit family as `willow-river` and `peony-cake` (`content.js` + `page.js` +
`motion.js`), with one more file, `stitch.js`: the needle paths.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Silk peacocks**, the kit's only set (silk
`#F2EBE0`, text `#4B4A42`, teal `#17606B`, rose `#A5505C`, night teal `#0F4650`). Fonts: Parisienne and EB Garamond
(Manjari for Malayalam, Tiro Devanagari Hindi for Hindi), with the "easy to read" (Cormorant Garamond headings, DM
Sans text, a little larger) and "modern" (DM Sans) choices at the kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/page.js`, `js/motion.js`, `js/stitch.js`). Ours keeps it
almost word for word:

- `styles.css` is the kit's stylesheet with every class, id and variable prefixed `sp-`, so nothing in it can touch
  Linksmyevent's own parts. The kit's element rules (`section`, `h2`, `img`, `input`, `details`) are kept to this
  design's page with `:where(.sp-page, .sp-opening)`, which leaves their weight as it was, so every later rule of the
  kit still wins as it did. The kit's own photo box and slot marks are left out. The two pictures the stylesheet
  uses (the silk and the flower panel) come from `layout.liquid` as `--sp-silk` and `--sp-panel`.
- The sections write in Liquid what `page.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--sp:story-->`) and the layout places the pieces.
- `script.js` is the kit's `motion.js` with the kit's numbers, on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`. The kit's own GSAP files are not shipped. Fonts come from Google Fonts.
- **The needle paths.** `stitch.js` holds, for each of the eight embroideries (peacocks, wreath, palace and the five
  functions), the two paths the two needles follow. They are part of the design and are kept whole, number for
  number, at the end of `script.js` (`stitches()`).
- **Sewing.** Each embroidery waits faint (a tenth visible). Two needles with their threads run along the paths and
  the picture appears under them stroke by stroke on a canvas (only the new stitches are drawn in each frame). Then
  the picture stands whole, seven gold sparkles jump from stitch to stitch and a band of light runs over it, only
  while it is on screen.
- Pictures: the kit's "website" folder already holds lossy WebP at about twice the size a phone draws them, so the
  thirteen pictures are the kit's own files, untouched (3.8 MB in all). `opening.mp4` is the kit's file, untouched,
  with its music (9.0 MB, H.264 video and AAC sound, 8 s).
- The kit's three sample photos of people are not shipped. Its closing line ("Thank you for being part of the
  pattern.") is left out: there is no content field for it.
- The kit opens a tapped photo in its own box. Ours uses Linksmyevent's photo viewer, as every design does. The kit's
  "Add to calendar" buttons are links to the calendar file.

A few small things are ours, not the kit's:

- **CSS loops run from the script.** The checker forbids `@keyframes`. The kit's two CSS loops (the sparkle: 2.6 to
  4.4 s, and the light over the stitches: 6.5 s, "ease-in-out") run from `script.js` on GSAP with the same times,
  the same steps and the same curve.
- **The opening stands from the first paint.** The kit shows its opening from its script, so the page would flash
  before it. Ours is in the markup, filling the screen the same way; the letters and "Tap to open" still rise in as
  the kit times them.
- **The countdown on wide phones.** The wreath grows with the screen while the kit's gaps round the number are fixed
  (drawn at 390 px). At 430 px the hours touched the leaves. Above 390 px the two gaps grow with the wreath, so the
  number stays in the middle and the hours stay under it. Up to 390 px the page is the kit's.
- **A long word in a name** (a function, a place) steps down in size until it fits its line, so it is never broken
  in two. Names that fit are untouched.
- **The needle** is the kit's drawing (the same five paths), built as SVG elements by the script.

## The opening

A fixed block over the page (`data-part="envelope"`): the still picture of the tied teal bundle on white silk
(`bundle.webp`, the film's first frame), the first letter of each name in thread teal at the top and "Tap to open"
at the bottom. The picture breathes gently (3% in 4.5 s).

A tap plays the film (`opening.mp4`, 8 s) **with its music**: the cord slips off, the bundle falls open and plain
silk fills the screen. "Sound on" (top left) and "Skip" (top right) show while it plays. From 52% of the film the
picture grows by 6% (2.4 s). At 87% of the film the page is handed over: the film melts away (1.7 s) onto the page's
own silk while the hosts' line rises, the names are written in thread one after the other with a needle running
ahead, and the two needles start on the peacocks (6.5 s). The Sound button stays until the music ends, then the
opening is gone.

**Sound.** The music starts only after the guest's tap, never by itself. The kit's own default is kept: sound on.
"Sound on / Sound off" turns it off and on (`aria-pressed` follows). A phone that will not play sound gets the film
without it and the button says "Sound off". Skip fades the music out (0.7 s). There is no content field for the
kit's `openingSound` switch, so the couple cannot turn the music off; the guest can.

The kit's own fallback is kept: if the film cannot play (refused, or nothing after 4.5 s), the still picture grows
(to 2.6 times, 2 s) and melts into the page.

Less motion: no opening. Without JavaScript the page simply shows. In the couple's preview the opening is left out.
While it is up the page cannot scroll and the floating buttons wait. A link that ends in `#rsvp` goes to the reply
after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | `people.hosts`, the names, "invite you to their wedding" (or engagement, anniversary; "invites you to the…" for one name), `mainDate`, the embroidered peacocks, `cover.photo` on a silk panel with a flower border, `cover.tagline` under it. Without a photo the panel is left out. Long names shrink until they fit |
| Countdown | "Until we say yes" (or "Until the rings", "Until we celebrate") inside the embroidered wreath: days, then hours, minutes, seconds. Gone after the day |
| Story | `story.heading`, `story.photo` as a stitched print, `story.text` (each blank line starts a new paragraph) |
| Celebrations | every function: an embroidery chosen from its name (haldi, mehendi, sangeet, reception; any other name the wedding mandap), name, day, time |
| Where to find us | the embroidered palace, then one silk panel per `venueName`: the functions held there, address, notes (said once), Get directions, a calendar line per function, and the live map when the couple switch it on |
| What to wear | the thread spools; one line per function with a `dressCode` |
| Reply | the form on a silk panel. Once saved, the writing fades, the same panel folds down, a small pair of peacocks is sewn on it and the kit's thank-you ("See you there" or "We'll miss you") is written in thread, with "Change my reply" |
| Leave a wish | on its own silk panel under the reply, where the kit keeps its place |
| Photos | the album as stitched prints, two side by side then one wide; tap to enlarge (Linksmyevent's viewer) |
| Watch live, Good to know, More from us | `livestream`, `faq`, `links` |
| Closing | the night silk with its gold moon, stars that twinkle, the names and the date |

**The two switches.** `liveMap` adds the live map to each place (it draws only when the page server has a Maps key;
today it has none, so the panel keeps its directions button). `dressColours`: the kit has this switch and keeps its
four colour dots in the page, but its stylesheet does not show them in this design (the thread spools carry the
colours). Ours does the same: the dots are in the markup, unseen, and the switch takes them out. So for a guest the
switch changes nothing in this design.

## The movement (the kit's own timings)

| Where | Movement | Timing |
| --- | --- | --- |
| Cover | hosts rise, names written in thread with a needle, two needles sew the peacocks and the tree | 1.1 s, about 1.4 s a name, 6.5 s |
| Cover photo, places, reply | the silk panel unrolls from a roller | 1.7 to 3.2 s by its height |
| Headings | written in thread, a needle running ahead | 1.2 to 2.6 s by length |
| Countdown | two needles sew the wreath; the number counts down to its place | 5 s; 2.2 s |
| Story | the print rises and straightens, the photo settles as the page scrolls | 1.6 s; follows the scroll |
| Functions | two needles sew each embroidery as the guest reaches it, then sparkles and light | 4.6 s |
| Venue | two needles sew the palace | 6 s |
| Dress code | the spools roll in | 1.9 s |
| Photos | prints rise and straighten one by one, each settles as the page scrolls | 1.5 s |
| Everywhere | a band of light slides over the silk with the scroll | follows the scroll |
| Reply sent | the writing fades, the panel folds down, the small peacocks are sewn, the thank-you is written | 0.5 s, 1.3 s, 3.4 s |
| Closing | 46 stars twinkle, the night silk settles as the page scrolls, names written | goes on |

After a saved reply Linksmyevent's own thank-you scene follows 5 s later (`thank-you.liquid`): the night silk with
its moon, peacock and flowers. 5 s is the most the platform waits; the kit's own goodbye takes about 5.5 s, so its
last half second (the end of the small peacocks) is cut short.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/silk-peacocks` passes all ten checks (accessibility 100; heaviest
page about 12.7 MB, of which the film is 9.0 MB). `packages/template-kit/test/silk-peacocks.test.ts` (30 tests) covers
the markup and, in a browser, the opening and its handover, the Sound button, Skip, the film that cannot play, the
sewing of an embroidery and its sparkles, the panels that unroll, the spools, the light over the silk and the stars,
the reply and the small peacocks, a `#rsvp` link, the countdown, long names, the countdown from 360 to 430 px, less
motion and no JavaScript.
