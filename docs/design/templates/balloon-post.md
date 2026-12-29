# Balloon Post (premium birthday design)

The owner's design from the kit "Balloon Post" (29 Dec 2026), built in `templates/balloon-post/` the same day. A
hot-air balloon carries the guest up through candy-coloured clouds, from morning to starlight. It is the first
birthday design: the kit's notes say "For: Birthday, for a child". The owner's order: the look and the animations
are not changed, and the opening film matters most.

Made for: birthday only. Tier: **premium**. Colours: **Balloon Post**, the kit's only set (peach `#F8CDB4`, sky
`#BFDDEE`, blush `#F6D8E2`, lilac `#8E86C4`, raspberry headings `#B0405C`, plum text `#57405F`). Fonts: Caprasimo
and Nunito (Mukta for Hindi, Noto Serif Malayalam for Malayalam), with the kit's own "easy to read" (Mukta, a
little larger) and "modern" (Jost) choices at the kit's sizes.

## A birthday page

- One name: `people.primary`, with `people.hosts` above it ("Hosted by Neha and Vikram"). There is no second name.
  A page with two names (twins, or a wedding sample) still draws: both names on the cover with "&" between them,
  and both at the end.
- The content has no field for the age. The kit shows the age only inside its sample words ("Somebody is turning
  five", "Five already"), which are the tagline and the story heading. Nothing was invented for it.
- The events are headed "The party" (the kit's word for a birthday). The kit's words for the other occasions are
  kept: "The shower", "The engagement", "The anniversary", "The celebrations".
- The reply's privacy line says the reply is shared with the child's family ("Aarav's family"), not with the child.

## How it was built

The kit is one file (`preview/index.html`): its stylesheet, its script and its sample words. It does not use GSAP;
everything moves on the browser's own animations and two canvases. Ours keeps it almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `bp-`. Kit ids are classes here, written
  `.bp-name:not(#_)` so each rule keeps the weight an id had and wins or loses as it does in the kit. Bare element
  rules (`h2`, `p`, `form`) are held to the page with `:where()`, which adds no weight. "Fitted to Linksmyevent" at
  the end of the file holds what was added.
- The sections write in Liquid what the kit's script wrote in the browser. The kit's fixed order is kept whatever
  order the family chose: each section file starts with a mark (`<!--bp:story-->`) and the layout places the pieces.
  The layout also writes the kit's fifteen clouds, with the kit's own sums for their size, place and speed.
- `script.js` is the kit's script with the kit's numbers. It imports only `prefersReducedMotion`.
- The kit's two sample photos of the child are not shipped. Its closing line ("See you above the clouds!") is left
  out: there is no content field for it. Parts of the kit's shared code that this kit never calls are left out too.
- The kit's `text` switch (normal, big) is Linksmyevent's "Bigger text": the letters grow by a quarter and the page
  is not zoomed. The kit's `window.onReply` hook is replaced by Linksmyevent's reply form.
- Pictures: seven WebP files, 564 KB together, at about twice the size a phone draws them. The film is copied as it
  came.

## The opening

A fixed block over the page (`data-part="envelope"`): the teddy in the balloon basket (`opening-first.webp`, which
lies exactly on the film's first picture) and a soft ring that shows where to tap. There are no instruction words,
as in the kit; the whole picture is one button named "Open the invitation" for people who cannot see the ring. One
tap plays the film (`opening.mp4`, 720 x 1280, 8 s, copied as it came, silent): the balloon rises, the clouds open
like curtains, the teddy waves at the cloud town, and the view glides past the basket onto the cover picture. At
6.5 s the page takes over: the film fades over 1.1 s onto the cover (`hero.webp`, the film's last picture, in the
film's own place) and the hosts' line, the name and the date arrive one after another. The kit has no Skip, so
there is none. A film that ends, fails, has not started after 4 s or runs past 15 s gives way to the page. Less
motion: no opening. Without JavaScript the page simply shows. In the family's preview the opening is left out. A
link that ends in `#rsvp` plays the film first and then goes to the reply.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | the cloud town; `people.hosts`, the name, `mainDate` (day, month, year) and `city`. A long name shrinks until the sky above the town holds it |
| Photo and tagline | the first stop in the sky: `cover.photo` as an instant print, `cover.tagline` under it |
| Days to go | days, hours, minutes, seconds on a row of four kites. Gone after the day |
| The party | every function on its own floating cloud: name, day, time ("onwards" with no end), venue and address, notes, dress code, Directions, Add to calendar, and the live map when the family switch it on and the page server has a Maps key. The picture comes from the function's name (the kit's lists): cake, puppet theatre or table; another name takes the next picture that is free |
| The story | `story.photo` as a print, `story.heading`, `story.text` |
| Photos | the whole album as instant prints in a row that slides sideways. A tap opens Linksmyevent's viewer |
| Reply | the form on an airmail letter with the balloon on its stamp. Once saved, the letter stays, its words change to "Thank you, we have your reply" with the balloon rocking beside them, and "Change my reply" brings the form back |
| Cards | watch live, links, good to know (`livestream`, `links`, `faq`): one card each, as in the kit |
| Leave a wish | on its own card under them, where the kit has `data-slot="wishes"` |
| Closing | night over the cloud town with stars and the name, then "Made with Linksmyevent" and "Report this page" where the kit has `data-slot="footer"` |

## Movement

- The balloon travels down the sky with the scroll and changes sides between stops (it eases across in the last
  half screen before each stop, leans into the turn and bobs). It flies behind the words and stops above the reply.
- Fifteen clouds drift at four speeds (6, 11, 16 and 21 parts in 100 of the scroll).
- Each event's cloud rocks (2.6 s) and the four kites sway (1.5 s).
- Twenty pieces of paper confetti fall over the page and are blown by the scroll. Forty-six stars twinkle over the
  town at the end.
- Words: headings pop up (1.3 s), lines rise (1 s), each as it comes on screen.
- Reply saved: the letter fades (0.35 s) and changes height (0.8 s), about 1.2 s in all, and the balloon rocks beside
  the thank-you for as long as it shows. Linksmyevent's own thank-you scene follows after 2.6 s: the cloud town, two
  clouds coming in from the sides and the balloon rising.

With less motion: no opening, no balloon in the air, no confetti and no stars, nothing moves, every word is
readable.

## Fitted to Linksmyevent (small changes to the kit)

- The ring's widening pulse is the kit's `tapring`. The kit wrote it as CSS keyframes; the checker allows none, so
  `script.js` runs the same pulse (1.9 s, ease-out) on a small element inside the ring.
- An event's words always stand in front of its rocking cloud (`.bp-fn` is lifted one layer). In the kit the cloud's
  lower edge could lie over the first line of a name.
- A film that has not started after 4 s gives way to the page (the kit waits 15 s).
- With no reply on the page the balloon flies down to the next card, or to the end of the sky.
- "Add to calendar" is Linksmyevent's calendar link, in the kit's dress. The reply has Linksmyevent's phone field
  and privacy line, and its people count is the form's own number field in place of the kit's `<output>`.
- Times are written by Linksmyevent ("4:00 pm"); the kit wrote "4 pm".

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/balloon-post` passes all ten checks (accessibility 96; heaviest page
about 10 MB, of which the film is 9.5 MB). `packages/template-kit/test/balloon-post.test.ts` covers the markup and,
in a browser, the opening and its handover, a film that cannot load, a `#rsvp` link, the balloon changing sides, the
clouds, kites and confetti, pictures clear of words at 360 to 430 px with five events, long names and Malayalam,
the reply, the countdown, the prints, "Bigger text", less motion, two names, no photos and no JavaScript.
