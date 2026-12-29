# Ink and Petal (premium wedding design)

The owner's design from the kit `linksmyevent-templates/ink-and-petal` (29 Dec 2026), built in
`templates/ink-and-petal/` the same day. A couple drawn in ink waltz on the cover; the whole page is line drawings
that draw themselves, handwriting, and washes of watercolour. The owner's order: the look and the animations are not
changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours, both of the kit's sets: **Petal** (paper
`#FFFAF6`, text `#24453A`, headings and lines `#A03348`, drawings and buttons `#1D4A3B`, band `#1F4F3F`, tint
`#F8DEDB`) and **Ink** (text `#2B3558`, headings `#9A3A2A`, drawings `#26325C`, band `#2B3A6B`, tint `#E3E6F3`). The
watercolour and the dress dots keep the kit's fixed colours in both. Fonts: Mea Culpa for headings and Crimson Pro for
text (Noto Serif Malayalam and Noto Serif Devanagari switch in by themselves), with the "easy to read" (Noto Sans)
and "modern" (Outfit) choices at the kit's own sizes.

## How it was built

The kit is a plain page: `index.html`, `style.css`, `js/core.js` (shared by three kits), `js/theme.js` and
`js/lines.js` (this design's own). Ours keeps it almost word for word:

- `styles.css` is the kit's `style.css` with every name prefixed `ip-`, so nothing in it can touch Linksmyevent's own
  parts. Ids became classes, and the rules for plain tags (`h2`, `section`, `input`…) are held inside the page with
  `:where()`, which keeps the kit's own order of which rule wins. The parts of the shared sheet this design never
  draws (flip cards, the painted bird, the kit's own photo viewer) are left out.
- The colours come from the palette in `template.json`: `--bg`, `--ink`, `--accent`, and the design's own
  `--ip-deep`, `--ip-line`, `--ip-wash`, `--ip-band`. The watercolour's torn edge (a picture written into the kit's
  stylesheet) is now `assets/wash.webp`, given by `layout.liquid` as `--ip-blot`.
- The sections write in Liquid what `core.js` and `theme.js` wrote in the browser. The kit's fixed order is kept
  whatever order the couple chose: each section file starts with a mark (`<!--ip:story-->`) and the layout places the
  pieces.
- **The drawings.** `js/lines.js` holds the six drawings as strokes: path, thickness, length. They are written into
  the sections as SVG (`<path d stroke-width data-l>`), so they are there without JavaScript and the script only
  draws them: the dancing couple (159 strokes, cover), the pavilion (185, places), the bicycle (42, countdown), the
  bouquet (158, what to wear), the letter (149, reply) and the two birds (320, closing). The faint bouquet under the
  drawn one is a copy the script makes, as the kit shows it.
- `script.js` is the kit's movement code (`core.js`, then `theme.js`) with the kit's numbers. It runs on GSAP with
  ScrollTrigger from `@linksmyevent/motion/scroll`. The kit's painted-bird code is not in it: this design has no
  bird.
- The kit's three sample photos of people (`a.jpg`, `b.jpg`, `c.jpg`) and its font files are not shipped. Its
  closing line ("We can't wait to see you") is left out: there is no content field for it.

## The opening

A fixed block over the page (`data-part="envelope"`): the film's first frame (`opening.webp`), and over it, as live
words, "The wedding of" (or engagement, anniversary), the names and the date, with "Open invitation". The names
shrink until they leave the couple free. One tap fades the words (0.55 s) and plays the film (`opening.mp4`, 7.3 s,
copied as it is, silent): the ink couple waltz, the skirt becomes ribbons of ink, the ribbons become poppies and the
petals drift away. 0.9 s before its end the page's own scene starts and the film fades over 0.9 s. "Skip" fades in
one second after the tap and leaves in 0.45 s. A film that cannot start (5 s) or fails goes straight to the page.
Less motion: no opening. Without JavaScript the page simply shows. In the couple's preview the opening is left out.
A link that ends in `#rsvp` goes to the reply after the film. The film is the same green ink in both colour sets, as
in the kit.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | `people.hosts`, the names, the dancing couple, `cover.tagline`, `mainDate`. A loose double frame draws itself (1.6 s), then the couple (3.1 s); the names are written from 1.8 s; the watercolour blooms from 3.1 s. Long names shrink until they fit |
| Cover photo | `cover.photo` in its own drawn frame, under the cover sheet |
| Story | `story.heading`, `story.photo` in a small tilted frame, `story.text` |
| Celebrations | every function: day and month in a ring of the line, name, day, time. A butterfly leads one unbroken line that loops round each date as the guest scrolls |
| Where to find us | the band with the pavilion: one card for each function (name, day, time, `venueName`, `address`, `notes`), Directions and Add to calendar, and the live map when the couple switch it on |
| Countdown | "Until the big day" (or "Until we get engaged", "Until we celebrate"): a bicycle rides across with turning wheels as the guest scrolls; days, hours, mins, secs to the start of the day; "Save the date" gives an all-day calendar file. Gone from the start of the day |
| What to wear | one question for each function with a `dressCode`. Each tap writes the answer and draws its share of the bouquet; after the last, colour blooms in. The four fixed colour dots unless the couple hide them |
| Reply | the letter, then the form on the tinted band with scalloped edges. Once saved, the kit's words take the form's place ("See you there!" or "Thank you for telling us"), petals burst after a yes (3 s), then Linksmyevent's thank-you scene |
| Leave a wish | in the place the kit keeps for it, under the reply |
| Photos | the first six: one wide, then two side by side. More photos (up to twelve) open in the viewer: "+3" on the sixth and "View all 9 photos" |
| Watch live, Links, Good to know | `livestream`, `links`, `faq` |
| Closing | the frame again, the two birds draw themselves, the names are written. Then the tinted strip with the badge and "Report this page" |

## What is ours, not the kit's

- The reply form is Linksmyevent's form in the kit's classes. It adds what the platform asks: phone (optional), the
  reply-by day, the food choices the couple wrote, the privacy line, and "Change my reply" on the kit's card.
- "Add to calendar" is Linksmyevent's calendar file for the function. "Save the date" is made in the browser, as in
  the kit.
- Photos open in Linksmyevent's viewer, not the kit's.
- The thank-you scene (`thank-you.liquid`, `thank-you.css`) is new, from the design's own art: the double frame, the
  two birds, and the dancing couple with their two washes. The drawings there are the kit's own SVG files
  (`assets/birds.svg`, `assets/dance.svg`), coloured by the palette.
- "Bigger text" uses the kit's own larger size (22.5 px letters) and does not zoom the page.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/ink-and-petal` passes all ten checks (accessibility 100; heaviest page
about 1.7 MB with the film; the largest page is 60 KB of HTML after gzip, most of it the drawings).
`packages/template-kit/test/ink-and-petal.test.ts` covers the markup and, in a browser, the opening, Skip, the line
and the bicycle, the bouquet, the reply (yes and no), the countdown and "Save the date", the photo viewer, long names,
less motion and no JavaScript.
