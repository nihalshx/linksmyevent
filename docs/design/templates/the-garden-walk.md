# The Garden Walk (premium wedding design)

The owner's design from the kit `the-garden-walk` (an oil-painted walk through a garden, 29 Dec 2026), built in
`templates/the-garden-walk/` the same day. A flower opens, and the guest walks through a wisteria arch, a birch arch
and a flower frame to a lake pavilion; swans, painted celebrations that open one into the next, small iron gates, and
paper lanterns at night. The owner's order: the look and the animations are not changed, and the opening film matters
most.

Prefix: `gw-`. It is of the same kit family as `willow-river` and `peony-cake` (`content.js` + `page.js` +
`motion.js`, a film opening and WebGL).

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Garden walk**, the kit's only set (paper
`#F7F4F0`, text `#3A3D5C`, iris `#4C4C94`, deep indigo `#2F3074`, clay `#96502A`, lilac `#D9D6EE`). Fonts: Cormorant
Upright and EB Garamond (Manjari for Malayalam, Tiro Devanagari Hindi for Hindi), with the "easy to read" (Cormorant
Garamond headings, DM Sans text, a little larger) and "modern" (DM Sans) choices at the kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/content.js`, `js/page.js`, `js/motion.js`). Ours keeps it
almost word for word:

- `styles.css` is the kit's stylesheet with every class, id and variable prefixed `gw-`, so nothing in it can touch
  Linksmyevent's own parts. The kit's element rules (`section`, `h2`, `img`, `input`, `details`) are kept to this
  design's page with `:where(.gw-page, .gw-opening)`, which leaves their weight as it was, so every later rule of the
  kit still wins as it did. The kit's own photo box and slot marks are left out. The gate and the flower frame come
  from `layout.liquid` as `--gw-gate` and `--gw-bower`.
- The sections write in Liquid what `page.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--gw:story-->`) and the layout places the pieces.
- `script.js` is the kit's `motion.js` with the kit's numbers, on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`. The kit's own GSAP files are not shipped. Fonts come from Google Fonts.
- **The walk.** With movement the cover is 4.2 screens tall and one screen stays in view (`position: sticky`, not a
  pin, so the page always scrolls on). The kit paints it on one WebGL canvas: the lake, then the wisteria arch, the
  birch arch and the flower frame grow past as the guest scrolls, leaves sway and the water ripples. That shader is
  kept whole. Without WebGL (or if a picture cannot be read) the kit's plain layers do the same walk. The words stand
  in the kit's three acts: names, invitation line and date under the wisteria; the line above the names under the
  birch; the photo and the tagline in the flower frame.
- **Petals** follow the wind of the scroll on one canvas over the page, as in the kit.
- Pictures: all of the kit's light web pictures, as they are (7.0 MB). `opening.mp4` is the kit's file, untouched
  (5.0 MB, 8 s, 720 by 1280, with its sound track).
- The kit's four sample photos of people are not shipped. Its closing line ("The lamps will be lit for you.") is left
  out: there is no content field for it.
- The kit opens a tapped photo in its own box. Ours uses Linksmyevent's photo viewer, as every design does. The kit's
  "Add to calendar" buttons are links to the calendar file.

A few small things are ours, not the kit's. Each one only acts where the kit's own drawing did not fit:

- **The story's words** start 20 px lower. In the kit the feet of the birch arch lay over the first line.
- **A long story heading** (two lines or more) pushes the photo down, so the birch arch goes down with it. With a
  heading of one line the arch hangs where the kit hangs it.
- **What to wear.** The kit stretches its flower frame over the whole part, which it drew for five short lines. Up
  to that height (893 px) ours is the same picture. With more or longer lines the frame's two halves keep that size,
  the wisteria at the top and the foxgloves at the bottom, so no flower is pulled down over the words. On phones
  wider than 390 px the words keep the same distance from the foxgloves as at 390 px.
- **Long words.** A long word in a function's or a place's name steps down in size until it fits its line. A
  function's name, day and time step down until they fit under its painting. A very long line above the names steps
  down until it fits under the birch arch. Words that fit are untouched.
- **A link that ends in `#rsvp`** keeps the page on the cover behind the opening, then goes to the reply.

## The opening

A fixed block over the page (`data-part="envelope"`): the painted flower bud, seated exactly where the cover painting
sits, with the couple's initials above it and "Tap to open" below. The bud breathes (to 1.035 and back, 5 s) and its
heart glows (2.6 s).

