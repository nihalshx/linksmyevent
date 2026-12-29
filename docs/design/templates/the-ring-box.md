# The Ring Box (premium engagement design)

The owner's design from the kit "The Ring Box" (29 Dec 2026), built in `templates/the-ring-box/` the same day. One
sheet of blush paper with real things laid on it: cut flowers, a gold heart, a locket, a band of diamonds. A velvet
ring box opens in the film. The owner's order: the look and the animations are not changed, and the opening film
matters most.

Made for: engagement first, then wedding and anniversary. Tier: **premium**. Colours: **Blush paper**, the kit's only
set (paper `#F8EBE3`, mahogany text `#5A3236`, wine headings `#8E2F3B`, peony coral `#E98A78`, fine gold line
`#C79A56`). Fonts: Pinyon Script and Cormorant Garamond (Noto Serif Malayalam for Malayalam, Tiro Devanagari Hindi for
Hindi), with the kit's own "easy to read" (Mukta, a little larger) and "modern" (Jost) choices at the kit's sizes.

## How it was built

The kit is one file (`preview/index.html`): its stylesheet, its script and its sample words. It does not use GSAP;
everything moves on the browser's own animations, two canvases and one WebGL picture. Ours keeps it almost word for
word:

- `styles.css` is the kit's stylesheet with every name prefixed `rx-`. Kit ids are classes here, written
  `.rx-name:not(#_)` so each rule keeps the weight an id had and wins or loses as it does in the kit. Bare element
  rules (`h2`, `p`, `form`) are held to the page with `:where()`, which adds no weight. The paper comes from
  `layout.liquid` as `--rx-ground`. "Fitted to Linksmyevent" at the end of the file holds what was added.
- The sections write in Liquid what the kit's script wrote in the browser. The kit's fixed order is kept whatever
  order the couple chose: each section file starts with a mark (`<!--rx:letter-->`) and the layout places the pieces.
- `script.js` is the kit's script with the kit's numbers. It imports only `prefersReducedMotion`. No file other than
  the page's own is downloaded for it.
- The kit's two sample photos of the couple are not shipped. Its closing line ("Bring your dancing shoes.") is left
  out: there is no content field for it. Parts of the kit's shared code that this kit never calls (things in the
  air, the sparkle burst, the scrolling album, a coded opening) are left out too.
- The kit's `text` switch (normal, big) is Linksmyevent's "Bigger text": the letters grow by a quarter and the page
  is not zoomed. The kit's `window.onReply` hook is replaced by Linksmyevent's reply form.

## The opening

A fixed block over the page (`data-part="envelope"`): the closed velvet box on silk (`opening.webp`) and "Open the
box". One tap plays the film (`opening.mp4`, 720 x 1280, 8 s, copied as it came, silent): the lid lifts, the diamond
catches the sun, the bouquet blooms around the box and the camera comes to rest on the cover. At 6.1 s the page takes
over: the film fades over 1.1 s onto the cover, which is the film's last picture in the film's own place, and the
hosts, the names and the date are written one after another. The kit has no Skip, so there is none. A film that
ends, fails, has not started after 4 s or runs past 15 s gives way to the page. Less motion: no opening. Without
JavaScript the page simply shows. In the couple's preview the opening is left out. A link that ends in `#rsvp` goes
to the reply after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | the film's last picture; `people.hosts`, the names, `mainDate` (day, month, year) and `city`. Long names shrink until the cover holds them. The silk moves under the finger |
| Save the date | `mainDate` on porcelain (weekday, month, day, year) under a gold leaf heart with the first letters of the names. The guest rubs the gold away (it gives way at 45 percent) or taps "Rub the gold, or tap here" |
| The story | `story.heading`, `story.text`, `story.photo`, beside a stem of sweet peas |
| Locket | hangs from the garland. `cover.photo` behind the front, one more photo from the album on the back half (the first album photo that is not the cover photo; with the album off, the cover photo twice). Without a cover photo the first two album photos. `cover.tagline` under it. Opens by itself after a moment, and with every tap |
| Celebrations | "The engagement", "The celebrations" or "The anniversary". Every function beside its own flower, in the kit's three rows, which repeat (peony on the right, ranunculus on the left, sweet pea on the right): name, day, time ("onwards" with no end), venue and address, notes, dress code, Directions, Add to calendar, and the live map when the couple switch it on and the page server has a Maps key |
| Countdown | "Counting the days": days, hours, minutes, seconds in a band of diamonds inside a crescent of flowers. Gone after the day |
| Photos | the whole album as a pile of prints: swipe, the two buttons or the arrow keys. A plain tap on the top print opens Linksmyevent's viewer |
| Reply | the form inside a fine gold arch. Once saved, the card stays, its words change to "Thank you, we have your reply" with the ring, and "Change my reply" brings the form back |
| One card | watch live, links, good to know (`livestream`, `links`, `faq`) |
| Leave a wish | under the card, in the reply's dress |
| Closing | the names above a bed of flowers, then "Made with Linksmyevent" and "Report this page" on the same paper |

## Movement

- Cover: the silk moves by itself and under the finger (WebGL; without WebGL the plain picture stays).
- Words: headings are written from left to right, lines rise, each as it comes on screen.
- Stems grow from the foot upward (2.6 s) and then move a little in the air; the two blooms by the heart open where
  they lie; the wreath turns into place.
- The locket and the garland swing a little. The locket's front turns on its hinge (1.5 s).
- One stone of the band flashes with every second, small glints in between.
- Reply saved: the card fades (0.35 s), changes height (0.8 s), and the ring arrives (1.5 s). Linksmyevent's own
  thank-you scene follows after 2.6 s: the paper, the garland, the ring and the flowers.

With less motion: no opening, the gold is already off the heart, the locket is open, nothing moves.

## Fitted to Linksmyevent (small changes to the kit)

- The gold leaf is laid again only when the heart changes width. In the kit any resize lays it again, and a phone's
  address bar would undo the rubbing.
- "Send reply" is the kit's dark button. The kit's stylesheet has a wine rule for it that never applies in the kit.
- The kit alternates sides by row, which from the fourth function on laid a flower over the words. The kit's three
  rows repeat instead, and from the fourth function on the words beside a peony are a little narrower (53 instead of
  62 parts in 100). The first three rows are the kit's, untouched.
- A film that has not started after 4 s gives way to the page (the kit waits 15 s).
- "Add to calendar" is Linksmyevent's calendar link, in the kit's dress. The reply has Linksmyevent's phone field
  and privacy line.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/the-ring-box` passes all ten checks (accessibility 100; heaviest page
about 10.5 MB, of which the film is 9.5 MB). `packages/template-kit/test/the-ring-box.test.ts` covers the markup
and, in a browser, the opening and its handover, the gold heart, the locket, the stems, the prints, the reply, the
countdown, "Bigger text", long names, less motion and no JavaScript.
