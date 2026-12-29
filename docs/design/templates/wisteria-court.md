# Wisteria Court (premium wedding design)

The owner's design from the kit `wisteria-court-full-quality` (29 Dec 2026), built in `templates/wisteria-court/` the
same day. Painted rose drapes part onto a watercolour palace garden: wisteria, a fountain, a lily pool and two swans
that glide in and meet. The owner's order: the look and the animations are not changed, and the opening film matters
most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: the kit's two sets, **Rose** (names and
buttons `#A92558`, headings and dates `#4B5C2B`, reply band `#F7DFE0`) and **Sage** (the two swapped, reply band
`#E6EAD3`); text `#3C392B` on paper `#FBF6EC` in both. The valance follows the set. Fonts: Licorice and Alegreya
(Chilanka and Noto Serif Malayalam for Malayalam, Kalam and Noto Serif Devanagari for Hindi), with the "easy to read"
(Atkinson Hyperlegible) and "modern" (Figtree) choices at the kit's own size for the big letters (0.68).

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/app.js`, `js/scene.js`). Ours keeps it almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `wc-`, so nothing in it can touch Linksmyevent's own
  parts. Kit ids became classes (`#stage` is `.wc-stage`, `#cover` is `.wc-cover-in`). Rules on bare elements are
  held inside `.wc-page`. The colours come from the palette (`--bg`, `--ink`, `--accent`, `--on-accent`, `--second`,
  `--wash`, `--line`). The cover's picture comes from `layout.liquid` as `--wc-end` (the wide-screen backdrop).
- The sections write in Liquid what `app.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--wc:story-->`) and the layout places the pieces.
- `script.js` is the kit's `app.js` and `scene.js` with the kit's numbers. It runs on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`; the kit's own GSAP files are not shipped. The painted stage is the kit's own WebGL
  shader, kept whole inside `script.js`. With the film it is given one picture (the film's last frame) and keeps the
  water, the fountain and the wisteria moving. Without WebGL the plain picture stays, as in the kit.
- The pictures are the kit's "light for phones" files, copied as they are (about 1 MB). The film is copied as it is.
- The kit's four sample photos of the couple are not shipped. Its closing line ("Your presence is all we could wish
  for.") is left out: there is no content field for it.

## The opening

The kit's film opening (`data-opening="film"`). It lives on the cover's own stage, not on a sheet over the page: the
film (`opening.mp4`, 8 s, 720 x 1280, silent) lies over the cover's picture with its first frame as the poster
(`film-start.webp`, the closed drapes). Over it stand "The wedding of" (or engagement, anniversary), the names and
"Open invitation" (`data-part="envelope"`). Petals fall from the start.

- The tap fades the words (0.5 s) and plays the film: the drapes part, the garden paints itself in, the swans meet.
- At 5.6 s of film the names write in over it (1.5 s) and the other lines rise out of a blur. Scrolling unlocks then.
- At 8 s the film fades (0.5 s) onto the same picture and is removed. Then the scroll movement is set up.
- A second tap anywhere on the stage plays the film 2.5 times faster. There is no Skip button in the kit.
- A film that cannot play, errors, or has not started after 6 s falls back to the cover: the names write in at once.
- While the page is locked the floating buttons (song, bigger text) wait. The film is silent; the kit's
  `linksmyevent:opened` event is not needed, because the song starts only from its own button.
- Less motion: no opening, no canvas, nothing moves. Without JavaScript: no opening, the page simply shows.
- In the couple's preview the opening and the film are left out. A link that ends in `#rsvp` goes to the reply after
  the film.

The kit's other opening ("painted", drawn live from three more pictures, with green drapes for Sage) is not built:
the owner asked for the film. The film's drapes are pink in both colour sets, as the kit's notes say.

## How the content maps

| Page part        | Comes from                                                                                                                                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cover            | `people.hosts`, the names, `cover.tagline`, `mainDate`. The names shrink until they fit, whatever their length or script                                                                                                                 |
| Wreath           | `cover.photo` in the oval wreath; without a photo, the first letter of each name                                                                                                                                                        |
| Countdown        | "Counting the days": days, hours, minutes, seconds under the garland. Gone once the day is here. Without JavaScript only the days show                                                                                                  |
| Story            | `story.heading`, `story.photo` as a white-bordered print, `story.text` with its own line breaks                                                                                                                                         |
| Celebrations     | every function: a picture chosen from its name (haldi, mehendi, sangeet, wedding, reception; any other name the flower), name, day, time. A vine joins the pictures and draws itself with the scroll                                    |
| Where to find us | the kit keeps places apart from functions; ours makes one block per `venueName`: the functions held there, address, notes (said once), Get directions, one calendar button per function, and the live map when the couple switch it on |
| What to wear     | one line per function with a `dressCode`; the five fixed colour dots unless the couple hide them                                                                                                                                        |
| Reply            | Linksmyevent's form in the kit's dress on the scalloped band. Once saved, the kit's card ("Thank you", "We can't wait to see you." or "We will miss you.") takes the form's place, with "Change my reply"                               |
| Photos           | the album as the kit's reel of prints, swiped sideways; a tap opens Linksmyevent's viewer                                                                                                                                               |
| Watch from afar  | `livestream.url`, with `livestream.label` on the button ("Watch live" when empty)                                                                                                                                                       |
| Links            | `links`                                                                                                                                                                                                                                 |
| Good to know     | `faq`                                                                                                                                                                                                                                   |
| Leave a wish     | where the kit has `data-slot="wishes"`: before the closing                                                                                                                                                                              |
| Closing          | "With love", the names, flowers at both top corners, the garden path                                                                                                                                                                    |
| Under the page   | where the kit has `data-slot="footer"`: "Made with Linksmyevent" and "Report this page"                                                                                                                                                 |

The kit's switches: `data-colours` is the palette, `data-font` is `look.fonts`, `data-live-map` is
`settings.liveMap`, `data-dress-colours` is `settings.dressColours`, `data-countdown` is the countdown section being
on, `data-opening` is always the film.

## What is ours, not the kit's

- The reply form is Linksmyevent's: it adds the phone line, the "tell us by" line, the privacy line and the check
  against robots. The kit's number of people is plain writing; ours is the form's own field, dressed the same.
- The calendar buttons are links to Linksmyevent's calendar files. The photo viewer is Linksmyevent's.
- The kit was drawn with short function names. A name longer than 11 letters steps down a size (2 rem), a tall row
  keeps a little air, and the day and time lie on their own piece of paper so the vine never crosses them. Pages with
  short names look exactly as the kit.
- A few more spellings find the kit's pictures (Hindi and Malayalam words for haldi, mehendi, sangeet, wedding,
  reception).
- The thank-you scene (`thank-you.liquid`): the garden with the swans, the rose garland dropping in, flowers at both
  lower corners.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/wisteria-court` passes all ten checks (heaviest page about 2.5 MB
with the film; accessibility 100). `packages/template-kit/test/wisteria-court.test.ts` covers the markup and, in a
browser, the opening and its timing, the faster second tap, a film that cannot play, the painted stage and petals,
the vine, the reply, the countdown, less motion, long names at 360 and 430 px, and no JavaScript.
