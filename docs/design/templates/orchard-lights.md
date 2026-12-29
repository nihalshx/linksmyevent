# Orchard Lights (premium wedding design)

The owner's design from the fifth set of kits (`linksmyevent-templates.zip`, 29 Dec 2026), built in
`templates/orchard-lights/` the same day. A paper lantern hangs from a blossom branch; the camera flies past it and
down to a long table in a painted orchard. A small bird lives on the page, and the orchard turns from day to night
at the end. The owner's order: the look and the animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: the kit's two sets, **Orchard** (text
`#173F42`, headings `#B23A24`, band `#17696B`, second band `#FFD366`) and **Plum** (text `#43264A`, headings
`#A8361F`, band `#6D3A77`, second band `#FFD9A0`), both on paper `#FFFAF0`. Fonts: Mansalva headings and Nunito text
(Noto Serif Malayalam and Noto Serif Devanagari switch in by themselves), with the "easy to read" (Noto Sans, a
little larger) and "modern" (Outfit) choices at the kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/core.js` shared by three designs, `js/theme.js`). Ours keeps
it almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `ol-`, so nothing in it can touch Linksmyevent's own
  parts. The kit's ids are classes. The bird's 24 wing positions and the brushed photo mask come from
  `layout.liquid` as `--ol-bird` and `--ol-mask`.
- The sections write in Liquid what `core.js` and `theme.js` wrote in the browser. The kit's fixed order is kept
  whatever order the couple chose: each section file starts with a mark (`<!--ol:story-->`) and the layout places
  the pieces.
- The brushed edges between the colour bands are the kit's own drawings. The kit draws each from a fixed seed, so
  they never change; `sections/_edge.liquid` holds the same eight paths.
- `script.js` is the kit's movement code with the kit's numbers. It runs on GSAP, which every page already loads
  for the presets; the scroll plugin comes from `@linksmyevent/motion/scroll`.
- "Bigger text" is the kit's own larger size (21.5 px letters); the page is not zoomed.
- The kit's three sample photos of people are not shipped. Its closing line ("We can't wait to see you") is left
  out: there is no content field for it.

## The opening

A fixed block over the page (`data-part="envelope"`): the first frame of the film (`opening.webp`), "The wedding of"
(or engagement, anniversary), the names and the date in live letters, and the button "Open invitation". The names
shrink until they fit. The tap plays the film (`opening.mp4`, 8 s, copied as it came): the camera passes the lantern,
goes through the blossom and comes down to the table, which is the cover's own picture. At 0.9 s before the end the
film fades into the cover over 0.9 s while the cover's own scene starts. "Skip" shows one second after the tap. A
film that cannot start (5 s) goes to the page. The film is silent. Less motion: no opening. Without JavaScript the
page simply shows. In the couple's preview the opening is left out. A link that ends in `#rsvp` goes to the reply
after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | `people.hosts`, the names, `cover.tagline`, `mainDate`, on a sheet of paper with a brushed edge over the orchard table. Long names shrink until they fit |
| Cover photo | `cover.photo`, painted on from left to right in its own part under the cover (4 by 5). Left out without a photo |
| Countdown | "Until the big day" (or "Until we get engaged", "Until we celebrate"): days, hours, minutes, seconds on four paper lanterns. "Save the date" keeps the first function of the day. Gone from the day itself |
| Story | `story.heading`, `story.photo` (square), `story.text` in one piece that keeps the couple's line breaks |
| The celebrations | every function: a medal with one of the kit's four pictures in turn (jug, garland, cake, lantern), name, day, hours |
| Meet us here | one card for each function: day, hours, `venueName`, `address`, `notes`, Directions, Add to calendar, and the live map when the couple switch it on |
| What to wear | a swatch for each function with a `dressCode`; a tap turns it over. The four fixed colour dots unless the couple hide them |
| Reply | "Save you a seat?", the form on the yellow band. Once saved, the kit's words take the form's place ("See you there!" or "Thank you for telling us"), petals burst after a yes, and "Change my reply" brings the form back |
| Leave a wish | after the reply, where the kit keeps a place for it, on the page's paper with its own brushed edge |
| Photos | the first six album photos, one wide and then two side by side. With more, the sixth says how many more and "View all photos" opens Linksmyevent's viewer on every photo |
| Watch live, Links, Good to know | `livestream`, `links`, `faq` |
| Closing | the orchard and the names. "Report this page" and the badge stand at the foot of the picture, the place the kit keeps for them |

## The movement

| Where | What happens | Timing |
| --- | --- | --- |
| Every bird | 24 wing positions a beat; short bursts of flapping, then a glide; the body lifts as the wings push down | 0.36 to 0.43 s a beat |
| Cover | the camera travels in through the blossom and comes into focus | 4.4 s |
| Cover | the paper comes down; the names write themselves | 1.5 s from 1.5 s; written from 3.1 s |
| Cover | a bird loops across and settles | 5 s |
| Every heading | written from left to right, word by word | about 260 px a second |
| Cover and story photos | painted on from left to right | 1.5 s |
| Countdown | four lanterns drop onto the string, bounce and swing | 1.5 s, 0.12 s apart |
| The celebrations | a bird flies the route and draws the dashed line | follows scrolling |
| Colour bands | brushed edges grow and slide as they arrive | follows scrolling |
| What to wear | a swatch turns over when tapped | 0.75 s |
| Reply | petals burst after a yes | 3 s |
| Closing | the orchard turns from day to night, then stars and fireflies come out | follows scrolling; 3 s |

With less motion nothing moves and everything shows at once: the route is drawn, the bird sits still and the orchard
is at night.

## What is ours, not the kit's

- The reply form is Linksmyevent's (it saves the reply), dressed in the kit's classes. It adds the phone field, the
  "tell us by" line, the privacy line and "Change my reply".
- Photos open in Linksmyevent's viewer, not the kit's own.
- "Save the date" and "Add to calendar" use Linksmyevent's calendar files. The kit's "Save the date" made an
  all-day entry; ours keeps the first function of the day.
- The countdown runs to the first function of the day, as on every Linksmyevent page. The kit ran to midnight.
- The thank-you scene (`thank-you.liquid`): the orchard at night with the brass lantern lit on the table.
- The design lists 12 photo places (as Garden Gate does), so album photos past the six on the page reach the viewer.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/orchard-lights` passes all ten checks (accessibility 100; heaviest
page about 15 MB, of which the film is 14.7 MB and the pictures under 1 MB).
`packages/template-kit/test/orchard-lights.test.ts` covers the markup and, in a browser, the opening, Skip, the
`#rsvp` link, the route and the day-to-night closing, the reply, the countdown, the swatches, more than six photos,
long names, Malayalam, less motion and no JavaScript.
