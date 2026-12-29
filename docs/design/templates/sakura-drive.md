# Sakura Drive (premium wedding design)

The owner's design from the kit "Sakura Drive" (29 Dec 2026), built in `templates/sakura-drive/` the same day. A ride
through a spring town: blossoms cover the windscreen of a yellow convertible, the wipers sweep them away, the view
moves out through the glass, and the couple drive ahead of the guest along one road, past every part of the
invitation. The owner's order: the look and the animations are not changed.

Made for: wedding first, then engagement and anniversary. Tier: **premium**. Colours: **Sakura Drive**, the kit's only
set (cream `#FEF5EE`, dark plum text `#57384A`, plum names `#7A2F55`, rose headings `#BC4470`, blossom pink lines).
Fonts: MonteCarlo and EB Garamond (Noto Serif Malayalam for Malayalam, Tiro Devanagari Hindi for Hindi), with the
kit's own "easy to read" (Mukta, a little larger) and "modern" (Jost) choices at the kit's sizes.

## How it was built

The kit is one file (`preview/index.html`): its stylesheet, its script and its sample words. It does not use GSAP;
everything moves on the browser's own animations and two canvases. Ours keeps it almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `sd-`. Kit ids are classes here, written
  `.sd-name:not(#_)` so each rule keeps the weight an id had and wins or loses as it does in the kit. Bare element
  rules (`h2`, `p`, `form`) are held to the page with `:where()`, which adds no weight. The lawn, the paving, the
  petrol pump and the cover picture come from `layout.liquid` as `--sd-lawn`, `--sd-paving`, `--sd-pump` and
  `--sd-hero`. "Fitted to Linksmyevent" at the end of the file holds what was added.
- The sections write in Liquid what the kit's script wrote in the browser. The kit's fixed order is kept whatever
  order the couple chose: each section file starts with a mark (`<!--sd:story-->`) and the layout places the pieces.
- `script.js` is the kit's script with the kit's numbers. It imports only `prefersReducedMotion`. The petals and the
  blossoms it draws come from the design's own `assets/` (the folder's address is on `<main data-sd-a>`).
- Pictures: the kit's lossless WebP files (39 MB) are shipped as lossy WebP at about twice the size a phone draws
  them (1.5 MB in all). Nothing a picture shows is changed.
- The kit's two sample photos of the couple are not shipped. Its closing line ("Drive safely. Come hungry.") is left
  out: there is no content field for it. The kit's scrolling album, which its page never shows, is left out too.
- The kit's `text` switch (normal, big) is Linksmyevent's "Bigger text": the letters grow by a quarter and the page
  is not zoomed. The kit's `window.onReply` hook is replaced by Linksmyevent's reply form.

## The opening

This kit has no film. The opening is animated in the page (`data-part="envelope"`): a fixed picture of the car's
dashboard with an empty windscreen, and the page itself behind the glass. Blossoms cover the whole windscreen and
tremble (a canvas: whole blossoms over single petals, each with its own shadow); now and then one drops. The key with
the couple's first letters swings from its ribbon. There is no instruction text: a tap anywhere starts it.

On the tap the key swings, the radio lights up, and two wipers make four strokes (1.05 s, 0.95 s, 0.9 s, 0.9 s). Every
petal is its own piece: the wipers push them along, they drop off the end of each stroke and the wind takes the rest.
The names stand in the middle of the glass. Then the view moves out through the windscreen (1.9 s) while the town and
the names rise to their own place, the page is free to scroll, and the car comes out of the house and down the
painted street. About 6.3 s from the tap. The kit has no Skip, so there is none.

While the opening is up the page cannot scroll (`html.sd-locked`) and Linksmyevent's floating buttons wait. Less
motion: no opening. Without JavaScript the page simply shows. In the couple's preview the opening is left out. A link
that ends in `#rsvp` goes to the reply after the opening.

## The road

The heart of the design, and the kit's own code (`afterFit`, `plant`, `place` in `script.js`). Nothing about it is
fixed in the markup: the script measures where the stops have landed and draws from that.

- **Stops.** Every part on the road is a `<section class="sd-stop">`. The layout gives them alternate sides, the
  first on the right. A missing part writes no stop, so the road closes up; every function is one more stop, so the
  road gets longer.
