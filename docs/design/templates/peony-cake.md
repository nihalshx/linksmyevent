# Peony Cake (premium wedding design)

The owner's design from the kit `peony-cake` (a dark scrapbook, 29 Dec 2026), built in `templates/peony-cake/` the
same day. Flower-covered doors open onto a candlelit scrapbook: painted flowers that sway, wine velvet, torn letters,
lace, a gilt frame and a cake for each function. The owner's order: the look and the animations are not changed, and
the opening film matters most.

It is a different design from `peony` (prefix `pe-`). This one is `peony-cake`, prefix `pk-`.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Wine velvet**, the kit's only set (near
black `#1B0A10`, cream text `#F5E6D6`, dusty rose `#F0CDBD`, wine velvet `#3A0C16`, burgundy `#7A1F38`, aged paper
`#F4E7D0`). Fonts: Imperial Script and EB Garamond (Manjari for Malayalam, Tiro Devanagari Hindi for Hindi), with the
"easy to read" (Cormorant Garamond headings, DM Sans text, a little larger) and "modern" (DM Sans) choices at the
kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/page.js`, `js/motion.js`). Ours keeps it almost word for word:

- `styles.css` is the kit's stylesheet with every class, id and variable prefixed `pk-`, so nothing in it can touch
  Linksmyevent's own parts. The kit's element rules (`section`, `h2`, `img`, `input`, `details`) are kept to this
  design's page with `:where(.pk-page, .pk-opening)`, which leaves their weight as it was, so every later rule of the
  kit still wins as it did. Rules for parts the kit never draws (left over from older kits) are left out. Pictures come
  from `layout.liquid` as `--pk-<name>`.
- The sections write in Liquid what `page.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--pk:story-->`) and the layout places the pieces.
- `script.js` is the kit's `motion.js` with the kit's numbers, on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`. The kit's own GSAP files and font files are not shipped.
- **The living pictures.** The kit paints the cover painting, the doors and the "What to wear" painting on one hidden
  WebGL canvas, so petals and leaves sway, candlelight breathes and each scene lights up from its candles. That code
  is kept whole inside `script.js`, with the kit's fallback: without WebGL (or if the picture cannot be read) the
  plain picture shows.
- Pictures: the larger ones are WebP at about twice the size a phone draws them (3.3 MB in all). The doors, the
  cover painting, the table and the night table keep the kit's files. `opening.mp4` is the kit's file, untouched
  (8.1 MB).
- The kit's six sample photos of people are not shipped. Its closing line ("Thank you for sharing the last slice.")
  is left out: there is no content field for it. The film's sound switch is left out: the film is silent.
- The kit opens a tapped photo in its own box. Ours uses Linksmyevent's photo viewer, as every design does. The kit's
  "Add to calendar" buttons are links to the calendar file.

## The opening

A fixed block over the page (`data-part="envelope"`): the picture of the flower doors (swaying, lit over 2.8 s), the
names, and "Tap to open". The tap fades the names (0.9 s) and plays the film (`opening.mp4`): the doors open, petals
rush past and the camera glides into golden light. At 4.35 s of film the page is handed over and the opening fades
for 1.7 s while the cover's own scene starts. "Skip" shows while it plays (0.6 s fade).

The kit's own fallback is kept: if the film cannot start within 3 seconds, the camera moves through the picture of
the doors instead (3 s push, the golden glow, then a 1.6 s fade).

Less motion: no opening. Without JavaScript the page simply shows. In the couple's preview the opening is left out.
While it is up the page cannot scroll and the floating buttons wait. A link that ends in `#rsvp` goes to the reply
after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | `people.hosts`, `cover.photo` in the gilt frame with flowers at its corners, the names, "invite you to their wedding" (or engagement, anniversary; "invites you to the…" for one name), `mainDate`, `cover.tagline`. Without a photo the frame is left out. Long names shrink until they fit |
| Cover cake | the kit's four tiers and 31 blooms; it is stacked as the guest scrolls |
| Countdown | "Until we say yes" (or "Until the rings", "Until we celebrate") under the lace, on a doily: days, then hours, minutes, seconds. Gone after the day |
| Story | the velvet bow, `story.heading`, `story.photo` as a print, `story.text`; each blank line starts a new torn letter |
| Celebrations | every function between two candelabra: a cake chosen from its name (haldi, mehendi, sangeet, reception; any other name the wedding cake), name, day, time |
| Where to find us | one torn letter per `venueName`: the functions held there, address, notes (said once), Get directions, a calendar line per function, and the live map when the couple switch it on |
| What to wear | one line per function with a `dressCode`; the four sugared almonds unless the couple hide them |
| Reply | the form on a torn letter. Once saved, the letter dissolves into petals and the kit's card ("See you there" or "We'll miss you") takes the form's place, with "Change my reply" |
| Leave a wish | on its own torn letter under the reply, where the kit keeps its place |
| Photos | the album as prints, two side by side then one wide; tap to enlarge (Linksmyevent's viewer) |
| Watch live, Good to know, More from us | `livestream`, `faq`, `links` |
| Closing | the table by candlelight: the candles light one by one, the names, the date |

## The movement (the kit's own timings)

| Where | Movement | Timing |
| --- | --- | --- |
| Cover | painting lights up and its flowers sway, the framed photo comes into focus, the corner flowers grow, the names are written, petals drift | 0 to 4 s |
| Cover cake | tiers settle one by one, then the flowers open down the side | follows the scroll |
| Countdown | lace is drawn across, the number counts up | 1.8 s, 1.6 s |
| Story | bow unrolls and swings, photo comes into focus | 1.6 s, 2 s |
| Functions | candelabra rise with glowing flames; each cake comes into focus, then its card; bubbles rise from the reception tower | 1.3 s, 1.8 s, 1.5 s |
| Venue | letters come into focus | 1.6 s |
| Dress code | sugared almonds roll in | 1.5 s |
| Reply | form dissolves into 34 petals, then the thank-you card appears | 1.7 s |
| Closing | candles light one by one and flicker, names are written | 1.3 s |

After a saved reply Linksmyevent's own thank-you scene follows 2.6 s later (`thank-you.liquid`): the night table, the
velvet bow and the frame's flowers.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/peony-cake` passes all ten checks (accessibility 100; heaviest page
about 11.3 MB, of which the film is 8.1 MB). `packages/template-kit/test/peony-cake.test.ts` covers the markup and, in
a browser, the opening, Skip, the film that cannot start, the WebGL sway and its plain fallback, the cake that follows
the scroll, the reply, a `#rsvp` link, the countdown, long names, less motion and no JavaScript.