A tap plays the film (`opening.mp4`, 8 s): the flower opens, its petals fly apart and the camera arrives at the
wisteria arch. **The film plays with its music**, as the kit has it: the sound starts only after the guest's tap, and
the "Sound on" button turns it off and on. "Skip" shows beside it. At 81% of the film (6.5 s) the page is handed
over: the picture melts into the cover in 1 s and the names are written. The music plays on to its last note, then
the opening is taken away. Skip fades the picture and the music in 0.7 s.

A phone that will not play sound on a tap gets the silent film (the button then says "Sound off"). The kit's own
fallback is kept: if the film cannot play within 4.5 s, the bud grows towards the guest (2.4 s), 26 petals fly and it
melts into the page.

Less motion: no opening. Without JavaScript the page simply shows. In the couple's preview the opening is left out.
While it is up the page cannot scroll and the floating buttons wait.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | the walk; names, "invite you to their wedding" (or engagement, anniversary; "invites you to the…" for one name), `mainDate`; then `people.hosts`; then `cover.photo` in an arch and `cover.tagline`. Long names shrink until they fit |
| Countdown | "Until we say yes" (or "Until the rings", "Until we celebrate") on the lake with the two swans: days, then hours, minutes, seconds. Gone after the day |
| Story | `story.heading`, `story.photo` inside the birch arch, `story.text` (each blank line starts a new paragraph). Without a photo there is no arch |
| Celebrations | the flower bank, then every function as a full painting chosen from its name (haldi, mehendi, sangeet, reception; any other name the wedding one), with its name, day and time |
| Where to find us | one arched card per `venueName`: the functions held there, address, notes (said once), Get directions, a calendar line per function, and the live map when the couple switch it on |
| What to wear | the flower frame; one line per function with a `dressCode`; the four colour petals unless the couple hide them |
| Reply | the form on a card. Once saved, the writing fades, the card folds away and leaves as a paper lantern, and the kit's thank-you ("See you there" or "We'll miss you") writes itself in, with "Change my reply" |
| Leave a wish | on its own card under the reply, where the kit keeps its place |
| Photos | the album, two side by side (arched at the top) then one wide; tap to enlarge (Linksmyevent's viewer) |
| Watch live, Good to know, More from us | `livestream`, `faq`, `links` |
| Closing | night on the same lake, the names, the date, nine paper lanterns |

## The movement (the kit's own timings)

| Where | Movement | Timing |
| --- | --- | --- |
| Cover | the walk through three arches; leaves sway, water ripples; petals follow the scroll | follows the scroll |
| Countdown | the number counts down from 40 above to today's value; the swans glide together and bob | 2.2 s; follows the scroll |
| Story | the birch arch grows in; the photo rises inside it | follows the scroll; 2.1 s |
| Celebrations | each painting fills the screen, an arch opens in it and leads to the next; petals by day (haldi, mehendi), lights by evening | 105% of a screen of scroll each |
| Venue | the two leaves of a small iron gate swing open on each card | 2.4 s |
| Dress code | the flower frame closes in; the colour petals open one by one | follows the scroll; 1.1 s |
| Reply | after sending, the writing fades, the card folds, a lantern glows and rises, the thank-you writes itself in | 2.8 s, then 4.6 s |
| Photos | rise into place; each drifts a little with the scroll | 1.5 s |
| Closing | the night scene settles; nine lanterns rise at the two sides | 14 to 27 s each, without end |

The celebrations work for any number of functions: the list is one screen that stays in view and 105% of a screen of
scroll for each walk to the next (five functions: 5.2 screens; one function: one screen and nothing to walk
through). Like the cover it is `position: sticky`, never a pin: the wheel or a finger always moves the page on. With
less motion nothing stays in view: the cover is one plain block and the functions stand one under the other.

After a saved reply Linksmyevent's own thank-you scene follows 5 s later (`thank-you.liquid`, the most the platform
waits): the lake at night with four lanterns. The kit's own lantern takes 7.4 s in all, so our scene comes over it
while it is still rising, just as the kit's thank-you begins to write. The card is there when the guest goes back.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/the-garden-walk` passes all ten checks (accessibility 100; heaviest
page about 11.8 MB, of which the film is 5.0 MB). `packages/template-kit/test/the-garden-walk.test.ts` (34 tests)
covers the markup and, in a browser, the bud, the film with its music ending on the cover, the Sound button and the
silent film, Skip, the film that cannot play, the walk on WebGL and on plain layers, the countdown and the swans, the
story's arch, the celebrations with five functions and with one, the wheel going from the top of the page to its end
(with movement and with less motion), the gates, the flower frame at 360 to 430 px with short and with many long
lines, the reply and its lantern, the lanterns of the closing, a `#rsvp` link, long names, a long story heading, less
motion and no JavaScript.
