# Silver Locket (premium wedding design)

The owner's design from the kit `silver-locket-FINAL` (29 Dec 2026), built in `templates/silver-locket/` the same
day. An engraved silver heart locket lies closed on lace and brown satin. It opens, white lace butterflies fly out,
and the open locket holds the couple in its two hearts. Then a lace photo frame, a countdown on blush paper, a string
of pearls with a silver charm for each function, the places on paper cards, the reply and the photos. The owner's
order: the look and the animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. A dark design. Colours: the kit's two sets, **Rose**
(satin `#2F1C18`, text `#FBEAE5`, dates `#F0C6C0`, blush paper `#F1D5D1`, reply card `#FDF6F1`, text on paper
`#4A2822`, buttons on paper `#5C3029`) and **Silver** (`#232224`, `#F3F2F2`, `#D5D2D2`, `#E2E0E0`, `#F8F7F7`,
`#2C2A2C`, `#3B393C`). In Silver the art turns grey and the couple's own photos stay in colour. Fonts: Imperial
Script and Newsreader (Chilanka and Noto Serif Malayalam for Malayalam, Kalam and Noto Serif Devanagari for Hindi),
with the "easy to read" (Atkinson Hyperlegible) and "modern" (Figtree) choices at the kit's own size for the big
letters (0.66).

## How it was built

The kit is a plain page (`index.html` with the couple's content as JSON, `style.css`, `js/app.js`). Ours keeps it
almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `sv-`, so nothing in it can touch Linksmyevent's own
  parts. Kit ids became classes (`#stage` is `.sv-stage`, `#cover` is `.sv-cover-in`, `#phone` is `.sv-page`). Rules
  on bare elements are held inside `.sv-page`. The colours come from the palette (`--bg`, `--ink`, `--soft`,
  `--blush`, `--ivory`, `--cardink`, `--deep`, `--line`). Pictures used in CSS come from `layout.liquid` as
  `--sv-satin`, `--sv-paper`, `--sv-blush-art`, `--sv-lace`, `--sv-fly1` and `--sv-fly2`.
- The sections write in Liquid what `app.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--sv:story-->`) and the layout places the pieces.
- `script.js` is the kit's `app.js` with the kit's numbers. It runs on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`; the kit's own GSAP files are not shipped.
- The kit folds the butterflies' wings with two CSS `@keyframes`. Designs may not carry `@keyframes`, so `script.js`
  runs the same loop on each wing with the browser's own animation call: the same stops (0, 28, 55, 72, 100 per
  cent), the same angles (58 and 30 degrees), ease-in-out between stops, each butterfly at its own pace (`--d`).
- The pictures are the kit's "light for phones" files. The cover (`cover.webp`), the closed locket
  (`film-start.webp`), the lace oval, the paper, the blush and the satin are copied as they are. The lace edge, the
  two butterflies, the sweet peas and the six charms are made smaller, to about twice the size a phone draws them.
  About 1.6 MB of pictures in all. The film is copied as it is.
- The kit's six sample photos of the couple are not shipped. Its closing line ("Your presence is what we will keep
  closest to our hearts.") is left out: there is no content field for it.

## The opening

The kit's film opening (`data-opening="film"`). It lives on the cover's own plate, not on a sheet over the page. The
plate keeps the 9:16 picture whole, so the hearts always sit exactly on the locket. The closed locket
(`film-start.webp`) and the film (`opening.mp4`, 6.5 s, 720 x 1280) lie over the open locket (`cover.webp`). Over
them stand the names and "Open invitation" (`data-part="envelope"`).

- Before the tap the names write in (from 0.3 s, 1.6 s long), then the button rises (0.9 s later). Short names stand
  on one line; longer ones stack and shrink.
- The tap fades the words (0.5 s) and plays the film: the locket opens, lace butterflies fly out, it settles into
  the cover.
- At 5.5 s of film the names write in over it (1.5 s) and the other lines rise out of a blur. Scrolling unlocks
  then.
- At 5.9 s the film fades (0.5 s) onto the same picture and is removed, with the closed locket under it. From 6.3 s
  the photos come into the hearts and two butterflies land.
- A second tap anywhere on the stage plays the film 2.5 times faster. There is no Skip button in the kit.
- A film that cannot play, errors, or has not started after 5 s gives way to the kit's own opening: the closed
  locket grows and fades into the open one while twelve lace butterflies fly up, and the names write in at 3.2 s. A
  second tap plays that three times faster. A film that stalls is closed after 13 s at most.
- The film has no sound track (checked with `ffprobe`: one video stream), and the kit shows no Sound button.
- While the page is locked the floating buttons (song, bigger text) wait. The kit's `linksmyevent:opened` event is
  not needed, because the song starts only from its own button.
- Less motion: no opening, nothing moves, no wing folds. Without JavaScript: no opening, the page simply shows.
- In the couple's preview the opening and the film are left out. A link that ends in `#rsvp` goes to the reply after
  the film.

The kit's "coded" switch (no video) is kept only as the fallback above. The "off" switch is what less motion gets.

## How the content maps

