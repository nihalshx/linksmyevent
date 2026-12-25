# Blue Florence (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Blue Florence), built in `templates/blue-florence/`
on 24 Dec 2026. Owner: "The main priority is our template. The template looks and animations and everything …
don't change anything. The starting animation, the video opening, is very important for me." A powder-blue
embossed envelope with the couple's initials on a wax seal opens in the owner's film; a soft classic invitation
follows, then a clean modern page with the date, the place, a countdown and the reply form.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Powder blue**, the kit's only set.
Fonts: Pinyon Script, Cormorant Garamond and Inter, with the two "easy to read" and "modern" font choices like
Rosé Swan. Photos: the cover photo and two album photos.

## The opening

The same structure and script as Rosé Swan's film opening, with this kit's numbers. A sealed still
(`assets/opening.webp`, 1080 × 1920) with the couple's live initials on the wax (`data-at=".5 .4102 .036"`) and
"Tap the seal to open" waits for a tap. The film (`assets/opening.mp4`, the web copy of the kit's file: same
720 × 1280 picture, 1.3 MB instead of 6.5 MB, `data-cut="0 4.44"`) plays once: the scalloped flap lifts, white
petals drift past, the envelope melts into pale blue mist. From 0.35 s before its end the film fades over 0.9 s
and the hero arrives: the photo settles from 1.08, the two sprigs rise, the four lines come in 0.3 s apart.
A missing or stalled film (4 s) fades straight to the page; reduced motion shows no opening; without JavaScript
the page simply shows. The couple's song starts on the tap.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Envelope seal, wreath letters | First letters of `people.primary` and `people.secondary` |
| Hero | `cover.photo` under the pale blue wash (plain blue when there is none), "SAVE THE DATE", names, `mainDate` as DD · MM · YY, `city` |
| Classic invitation | names; `story.heading` and `story.text` (first paragraph before the date, second after it, the rest after the wreath); `mainDate`; time and place of the function on that day; `city`; a Reply pill when replies are on; "With love," and the names |
| Our Moments | `album.photos`: the first two, in the kit's two tilted frames; "Details ↓" when the functions come later on the page |
| Marquee | place of the main day's function, `city`, `mainDate` as DD · MM · YYYY |
| Modern details | names, `people.hosts` (or the kit's line), `mainDate` as DD MM YY; every function's date, time, Add to Google Calendar, place, address, dress code, notes and a round button to directions; the drawn map under the first function |
| Countdown | `mainDate` (live clock); "Today is the day" on the day, "Thank you for celebrating with us" after it |
| Reply | the reply form: name, phone, an answer for each function, guests, food, a wish |
| Watch live, Links, Good to know | `livestream`, `links`, `faq`, drawn as blocks of the modern part |
| Footer | names outlined, names, `mainDate` |

The classic invitation is drawn by the Story section. When the couple wrote no story, the cover draws it
instead with the design's two lines ("With love and gratitude, we invite you …", "As we begin this new chapter
…"), so the names on the watercolour stroke and the wreath are never lost.

## Motion

All of it is the kit's, with the kit's timings, in `script.js` (Web Animations and class transitions; no
keyframe rules, no presets): blocks fade up 18 px (1.1 s) at a quarter on screen; the watercolour stroke wipes
in while turning from −4° (1.4 s); the wreath opens as a growing circle while turning from −40° (1.6 s) and the
two letters write on (0.9 s at 0.7 s, 1.1 s at 1.3 s); the two photos slide in from opposite sides (1.3 s,
0.25 s apart); the marquee loops at 28 ms a pixel; the grid's top line draws across and its middle line down
(1.2 s, 0.4 s apart); the route draws to the pin (1.8 s) and the pin drops with a small bounce (0.9 s at
1.5 s); the accept and decline pills swap colours (0.3 s). The countdown ticks through the page's own clock.
Reduced motion: nothing moves and nothing waits hidden.

## Couple switches

1.0.1 (26 Dec 2026). The design lists one switch, `liveMap` ("live Google map", in Functions in the account).

- **Off or never set (the start):** the page is exactly as before: the kit's drawn map, with its route and pin,
  under the first function.
- **On:** every venue that has a place (a pin or an address) gets a live Google map, in the drawn map's own
  frame (same width, three wide to two high, 14 px corners, the same shadow), under that function's place and
  round directions arrow, which stays. Functions that share a venue share one map, under the first of them.
  The drawn map steps aside. If no venue can be drawn live, the drawn map stays, so the part is never empty.

## Where it differs from the kit page (and why)

- **Section order is the couple's.** The kit page runs hero, invitation, moments, marquee, details, countdown,
  reply, footer. Pages draw sections in the couple's order, so a new page starts hero, countdown, invitation,
  details, reply, moments. Each part looks as in the kit; arranged in the kit's order the page matches it.
- **Live content, not the sample.** Names, date, place, photos and the three invitation paragraphs come from
  the couple. Times read "5:00 pm" (the product's way), not "17:00"; in the modern grid the "pm" is small.
- **Several functions.** The kit shows one event. Each function repeats the kit's block (name, date and time
  grid, place, directions); the drawn map shows once, under the first.
- **The map is the kit's drawing** (art, route and pin with the place's name) unless the couple turns on the
  live Google map (see Couple switches): the round
  arrow opens real directions. Rosé Swan swapped its drawn map for Google's; here the route and pin are part of
  the motion the owner asked to keep.
- **Photos.** The kit's three sample photos are not shipped. "Sample photos · tap one to try your own" and its
  file picker are gone (only the couple adds photos); tapping a photo opens the page's photo viewer.
- **Reply form.** The kit's mock form became the real one: phone, an answer for each function, guests and food
  when the couple asks for them, the privacy line. Same fields, pills and button styles.
- **Text contrast (4.5:1).** Small labels `#56617F` → `#444D65`; classic body text `#46506E` → `#434D6A`;
  the Reply and Send pills and the chosen answer `#6F7FA3` → `#667597` (the marquee keeps `#6F7FA3`); the Our
  Moments band `#8696B8` → `#8494B6`; placeholders `#8A93AB` → `#687190`; "Details ↓" has navy words instead of
  white. The hero's white words on the washed photo are kept as the kit has them.
- **Tap targets.** The small pills and the calendar line keep their size; an unseen area around them makes them
  44 px tall for a finger.
- **Pictures.** The still is a lossy WebP at the same 1080 × 1920 (190 KB instead of 1.7 MB); the stroke and
  the wreath are saved at twice the size phones draw them. The film's web copy is used untouched.
- **Music.** The couple's song starts on the tap, as in Rosé Swan. The design ships no sound of its own.
- **Added, in the modern part's own style:** Watch live, Links, Good to know, "Made with Linksmyevent" and
  "Report this page".

Result: all ten checks pass; heaviest page about 1.8 MB (the film is 1.3 MB of it); Lighthouse mobile
performance 97, accessibility 100. Tests: `packages/template-kit/test/blue-florence.test.ts` (markup, and a
real browser when Chromium is installed).
