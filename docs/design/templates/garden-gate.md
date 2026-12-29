# Garden Gate (premium wedding design)

The owner's design from the fifth set of kits (`linksmyevent-templates/garden-gate`, 29 Dec 2026), built in
`templates/garden-gate/` the same day. Closed garden gates open onto a painted garden: wisteria, hills, a border of
flowers, and goldfinches that fly over the page. The owner's order: the look and the animations are not changed, and
the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: the kit's two sets, **Bluebell** (text
`#29415A`, headings and buttons `#1F3F63`, accent `#A4481C`, tint `#E9EFF5`) and **Fern** (text `#2F4636`, headings
and buttons `#24482F`, accent `#96451F`, tint `#E8F0E6`), both on the page colour `#FBFAF5`. Fonts: Parisienne and
Spectral (Noto Serif Malayalam and Noto Serif Devanagari switch in by themselves), with the "easy to read" (Noto
Sans, a little larger) and "modern" (Outfit) choices at the kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css` with `theme.css`, `js/core.js`, `js/theme.js`). Ours keeps it
almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `gg-`, so nothing in it can touch Linksmyevent's own
  parts. The colours come from the palette in `template.json`; the bird picture comes from `layout.liquid` as
  `--gg-bird`. The kit draws on an 18 px letter; ours sets that only on pages of this design.
- The sections write in Liquid what `core.js` and `theme.js` wrote in the browser. The kit's fixed order is kept
  whatever order the couple chose: each section file starts with a mark (`<!--gg:story-->`) and the layout places the
  pieces.
- `script.js` is the kit's `core.js` and `theme.js` with the kit's numbers. It runs on GSAP with ScrollTrigger from
  `@linksmyevent/motion/scroll`. `core.js` is shared by three kits; this design carries its own copy.
- The pictures are WebP at about twice the size a phone draws them (the bird strip keeps its 24 frames, 184 px
  each). The film is the kit's file, untouched (7.6 MB).
- The kit's four sample photos of people are not shipped. Its closing line ("We can't wait to see you") is left out:
  there is no content field for it.

## The opening

A fixed block over the page (`data-part="envelope"`): the closed gates (`opening.webp`), "The wedding of" (or
engagement, anniversary), the names and the date as live words, and "Open invitation". The tap fades the words (0.55
s) and plays the film: the gates swing open, the camera glides through, goldfinches fly out and the hills appear.
0.9 s before the film ends it melts into the cover over 0.9 s, and the cover's own scene starts 0.9 s in. "Skip"
shows one second after the tap. A film that cannot start (5 s) fades to the page in 0.45 s. The film is silent. Less
motion: no opening. Without JavaScript the page simply shows. In the couple's preview the opening is left out. A
link that ends in `#rsvp` goes to the reply after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | `people.hosts`, the names (long names shrink until they fit), `cover.tagline`, `mainDate`, `cover.photo` in the arch between two goldfinches. Without a photo there is no arch |
| Countdown | "Until the big day" (or "Until we get engaged", "Until we celebrate") under the wisteria: days, hours, mins, secs, each digit rolling. "Save the date" gives the calendar file of the main function. Gone once the day is here |
| Story | `story.heading`, `story.photo` in a tilted frame with a flower, `story.text` with its line breaks |
| Celebrations | every function on the trail: a flower in turn (four flowers), name, day, time. A goldfinch draws the dotted line as the guest scrolls; a second one joins it at the end |
| Where to find us | one card for each function: day, time, `venueName`, address, notes, Directions, Add to calendar, and the live map when the couple switch it on |
| What to wear | one card to turn over for each function with a `dressCode`; the four fixed colour dots unless the couple hide them |
| Reply | Linksmyevent's form in the kit's dress. Once saved, the kit's words ("See you there!" or "Thank you for telling us") take the form's place and, after a yes, 34 petals burst |
| Leave a wish | right under the reply, where the kit keeps its place |
| Photos | the first six, one wide then two side by side; the rest ("+3", "View all 9 photos") open in Linksmyevent's viewer |
| Watch live, Links, Good to know | `livestream`, `links`, `faq` |
| Closing | the flower arch with the names inside; two goldfinches circle in |

## The movement

All from the kit, with its timings: every bird has 24 wing positions a beat (0.36 to 0.43 s), flaps in bursts and
glides. On the cover the branch drops in (1.6 s), the hills rise (2.2 s), two layers of flowers grow up (1.7 and 2
s), the pair cross the page on curved paths (4.6 and 4.9 s) and the photo, names, tagline and date sharpen from a
blur. Petals drift down the cover and the closing (11 to 18 s each). Headings, cards and photos sharpen from a blur
as they arrive. The countdown's wisteria unrolls and sways. Rows of flowers spring up from the middle (1.05 s) and
sway. A dress card turns over in 0.75 s. With less motion nothing moves, everything shows at once, the trail is
drawn and the birds sit still.

## What differs from the kit, and why

- The reply is Linksmyevent's form: it adds the phone field, the reply-by line, the privacy line and the person
  check, and its own messages replace the kit's. The number of people is the form's own field between the kit's two
  buttons. The thank-you words get a "Change my reply" button, which the kit did not have.
- "Save the date" and "Add to calendar" are links to Linksmyevent's calendar files, not files made in the browser.
  "Save the date" is the main function with its time, not an all-day entry.
- The countdown runs to the first function of the main day (Linksmyevent's own target), not to midnight.
- Photos open in Linksmyevent's viewer, not the kit's own.
- The kit's sound hook (`invitation-open`) and its `?demo`, `?noopen` test switches are left out.
- The words over the gates wait unseen until the script brings them in; if it never comes they show after 3 s.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/garden-gate` passes all ten checks (heaviest page about 8.1 MB with
the film; accessibility 100). `packages/template-kit/test/garden-gate.test.ts` covers the markup and, in a browser,
the opening, Skip, the trail, the dress cards, the reply, the countdown, long names, less motion and no JavaScript.
