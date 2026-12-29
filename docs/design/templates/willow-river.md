# Willow River (premium wedding design)

The owner's design from the kit `willow-river` (an oil-painted river at dawn, 29 Dec 2026), built in
`templates/willow-river/` the same day. A curtain of willow parts onto a painted river: willow branches, blue irises,
a flower wreath round the photo, embroidered linen cards and a small watercolour for each function. The owner's
order: the look and the animations are not changed, and the opening film matters most.

Prefix: `wr-`. It is of the same kit family as `peony-cake` (`page.js` + `motion.js`, living pictures on WebGL).

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Willow river**, the kit's only set (cream
paper `#FDF9EE`, deep teal text `#3F5159`, river blue `#466E80`, iris `#3B3F74`, rose `#B9566E`, sage `#E3EADD`).
Fonts: Italianno and EB Garamond (Manjari for Malayalam, Tiro Devanagari Hindi for Hindi), with the "easy to read"
(Cormorant Garamond headings, DM Sans text, a little larger) and "modern" (DM Sans) choices at the kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/page.js`, `js/motion.js`). Ours keeps it almost word for word:

- `styles.css` is the kit's stylesheet with every class, id and variable prefixed `wr-`, so nothing in it can touch
  Linksmyevent's own parts. The kit's element rules (`section`, `h2`, `img`, `input`, `details`) are kept to this
  design's page with `:where(.wr-page, .wr-opening)`, which leaves their weight as it was, so every later rule of the
  kit still wins as it did. The kit's own photo box and slot marks are left out. Pictures come from `layout.liquid` as
  `--wr-<name>`.
- The sections write in Liquid what `page.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--wr:story-->`) and the layout places the pieces.
- `script.js` is the kit's `motion.js` with the kit's numbers, on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`. The kit's own GSAP files are not shipped. Fonts come from Google Fonts.
- **The living pictures.** The kit paints its five scenes (dawn, water, bridge, meadow, dusk) on one hidden WebGL
  canvas: each paints itself in from the cream paper when it is reached (3 s), then its leaves sway and its water
  ripples, and the lantern of the dusk scene flickers. That code is kept whole inside `script.js`, with the kit's
  fallback: without WebGL (or if the picture cannot be read) the plain painting fades in.
- Pictures: the five paintings, the willow curtain, the sprig, the linen and the ribbon keep the kit's files. The
  wreath, the irises, the blossom branch and the five watercolours are WebP at about twice the size a phone draws
  them. 4.8 MB in all. `opening.mp4` is the kit's file, untouched (8.9 MB).
- The kit's six sample photos of people are not shipped. Its closing line ("Thank you for drifting this way.") is
  left out: there is no content field for it. The film's sound switch is left out: the film is silent.
- The kit opens a tapped photo in its own box. Ours uses Linksmyevent's photo viewer, as every design does. The kit's
  "Add to calendar" buttons are links to the calendar file.

Three small things are ours, not the kit's:

- **A fix.** Without WebGL the kit forgot to show the plain cover painting after the opening, so the cover stayed
  empty. Ours shows it (`Living.show` in `script.js`).
- **More than five dress lines.** The kit was drawn for five functions. With six or more "What to wear" lines the
  mist of the meadow reaches down to the last line (`.wr-many`), so no word stands on the painted flowers. Up to five
  lines the page is the kit's.
- **A long word in a name** (a function, a place) steps down in size until it fits its line, so it is never broken in
  two. Names that fit are untouched.

## The opening

A fixed block over the page (`data-part="envelope"`): the willow painting blurred behind, thirty strands of the same
painting hung in two rows over it, the grass bank at the bottom, and the linen card with the ribbon, the names and
"Tap to open". The strands sway in the breeze and lean after the guest's finger. The card rises into view (1.8 s) and
hangs gently.