| Page part        | Comes from                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cover            | `people.hosts`, the names, `cover.tagline`, `mainDate`. The names shrink until they fit, whatever their length or script                                                                               |
| The two hearts   | the kit's `coverPhotos` does not exist in our content: the first heart is `cover.photo`, the second the first album photo that is not the cover photo. One photo: that photo and both first letters. No photo: one letter in each heart |
| Invitation       | `cover.photo` in the lace oval above a blush paper card with "With love, we invite you to our wedding" (engagement, anniversary) and the names; the card alone when there is no photo                 |
| Countdown        | "Counting down": days, hours, minutes, seconds on a blush band with lace edges. Gone once the day is here. Without JavaScript only the days show                                                       |
| Story            | `story.photo` as a bordered print with a butterfly, `story.heading`, `story.text` with its own line breaks                                                                                             |
| Celebrations     | every function: a silver charm chosen from its name, name, day, time. One string of pearls runs from charm to charm and is laid out with the scroll; each charm drops and swings to rest               |
| Where to find us | the kit keeps places apart from functions; ours makes one paper card per `venueName`: the functions held there, address, notes (said once), Get directions, one calendar button per function, and the live map when the couple switch it on |
| What to wear     | one line per function with a `dressCode` on a blush band; the five fixed heart dots unless the couple hide them                                                                                        |
| Reply            | Linksmyevent's form in the kit's dress on the ivory card with lace. Once saved, the kit's card ("Thank you", "We can't wait to see you." or "We will miss you.") takes the form's place, with "Change my reply" |
| Photos           | the album as the kit's reel of bordered prints, swiped sideways; a tap opens Linksmyevent's viewer                                                                                                     |
| Watch live       | `livestream.url`, with `livestream.label` on the button ("Watch live" when empty)                                                                                                                      |
| Links            | `links`                                                                                                                                                                                                |
| Good to know     | `faq`                                                                                                                                                                                                  |
| Leave a wish     | where the kit has `data-slot="wishes"`: before the closing, on the satin                                                                                                                               |
| Closing          | "With love", the names, then the locket closed again with a butterfly beside it                                                                                                                        |
| Under the page   | where the kit has `data-slot="footer"`: "Made with Linksmyevent" and "Report this page", inside the page, on the same satin                                                                            |

The charms follow the kit's list, in the kit's order: marigold for haldi (`haldi`, `manjal`, ഹൽദി, മഞ്ഞൾ, हल्दी),
paisley for mehendi (`mehendi`, `mehndi`, `mylanchi`, മെഹന്ദി, മെഹന്തി, മൈലാഞ്ചി, मेहंदी, मेहँदी, मेंहदी), bells for sangeet
(`sangeet`, സംഗീത, संगीत), glass for reception (`reception`, റിസപ്ഷൻ, സൽക്കാരം, रिसेप्शन), rings for the wedding or the
engagement (`wedding`, `nikah`, `shaadi`, `muhurt`, `engagement`, `nischay`, വിവാഹ, നിക്കാഹ്, കല്യാണ, നിശ്ചയ, विवाह,
शादी, निकाह, सगाई), the heart for any other name. One word is added: വിരുന്ന് (the feast) gets the glass, so the
Malayalam sample's reception has its charm.

The kit's switches: `data-colours` is the palette, `data-font` is `look.fonts`, `data-live-map` is
`settings.liveMap`, `data-dress-colours` is `settings.dressColours`, `data-countdown` is the countdown section being
on, `data-opening` is always the film.

## What is ours, not the kit's

- The reply form is Linksmyevent's: it adds the phone line, the "tell us by" line, the privacy line and the check
  against robots. The kit's number of people is plain writing; ours is the form's own field, dressed the same.
- The calendar buttons are links to Linksmyevent's calendar files. The photo viewer is Linksmyevent's.
- No picture lies over words. The kit was drawn with short names and three lines of hosts, so `script.js` adds four
  small guards that do nothing on a page like the kit's sample:
  - on the cover, a long line above the names is made narrower until it is clear of the pearls and the butterfly in
    the picture, and long names step down until they are clear too;
  - on the opening, long names step down until they end above the sweet pea beside the closed locket;
  - a function name with a long word steps down until the word stays whole, and steps down again while a pearl would
    lie on it;
  - on the first place's card, a long first line starts just under the butterfly's wings.
- In Silver the kit's paper card has a thinner edge, which put its butterfly on the heading "Where to find us". Ours
  keeps the butterfly at the same place on the card as in Rose.
- The thank-you scene (`thank-you.liquid`): the closed locket on its lace, two lace butterflies coming down, sweet
  peas at the side. In Silver it turns grey through the palette's `--tone` colour, because the page after the day
  does not carry the design's own `<html>` marks.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/silver-locket` passes all ten checks (heaviest page about 4 MB with
the 2.3 MB film; accessibility 100). `packages/template-kit/test/silver-locket.test.ts` covers the markup and, in a
browser, the opening and its timing, the faster second tap, a film that cannot play, the folding wings, the pearls
and the charms, pearls clear of words (five functions, long names, Malayalam), the reply, the countdown, less
motion, long names at 360 and 430 px, the letters in the hearts, and no JavaScript.
