# Velvet Hour (premium wedding design)

The owner's design from the kit `velvet-hour-FINAL` (29 Dec 2026), built in `templates/velvet-hour/` the same day. A
wine velvet curtain lifts onto dark silk with the couple's names. Then a photo booth machine prints their pictures, a
record counts the days, the functions are tickets, and the page closes with a card on a silver tray. The owner's
order: the look and the animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: the kit's two sets, **Velvet** (ground
`#260509`, text `#F8EBDF`, dates and questions `#F0C3BA`, cards `#F7ECE0` with `#5B0C1C` text and `#7D1428` buttons)
and **Noir** (ground `#101011`, text `#F3F1EE`, dates `#CFCCC8`, cards `#F1EFEC` with `#222222` text and `#2C2C2E`
buttons; the silk, the film and the art turn grey). Fonts: Pinyon Script and Libre Caslon Text (Chilanka and Noto
Serif Malayalam for Malayalam, Kalam and Noto Serif Devanagari for Hindi), with the "easy to read" (Atkinson
Hyperlegible) and "modern" (Figtree) choices at the kit's own size for the big letters (0.68).

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/app.js`, `js/scene.js`) of the same family as Wisteria Court.
Ours keeps it almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `vh-`, so nothing in it can touch Linksmyevent's own
  parts. Kit ids became classes (`#stage` is `.vh-stage`, `#cover` is `.vh-cover-in`, `#machine` is `.vh-machine`
  and the machine's picture `.vh-metal`). Rules on bare elements are held inside `.vh-page`. The colours come from
  the palette (`--bg`, `--ink`, `--muted`, `--card`, `--card-ink`, `--deep`). The silk behind the whole page comes
  from `layout.liquid` as `--vh-satin`.
- The sections write in Liquid what `app.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--vh:story-->`) and the layout places the pieces.
- `script.js` is the kit's `app.js` and `scene.js` with the kit's numbers. It runs on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`; the kit's own GSAP files are not shipped. The silk cover is the kit's own WebGL
  shader, kept whole inside `script.js`. With the film it is given the silk alone and keeps it breathing slowly.
  Without WebGL the plain picture stays, as in the kit.
- The record's turn (once in 7 s) was a CSS loop in the kit. Designs may not carry CSS keyframes, so `script.js`
  runs the same turn with the same timing.
- The pictures are the kit's "light for phones" files, copied as they are (about 1.1 MB). The film is copied as it
  is (6 s, 720 x 1280, no sound track).
- The kit's sample photos of the couple are not shipped. Its closing line ("Thank you for being part of our story.")
  is left out: there is no content field for it.

## The opening

The kit's film opening (`data-opening="film"`). It lives on the cover's own stage, not on a sheet over the page: the
film (`opening.mp4`) lies over the cover's silk with its first frame as the poster (`film-start.webp`, the closed
curtain). Over it stand the names and "Open invitation" (`data-part="envelope"`).

- Before the tap the names write themselves on the curtain (from 0.4 s, 1.7 s long) and the button comes in.
- The tap fades the names and the button (0.5 s) and plays the film: the velvet lifts in the breeze, rose light, the
  silk flies in and settles into the cover.
- At 4.9 s of film the names write in over it (1.5 s) and the other lines rise out of a blur. Scrolling unlocks then.
- At 5.4 s the film fades (0.6 s) onto the same silk and is removed. Then the scroll movement is set up.
- A second tap anywhere on the stage plays the film 2.5 times faster. There is no Skip button in the kit.
- A film that cannot play, errors, or has not started after 6 s falls back to the cover: the names write in at once.
  A film that stalls is closed after 12 s at most.
- While the page is locked the floating buttons (song, bigger text) wait. The film has no sound and the kit shows no
  Sound button.
- Less motion: no opening, no canvas, nothing moves. Without JavaScript: no opening, the page simply shows.
- In the couple's preview the opening and the film are left out. A link that ends in `#rsvp` goes to the reply after
  the film.

The kit's other opening ("stage", drawn live from the curtain picture) is not built: the owner asked for the film.

## How the content maps