A touch anywhere lifts the card (1 s) and plays the film (`opening.mp4`): the willow parts and petals fly past. From
2.9 s of film the picture glides (1.7 s) to exactly where the same painting stands on the cover. At 4.65 s of film
the page is handed over and the opening fades for 1.1 s while the cover's own scene starts. "Skip" shows while it
plays (0.6 s fade).

The kit's own fallback is kept: if the film cannot start within 3 seconds, the strands part on their own (3.1 s, the
outer ones a little later), 26 petals fly from the middle, the bank sinks and the blur clears.

Less motion: no opening. Without JavaScript the page simply shows. In the couple's preview the opening is left out.
While it is up the page cannot scroll and the floating buttons wait. A link that ends in `#rsvp` goes to the reply
after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | the river at dawn; `people.hosts`, `cover.photo` in the flower wreath, the names, "invite you to their wedding" (or engagement, anniversary; "invites you to the…" for one name), `mainDate`, `cover.tagline`. Without a photo the wreath is left out. Long names shrink until they fit |
| Countdown | "Until we say yes" (or "Until the rings", "Until we celebrate") on the painted water: days, then hours, minutes, seconds. Gone after the day |
| Story | the willow sprig, `story.heading`, `story.photo` as a tilted print, `story.text` on one linen card (each blank line starts a new paragraph), the irises. A story with a photo and no words has no card and no irises |
| Celebrations | the blossom branch, then every function: a watercolour chosen from its name (haldi, mehendi, sangeet, reception; any other name the wedding arch), name, day, time |
| Where to find us | the painted bridge, then one linen card per `venueName`: the functions held there, address, notes (said once), Get directions, a calendar line per function, and the live map when the couple switch it on |
| What to wear | the meadow; one line per function with a `dressCode`; the four colour dots unless the couple hide them |
| Reply | the form on a linen card under the ribbon. Once saved, the writing fades, the same card folds down and the kit's thank-you ("See you there" or "We'll miss you") writes itself in, with "Change my reply" |
| Leave a wish | on its own linen card under the reply, where the kit keeps its place |
| Photos | the willow sprig, then the album as prints, two side by side then one wide; tap to enlarge (Linksmyevent's viewer) |
| Watch live, Good to know, More from us | `livestream`, `faq`, `links` |
| Closing | the river at dusk with the lantern on the boat, the names, the date |

## The movement (the kit's own timings)

| Where | Movement | Timing |
| --- | --- | --- |
| Cover | leaves sway, water ripples, petals drift; the wreath comes into focus and hangs gently, the names are written | 0 to 4 s |
| All painted scenes | paint themselves in as they are reached, then sway and ripple; slow camera move | 3 s; follows the scroll |
| Countdown | number counts up | 2.4 s |
| Story | willow sprigs grow down, photo and linen come into focus, irises drift in and sway | 3 s, 2 s, 1.9 s |
| Functions | each watercolour is painted in from the middle, then floats gently | 2.8 s |
| Venue | linen cards come into focus | 1.6 s |
| Dress code | colour dots appear one by one | 1.6 s |
| Reply | ribbon unrolls; after sending, the writing fades, the linen card folds down, the thank-you writes itself in and 16 petals drift past | 2.2 s; 2 s |
| Photos | come into focus one after another | 1.8 s |
| Closing | dusk paints in, the lantern flickers, names are written | 3 s |

After a saved reply Linksmyevent's own thank-you scene follows 4.4 s later (`thank-you.liquid`): the river at dusk,
the ribbon, the blossom branch and the irises.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/willow-river` passes all ten checks (accessibility 100; heaviest page
about 13.7 MB, of which the film is 8.9 MB). `packages/template-kit/test/willow-river.test.ts` covers the markup and,
in a browser, the opening and the film settling onto the cover, the strands following a finger and a touch anywhere,
Skip, the film that cannot start, the WebGL scenes and their plain fallback, the pictures that are painted in as the
guest scrolls, the reply, a `#rsvp` link, the countdown, long names, less motion and no JavaScript.
