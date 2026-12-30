# Painted Lotus (premium wedding design)

The owner's design from the kit `painted-lotus-FINAL` (30 Dec 2026), built in `templates/painted-lotus/` the same
day. A living oil painting: a lotus bud opens at sunrise and the names appear, then the guest scrolls through painted
scenes with painted objects in front of them (a lace heart, a porcelain plate, a calendar page, a gold frame, a
dove with a letter, small framed paintings, a silk bow, carved oval frames), until evening comes, the lotus closes
and two swans meet. The owner's order: the look and the animations are not changed, and the opening film matters
most.

Made for: wedding, engagement, anniversary. Tier: **premium**. A light design. Colours: the kit's two sets, **Dawn**
(canvas `#F5EDE3`, text `#3F2F4D`, dates and focus `#8A4A68`, buttons and dark rooms `#54406A`, text on them
`#FDF1EC`, cards `#FFFAF5`, field lines `#93809F`, gold lines `#B89A63`) and **Pond** (`#F0EFE4`, `#234039`,
`#8A4A5E`, `#2F5850`, `#F6F4EA`, the same cards and gold, lines `#7D968C`). The paintings are the same in both.
Fonts: Italianno and Spectral (Chilanka and Noto Serif Malayalam for Malayalam, Kalam and Noto Serif Devanagari for
Hindi), with the "easy to read" (Atkinson Hyperlegible) and "modern" (Figtree) choices at the kit's own size for the
big letters (0.68).

## How it was built

The kit is a plain page (`index.html` with the couple's content as JSON, `style.css`, `js/app.js`). Ours keeps it
almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `lo-`, so nothing in it can touch Linksmyevent's own
  parts. Kit ids became classes (`#stage` is `.lo-stage`, `#cover` is `.lo-cover-in`, `#phone` is `.lo-page`,
  `#invite` is `.lo-invite`, `#with` is `.lo-with`, `#more` is `.lo-more`). Rules on bare elements are held inside
  `.lo-page`. The colours come from the palette (`--bg`, `--ink`, `--soft`, `--paper`, `--deep`, `--on-deep`,
  `--line`, `--gilt`). Pictures used in CSS come from `layout.liquid` as `--lo-canvas`, `--lo-letter` and
  `--lo-lace`.
- The sections write in Liquid what `app.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--lo:story-->`) and the layout places the pieces.
- `script.js` is the kit's `app.js` with the kit's numbers. It runs on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll` (the same GSAP version as the kit's, 3.15.1); the kit's own GSAP files are not
  shipped.
- The kit has four CSS `@keyframes` loops. Designs may not carry `@keyframes`, so `script.js` runs the same loops
  with the browser's own animation call, with the same stops and times: the five petals that fall across the cover
  (`fall`: 19 to 26 s each, started 0 to 16 s ago), the four petals that bob on the pond (`bob`: 6 s there and back),
  the lace heart that sways (`sway`: 1.6 degrees each way, 7 s) and the soft light that comes up behind the cover's
  words (`glow`: 1.4 s, once).
- **Every part is a painted scene.** The painting (`sc-*.webp`) is held still behind the part (`position: sticky`,
  as tall as the screen) while the objects scroll over it. Its top edge melts into the scene before. As the guest
  passes, it grows by a tenth, tied to the scroll. This is the kit's own CSS and code, unchanged.
- The pictures are the kit's "light for phones" files, copied as they are: they are already about twice phone size
  (scenes 900 px wide, the cover 1080 px). 36 pictures, 4.2 MB in all. The film is copied as it is (2.3 MB).
- The kit's four sample photos of the couple are not shipped. Its closing line ("Every picture needs its people.
  Please be in ours.") is left out: there is no content field for it.

## The opening

The kit's film opening (`data-opening="film"`). It lives on the cover's own plate, not on a sheet over the page. The
plate keeps the 9:16 picture whole. The lotus bud before sunrise (`film-start.webp`) and the film (`opening.mp4`,
7.5 s, 720 x 1280) lie over the open lotus at sunrise (`cover.webp`). Over them stand the names and "Open
invitation" (`data-part="envelope"`).

- Before the tap the names write in (from 0.3 s, 1.6 s long), then the button rises (0.9 s later).
- The tap fades the words (0.5 s) and plays the film: the bud opens, light spreads, petals rise, the sun comes up.
- At 6 s of film the names write in over it (1.6 s), the other lines rise out of a blur and the falling petals come
  in. Scrolling unlocks then.
- At 7.25 s the film fades (0.6 s) onto the same picture and is removed, with the bud under it.
- A second tap anywhere on the stage plays the film 2.5 times faster. There is no Skip button in the kit.
- A film that cannot play, errors, or has not started after 5 s gives way to the kit's own sunrise: the bud grows
  and fades into the open lotus while fourteen painted petals drift up, and the names write in at 3 s. A second tap
  plays that three times faster. A film that stalls is closed after 13 s at most.
- The film has no sound track (checked with `ffprobe`: one video stream), and the kit shows no Sound button.
- While the page is locked the floating buttons (song, bigger text) wait. The kit's `linksmyevent:opened` event is
  not needed, because the song starts only from its own button.
- Less motion: no opening, nothing moves, no loop runs. Without JavaScript: no opening, the page simply shows.
- In the couple's preview the opening and the film are left out. A link that ends in `#rsvp` goes to the reply card
  after the film.