- **The road** starts on the street painted on the cover, takes over at the cover's bottom edge, passes every stop on
  its free side in long curves and goes out through the garden gate. It is drawn as five SVG paths (shadow, kerb,
  top, the joints of the kerb, the inner line) and the paving picture cut to the same shape. Fallen petals lie on
  it, always the same ones.
- **The green.** For every stop the page holds three trees and three small things (bougainvillea, pots, a lamp).
  Each looks for free grass at the outer edge of the page and has to keep clear of the road, of every stop and of
  the other plants. One that finds no room stays away.
- **The car** is a button with three drawings (from the left, from the right, from the front), chosen by the way the
  road bends. It follows the scroll, comes to rest a little below the middle of the screen, leans into the bends and
  stops in front of the gate. A tap makes it hop and throws up petals.
- The road is drawn again when the page changes width, when the fonts arrive and when "Bigger text" or the font
  choice changes the height of the stops.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | the street; `people.hosts`, the names with "and" between them, `mainDate` (day, month, year) and `city`. Long names get a little smaller, then the sky above the town grows |
| Photo and tagline | the first stop: `cover.photo` in a white frame, `cover.tagline` under it |
| Countdown | "Days to go": days, hours, minutes, seconds on a petrol pump. Gone after the day |
| Celebrations | "The celebrations", "The engagement" or "The anniversary". Every function is its own stop with its own place: the name picks it from the kit's lists (bandstand for music and dancing, pergola for the ceremony, long table for dinner and reception, courtyard for haldi and mehendi, cafe for welcome drinks; English, Hindi, Malayalam and Tamil words); any other name takes the next free place. Name, day, time ("onwards" with no end), venue and address, notes, Directions, Add to calendar, and the live map when the couple switch it on and the page server has a Maps key |
| What to wear | one stop beside the dress shop: one line for every function that has a `dressCode` |
| The story | `story.photo` in a frame, `story.heading`, `story.text` |
| Photos | the whole album as a pile of prints: swipe, the two buttons or the arrow keys. A plain tap on the top print opens Linksmyevent's viewer |
| Reply | behind the gate, one card on the grass. Once saved, the card stays, its words change to "Thank you, we have your reply" with the couple's car, petals fly up, and "Change my reply" brings the form back |
| One card | after the fountain: watch live, links, good to know (`livestream`, `links`, `faq`) |
| Leave a wish | under the card, in the reply's dress |
| Closing | the same street in the evening with the names, then "Made with Linksmyevent" and "Report this page" on the dark strip |

## Movement

- Words: headings are written from left to right, lines rise, each as it comes on screen.
- The car drives with the scroll; its drawings bob a little, as an engine does.
- A few loose petals fall in front of everything, blown harder by fast scrolling.
- The trees move gently; rings open on the water of the fountain.
- Reply saved: the card fades (0.35 s), changes height (0.8 s), and petals fly up from the car. Linksmyevent's own
  thank-you scene follows after 2.6 s: the street of the cover, the car coming down it, and falling petals.

With less motion: no opening, no petals, nothing moves. The road and the trees are still drawn, and the car stands at
the start of the road.

## Fitted to Linksmyevent (small changes to the kit)

- The page is silent, so the kit's two notes of an old horn are left out. The car still hops and throws petals.
- "Send reply" is the kit's dark button. The kit's stylesheet has a rose rule for it that never applies in the kit.
- A photo in a frame keeps the frame's 3 to 4 shape whatever size the couple's photo has.
- "Add to calendar" is Linksmyevent's calendar link, in the kit's dress. The reply has Linksmyevent's phone field
  and privacy line.
- Without JavaScript the hours, minutes and seconds of the pump are hidden and the days show.

Two things are the kit's own and were kept as they are. Where the painted street fans out into the drawn road, the
first bush stands on the edge of the paving. And with very long names the grown sky makes the names' margins a hair
larger, so the last line can sit a pixel or two lower than the kit aims for.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/sakura-drive` passes its checks (heaviest page about 1.5 MB).
`packages/template-kit/test/sakura-drive.test.ts` covers the markup and, in a browser, the opening and its handover,
`#rsvp`, the road (no words, pictures or trees on it at 360, 390 and 430 px, with five functions, long names and
Malayalam), its length, the car on the road, the tap on the car, the prints, the reply, the countdown, "Bigger text",
long names, less motion and no JavaScript.