| Page part        | Comes from                                                                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cover            | `people.hosts`, the names, `cover.tagline`, `mainDate`. The names shrink until they fit, whatever their length or script                                                                                     |
| Photo machine    | "We are getting married" (or engaged, or "We are celebrating"). It prints the first four `album.photos`; with fewer, `cover.photo`; with none, the first letter of each name                                 |
| Invitation       | `cover.photo` as a print beside the torn paper card with the wax seal. The card stands alone when the cover photo is already in the machine or missing                                                      |
| Countdown        | "Counting down": the record with the days on its label, then hours, minutes, seconds. Gone once the day is here. Without JavaScript only the days show                                                      |
| Story            | `story.photo` inside the velvet heart, `story.heading`, `story.text` with its own line breaks. Without a photo the heading sits inside the heart                                                            |
| Celebrations     | every function as a ticket: a picture chosen from its name (haldi, mehendi, sangeet, wedding, reception; any other name the rose), name, day, time                                                          |
| Where to find us | the kit keeps places apart from functions; ours makes one card per `venueName`: the functions held there, address, notes (said once), Get directions, one calendar button per function. Bow on the first   |
| What to wear     | one line per function with a `dressCode`; the five fixed colour dots unless the couple hide them                                                                                                            |
| Reply            | Linksmyevent's form in the kit's dress on the card. Once saved, the kit's card ("Thank you", "We can't wait to see you." or "We will miss you.") takes the form's place, with "Change my reply"            |
| Photos           | the album as the kit's film strip, swiped sideways; a tap opens Linksmyevent's viewer                                                                                                                       |
| Watch            | "Watch from anywhere": `livestream.url`, with `livestream.label` on the button ("Watch live" when empty)                                                                                                    |
| Links            | `links`                                                                                                                                                                                                     |
| Good to know     | `faq`                                                                                                                                                                                                       |
| Leave a wish     | where the kit has `data-slot="wishes"`: before the closing                                                                                                                                                  |
| Closing          | the silver tray with the card: "With love" and the names                                                                                                                                                    |
| Under the tray   | where the kit has `data-slot="footer"`: "Made with Linksmyevent" and "Report this page", on the same silk                                                                                                   |

The kit's switches: `data-colours` is the palette, `data-font` is `look.fonts`, `data-live-map` is
`settings.liveMap`, `data-dress-colours` is `settings.dressColours`, `data-countdown` is the countdown section being
on, `data-opening` is always the film.

## The movement, as the kit has it

| Where         | What                                                                                              | Timing                    |
| ------------- | ------------------------------------------------------------------------------------------------- | ------------------------- |
| Cover         | the silk breathes slowly                                                                          | always, while on screen   |
| Photo machine | lamp blinks, one soft flash, the photo rolls out in 22 small jerks, settles and sways             | 4.9 s, once, at 58% view  |
| Photo, card   | tossed in from each side; the seal stamps down                                                    | 1.3 s, 0.5 s              |
| Record        | rolls in, then turns                                                                              | 1.7 s; one turn in 7 s    |
| Heart         | the velvet draws in; the photo drifts with the scroll                                             | 2 s                       |
| Tickets       | slide in from alternate sides                                                                     | 1.1 s                     |
| Venue cards   | fold up; the bow springs open                                                                     | 1.1 s, 1.3 s              |
| Film strip    | slides across                                                                                     | 1.5 s                     |
| Tray, card    | the tray rises; the card drops onto it                                                            | 1.5 s, 1 s                |

## What is ours, not the kit's

- The reply form is Linksmyevent's: it adds the phone line, the "tell us by" line, the privacy line and the check
  against robots. The kit's number of people is plain writing; ours is the form's own field, dressed the same.
- The calendar buttons are links to Linksmyevent's calendar files. The photo viewer is Linksmyevent's.
- "Change my reply" on the kit's thank-you card, as an outlined card button.
- A few more spellings find the kit's ticket pictures (Hindi and Malayalam words for haldi, mehendi, sangeet,
  wedding, reception).
- The kit's `linksmyevent:opened` and `linksmyevent:reply` events are not sent: the platform saves the reply itself,
  and the song starts only from its own button.
- The thank-you scene (`thank-you.liquid`): the page's silk, the velvet bow dropping in at the top, the silver tray
  rising at the foot.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/velvet-hour` passes all ten checks (heaviest page about 2.6 MB with
the film; accessibility 100). `packages/template-kit/test/velvet-hour.test.ts` covers the markup and, in a browser,
the opening and its timing, the faster second tap, a film that cannot play, the silk canvas and the turning record,
the photo machine and the tickets, the reply, the countdown, less motion, long names at 360 and 430 px, and no
JavaScript.
