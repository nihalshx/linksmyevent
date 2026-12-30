# White Curtains (premium wedding design)

The owner's design from the kit `white-curtains-jasmine-FINAL` ("White Curtains, jasmine version", 30 Dec 2026),
built in `templates/white-curtains/` the same day. Thin white curtains hang closed in an arched window under a
jasmine garland. They lift and open, jasmine flowers swirl past, and the window shows a misty rose garden with the
couple's names in its sky. Then a small arched window whose own curtains open on the couple's photo, white roses at
the countdown, the story in a carved plaster frame, plaster medallions for the functions in a green room, white
arched cards for the places, the reply on a white sheet, arched photo prints, and at the end the curtains close
again with the names on them. The owner's order: the look and the animations are not changed, and the opening film
matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. A light design. Colours: the kit's two sets,
**Garden** (plaster `#F2F1EC`, text `#24452A`, quiet text `#3D6B42`, green rooms and buttons `#24482B`, text on them
`#F7F8F0`, cards `#FFFEFB`) and **Mist** (`#EEF0F3`, `#263C57`, `#45638A`, `#2B4463`, `#F4F7FB`, `#FFFEFB`). In Mist
the art turns to cool blue (`hue-rotate(92deg) saturate(.45)`, the kit's own numbers) and the couple's own photos
keep their colours. Fonts: Ephesis and Fanwood Text (Chilanka and Noto Serif Malayalam for Malayalam, Kalam and Noto
Serif Devanagari for Hindi), with the "easy to read" (Atkinson Hyperlegible) and "modern" (Figtree) choices at the
kit's own size for the big letters (0.68) and its smaller text size.

## How it was built

The kit is a plain page (`index.html` with the couple's content as JSON, `style.css`, `js/app.js`). Ours keeps it
almost word for word, the same way as Silver Locket:

- `styles.css` is the kit's stylesheet with every name prefixed `wj-`, so nothing in it can touch Linksmyevent's own
  parts. Kit ids became classes (`#stage` is `.wj-stage`, `#cover` is `.wj-cover-in`, `#phone` is `.wj-page`,
  `#drift` is `.wj-drift`). Rules on bare elements are held inside `.wj-page`. The kit's class `open` on the photo
  window's curtains is `wj-drawn`, because `wj-open` is the button. The colours come from the palette (`--bg`,
  `--ink`, `--soft`, `--card`, `--deep`, `--ondeep`, `--line`). Pictures used in CSS come from `layout.liquid` as
  `--wj-plaster` and `--wj-drapes` (the film's first frame, from which the curtain halves are cut).
- The sections write in Liquid what `app.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--wj:story-->`) and the layout places the pieces.
- `script.js` is the kit's `app.js` with the kit's numbers. It runs on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`; the kit's own GSAP files are not shipped.
- The kit has two CSS `@keyframes`. Designs may not carry `@keyframes`, so `script.js` runs both with the browser's
  own animation call. "fall" (the jasmine flowers on the cover): the same stops (0, 25, 50, 75, 100 per cent for the
  path and the turn; 0, 6, 92, 100 per cent for the fade), linear between them, each flower with its own time
  (17 to 25 s) and its own start. "glow" (the soft light behind the cover's words): 1.4 s, once.
- The pictures are the kit's "light for phones" files, copied as they are (they are already about twice the size a
  phone draws them). About 0.9 MB of pictures in all. The film is copied as it is.
- The kit's four sample photos of the couple are not shipped. Its closing line ("Come and make our garden full.") is
  left out: there is no content field for it.

## The opening

The kit's film opening (`data-opening="film"`). It lives on the cover's own plate, not on a sheet over the page. The
plate keeps the 9:16 picture whole. The two halves of the closed curtains (cut from `film-start.webp`) and the film
(`opening.mp4`, 6.7 s, 720 x 1280) lie over the open window (`cover.webp`). Over them stand the names and "Open
invitation" (`data-part="envelope"`).

- Before the tap the names write in (from 0.3 s, 1.6 s long), then the button rises (0.9 s later).
- The tap fades the words (0.5 s) and plays the film: the curtains lift and open, jasmine flowers swirl past, it
  rests at the window.
- At 5.2 s of film the names write in over it (1.6 s), the other lines rise out of a blur, the falling flowers fade
  in. Scrolling unlocks then.
- At 6 s the film fades (0.6 s) onto the same picture and is removed, with the curtain halves under it.
- A second tap anywhere on the stage plays the film 2.5 times faster. There is no Skip button in the kit.
- A film that cannot play, errors, or has not started after 5 s gives way to the kit's own opening: the two halves
  of the curtain gather to the sides (3 s, with a small sway) and fade, and the names write in at 2.4 s. A second
  tap plays that three times faster. A film that stalls is closed after 13 s at most.
- The film has no sound track (checked with `ffprobe`: one video stream), and the kit shows no Sound button.
- While the page is locked the floating buttons (song, bigger text) wait. The kit's `linksmyevent:opened` event is
  not needed, because the song starts only from its own button.
- Less motion: no opening, nothing moves, no flower falls. The photo window stands open and the last curtains stand
  closed with the names on them. Without JavaScript: the same, and the page simply shows.
- In the couple's preview the opening and the film are left out. A link that ends in `#rsvp` goes to the reply after
  the film.

The kit's "coded" switch (no video) is kept only as the fallback above. The "off" switch is what less motion gets.

## How the content maps

| Page part        | Comes from                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cover            | `people.hosts`, the names, `cover.tagline`, `mainDate`, in the sky of the open window. The names shrink until they fit, whatever their length or script. Ten jasmine flowers fall slowly               |
| Invitation       | "We are getting married" (engaged, celebrating), `cover.photo` in the arched window under a garland, "With love, we invite you to our wedding" (engagement, anniversary) and the names. Without a photo the window shows the garden |
| Countdown        | white roses, "Counting down": days, hours, minutes, seconds. Gone once the day is here. Without JavaScript only the days show                                                                          |
| Story            | `story.photo` in the carved plaster frame, `story.heading`, `story.text` with its own line breaks. No photo: no frame                                                                                  |
| Celebrations     | a green room under a garland. Every function: a plaster medallion chosen from its name, name, day, time. The medallions stand on alternate sides                                                       |
| Where to find us | the kit keeps places apart from functions; ours makes one white arched card per `venueName`: the functions held there, address, notes (said once), the live map when the couple switch it on, Get directions, one calendar button per function |
| What to wear     | one line per function with a `dressCode`; the five small arches of colour unless the couple hide them                                                                                                  |
| Reply            | a second green room: Linksmyevent's form in the kit's dress on the white sheet. Once saved, the kit's card ("Thank you", "We can't wait to see you." or "We will miss you.") takes the form's place, with "Change my reply" |
| Photos           | the album as the kit's reel of arched prints, swiped sideways; a tap opens Linksmyevent's viewer                                                                                                       |
| Watch live       | `livestream.url`, with `livestream.label` on the button ("Watch live" when empty)                                                                                                                      |
| Links            | `links`                                                                                                                                                                                                |
| Good to know     | `faq`                                                                                                                                                                                                  |
| Leave a wish     | where the kit has `data-slot="wishes"`: before the closing, on the plaster                                                                                                                             |
| Closing          | the first window again: its curtains close (3 s) and then "With love" and the names appear on them (1.2 s)                                                                                             |
| Under the page   | where the kit has `data-slot="footer"`: "Made with Linksmyevent" and "Report this page", inside the page, on the same plaster                                                                          |

The medallions follow the kit's list, in the kit's order: marigold for haldi (`haldi`, `manjal`, ഹൽദി, മഞ്ഞൾ, हल्दी),
paisley for mehendi (`mehendi`, `mehndi`, `mylanchi`, മെഹന്ദി, മെഹന്തി, മൈലാഞ്ചി, मेहंदी, मेहँदी, मेंहदी), bells for sangeet
(`sangeet`, സംഗീത, संगीत), glass for reception (`reception`, റിസപ്ഷൻ, സൽക്കാരം, रिसेप्शन), rings for the wedding or the
engagement (`wedding`, `nikah`, `shaadi`, `muhurt`, `engagement`, `nischay`, വിവാഹ, നിക്കാഹ്, കല്യാണ, നിശ്ചയ, विवाह,
शादी, निकाह, सगाई), two doves for any other name. One word is added: വിരുന്ന് (the feast) gets the glass, so the
Malayalam sample's reception has its medallion.

The kit's switches: `data-colours` is the palette, `data-font` is `look.fonts`, `data-live-map` is
`settings.liveMap`, `data-dress-colours` is `settings.dressColours`, `data-countdown` is the countdown section being
on, `data-opening` is always the film.

Scroll-led movement, all with the kit's numbers: headings write in (1.2 s); words rise out of a blur (0.8 s); the
photo window's curtains open when it comes into view (2.8 s, once) while the photo settles with the scroll; garlands
drop and settle (2.4 s, elastic); roses, the frame, the cards and the reply sheet rise into place (1.1 to 1.5 s);
medallions roll in from alternate sides (1.5 s); the five arches grow from their feet; the prints slide in.

## What is ours, not the kit's

- The reply form is Linksmyevent's: it adds the phone line, the "tell us by" line, the privacy line and the check
  against robots. The kit's number of people is plain writing; ours is the form's own field, dressed the same.
- The calendar buttons are links to Linksmyevent's calendar files. The photo viewer is Linksmyevent's.
- In Mist the kit's stylesheet turned the whole carved frame, story photo included, and left the garden in the photo
  window green when there is no photo. The kit's notes say the couple's photos keep their colours, so ours turns
  only the frame, and the garden in the window turns with the rest of the art. In Garden nothing differs.
- No picture lies over words. Two small guards do nothing on a 390 px page like the kit's sample:
  - on phones wider than about 394 px the garland of a green room is longer, so the heading under it starts a
    little lower, under its last flower;
  - a function name with a long word steps down until the word stays whole.
- The thank-you scene (`thank-you.liquid`): the open window and its garden, the jasmine garland dropping in, white
  roses at the lower corner, three jasmine flowers falling, the words in the sky. In Mist it turns blue through two
  palette colours (`--tone` and `--calm`), because the page after the day does not carry the design's own `<html>`
  marks. It is close to the page's blue, not the same sum.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/white-curtains` passes all ten checks.
`packages/template-kit/test/white-curtains.test.ts` covers the markup and, in a browser, the opening and its timing,
the faster second tap, a film that cannot play, the falling jasmine, the window's curtains, the garlands and the
medallions, the closing curtains and names, garlands clear of headings (five functions, long names, Malayalam),
Mist, the reply, the countdown, less motion, long names at 360 and 430 px, and no JavaScript.