The kit's "coded" switch (no video) is kept only as the fallback above. The "off" switch is what less motion gets.

## How the content maps

| Page part        | Scene behind      | Comes from                                                                                                                                                                                                                     |
| ---------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cover            | the open lotus    | `people.hosts`, the names, `cover.tagline`, `mainDate`. The names shrink until they fit, whatever their length or script                                                                                                       |
| The couple       | pond              | "We are getting married" (engaged, celebrating), then `cover.photo` in the white lace heart; without a photo the heart shows the first letters. The heart lands (1.9 s) and sways; four petals bob round it                    |
| Invitation       | flower meadow     | "With love, we invite you to our wedding" (engagement, anniversary) and the names on the porcelain plate. The plate turns once (2 s), then a peony and sweet peas are laid on it                                               |
| Countdown        | lake              | "Counting down": days, hours, minutes, seconds, and a calendar page made from `mainDate` (its month, with a heart drawn round the day in 1.5 s). Gone once the day is here. Without JavaScript only the days show              |
| Story            | garden pavilion   | `story.photo` in the old gold frame, painted in with one long brush stroke (the kit's SVG mask, 3.4 s, once); `story.heading` and `story.text` (with its own line breaks) on a paper letter that a dove brings (2.6 s)          |
| Celebrations     | backwater at dusk | every function on a card with a small framed painting chosen from its name, its day and its time. Cards come in from the sides (1.2 s) and their paintings swing straight (2.8 s)                                              |
| Where to find us | cypress avenue    | the kit keeps places apart from functions; ours makes one card per `venueName`: the functions held there, address, notes (said once), Get directions, one calendar button per function, the live map when switched on, a flower |
| What to wear     | dressing room     | one line per function with a `dressCode`, on paper, under the kit's five dabs of paint unless the couple hide them                                                                                                             |
| Reply            | rose terrace      | Linksmyevent's form in the kit's dress on the card edged with lace; the silk bow drops onto it (1.7 s). Once saved, the kit's card ("Thank you", "We can't wait to see you." or "We will miss you.") takes the form's place     |
| Photos           | old Kerala house  | the album as the kit's reel of carved white oval frames, swiped sideways; a tap opens Linksmyevent's viewer                                                                                                                    |
| Lantern garden   | lanterns at night | `livestream` ("Watch live"), `links` and `faq` ("Good to know") share one scene. It is there when any of them is                                                                                                              |
| Leave a wish     | bare canvas       | where the kit has `data-slot="wishes"`: before the closing                                                                                                                                                                     |
| Closing          | the lotus pond    | "With love" and the names. Tied to the scroll: evening comes (the bud fades in over the open lotus) and two swans swim together until their necks make a heart                                                                 |
| Under the page   | bare canvas       | where the kit has `data-slot="footer"`: "Made with Linksmyevent" and "Report this page", inside the page                                                                                                                       |

The small paintings follow the kit's list, in the kit's order: turmeric for haldi (`haldi`, `manjal`, ഹൽദി, മഞ്ഞൾ,
हल्दी), henna for mehendi (`mehendi`, `mehndi`, `mylanchi`, മെഹന്ദി, മെഹന്തി, മൈലാഞ്ചി, मेहंदी, मेहँदी, मेंहदी), the drum
for sangeet (`sangeet`, സംഗീത, संगीत), glasses for reception (`reception`, റിസപ്ഷൻ, സൽക്കാരം, रिसेप्शन), garlands and
rings for the wedding or the engagement (`wedding`, `nikah`, `shaadi`, `muhurt`, `engagement`, `nischay`, വിവാഹ,
നിക്കാഹ്, കല്യാണ, നിശ്ചയ, विवाह, शादी, निकाह, सगाई), the two swans for any other name. One word is added: വിരുന്ന് (the
feast) gets the glasses, so the Malayalam sample's reception has its painting.

The calendar page is written in Liquid from "Sunday, 14 February 2027": the weekday and the day give the weekday of
the first, the month gives the number of days (with leap years), so the page is there without JavaScript too.

The kit's switches: `data-colours` is the palette, `data-font` is `look.fonts`, `data-live-map` is
`settings.liveMap`, `data-dress-colours` is `settings.dressColours`, `data-countdown` is the countdown section being
on, `data-opening` is always the film.

## What is ours, not the kit's

- The reply form is Linksmyevent's: it adds the phone line, the "tell us by" line, the privacy line and the check
  against robots. The kit's number of people is plain writing; ours is the form's own field, dressed the same.
- The calendar buttons are links to Linksmyevent's calendar files. The photo viewer is Linksmyevent's. The carved
  frame lets a tap through to its photo, and a frame opened from the keyboard passes the tap on.
- The story photo is an SVG picture behind the kit's mask, so it is asked for at one size (800 px), not with a list
  of sizes.
- "Leave a wish" stands on the bare canvas. Its top edge melts into the scene before it, as every scene's does.
- No picture lies over words. The kit was drawn with short names, so `script.js` adds four small guards that do
  nothing on a page like the kit's sample:
  - long names on the plate step down until they are clear of the peony and the sweet peas laid on it;
  - a story heading that would run under the dove starts just below it;
  - a wide last button on a place's card gets room above the flower laid on the card's corner;
  - a function name with a long word steps down until the word stays whole.
- The kit's headings over a scene stand above the petals and the hanging amaranth (the kit's own order), so a petal
  or a tip of amaranth can show behind a heading, as in the kit.
- The thank-you scene (`thank-you.liquid`): the pond at evening with the closed lotus and the two swans, as the page
  closes, with a few painted petals falling clear of the words.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/painted-lotus` passes all ten checks (heaviest page about 6.5 MB
with the 2.3 MB film; accessibility 100; speed score 73). `packages/template-kit/test/painted-lotus.test.ts` covers
the markup and, in a browser, the opening and its timing, the faster second tap, a film that cannot play, the
falling, bobbing and swaying loops and their times, a scene that stays still and grows by a tenth, the heart, the plate, the calendar's heart,
the brush stroke, the dove, the cards, the bow, evening and the swans, the reply, the countdown, less motion, long
names at 360 and 430 px, no picture over words (five functions, long names, Malayalam, 360 to 430 px), room for a wide button above a card's flower, the letters
in the heart, the viewer from a frame, and no JavaScript.
