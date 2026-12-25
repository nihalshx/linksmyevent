# Peony (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Peony), built in `templates/peony/` on 24 Dec 2026.
Blush peony petals, pearls, satin and mother-of-pearl on warm cream paper: four petals curl open, the cameo
glides down, and the couple's photo and names arrive on a pearl-edged card. The owner's order: the template's
look and animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Blush and pearl**, the kit's only set.
Fonts: Pinyon Script, EB Garamond and Jost, with the two "easy to read" and "modern" font choices.

## The opening

A fixed block over the page (`data-part="envelope"`): the kit's sealed still (`opening.webp`) with "Touch the
cameo", under one full-size button ("Open the invitation"). The kit has no initials on the still, so none are
drawn. On the tap the film plays the kit's seconds (`data-cut="0.36 4.52"`); 0.35 s before the end it fades over
0.9 s, and the photo (1.2 s) and the lines of the card (1 s each, 0.2 s apart) arrive over the film's last
picture, which the cover card matches (`--cw`, as in the kit). A missing or stalled film (4 s) fades straight to
the page; reduced motion shows no opening; without JavaScript the page simply shows. The film is the web copy of
the kit's file (same 720 × 1280 picture, 1.1 MB instead of 6 MB), never re-timed or cropped; the still is the
kit's picture at the same 1080 × 1920, saved as a lossy WebP (100 KB instead of 1.4 MB). The couple's song
starts on the tap.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover card | `cover.photo` in the pearl ring, `people.hosts` (or "Together with our families"), the names, "invite you to celebrate the beginning of our forever" (engagement: "our engagement"; anniversary: "our 25th anniversary"), `mainDate` as DD · MM · YYYY |
| 01 / A day to keep | `mainDate` on the date card (weekday, day, month and year), the time of the first function on the main day, Keep this date (Google, Apple, Outlook) for that function, the days left |
| 02 / A note from our hearts | `story.heading` (or "Some moments are made to be shared"), `story.text` (an empty line starts a new paragraph), "With all our love," and the names |
| 03 / Meet us in the garden | each function's name, venue, address, date and time on the venue plaque, with Find the garden (directions). One venue for every function is shown once, as in the kit |
| 04 / The day unfolds | every function on a pearl plaque (cloud, cartouche, shell, arch, then again): time, name and `notes` (the venue name when there is no note). "The days unfold" with the day before each time when the functions are on more than one day |
| 05 / A touch of romance | every function's `dressCode` (one shared dress code is written once); hidden when no function has one |
| 06 / Your place is waiting | `rsvp.deadline`, the envelope and its card, which opens the reply form (the platform's real form) as a sheet from the bottom |
| Closing | the names and the date |
| Watch live, links, Good to know | `livestream`, `links`, `faq`, drawn plainly in the kit's type and buttons |

The numbers 01 to 06 follow the order the couple chose and skip nothing when a block is off.
`cover.tagline`, `story.photo`, `city` and the album have no place in this design (`photoSpots.gallery` is 0, so
no gallery is drawn).

## Motion (all from the kit, same timings)

`script.js` runs everything; the design uses no motion preset, because the kit's own timings differ from them.
The film opening; the bud (pearl 700 ms, the two petals 1500 ms after 200, the ruffle 1500 ms after 450, the date
card 1300 ms after 750, four loose petals 2000 ms from 400, the four lines of the date 900 ms, 150 apart); blocks
fading up 16 px over 1.1 s; the letter settling from −4° over 1.4 s; the ribbon lines (1.4 s, 0.2 s apart); the
dotted connectors (0.9 s); the swatches (0.6 s, 0.12 s apart); the reply card rising out of the envelope (1.4 s);
four petals drifting at the page edges (9 to 15.9 s); the reply sheet (0.55 s). Reduced motion: no opening, no
drifting petals, the bud is already open on the date, nothing moves.

## Couple switches

`template.json` lists `"options": ["liveMap", "dressColours"]` (version 1.0.1, owner 26 Dec 2026).

- **Live map** (`settings.liveMap`): on, a live Google map sits under a venue's mother-of-pearl plaque, in the
  frame of the kit's buttons (the same line, corners and cream), 86% wide and 4:3, and "Find the garden" stays on
  the plaque. Each venue has one map: functions at the same venue share the first one. A venue with no address or
  pin gets no map. Off or never set: the page is the same, byte for byte, as before the switch.
- **Dress colours** (`settings.dressColours`): off, the four swatches on the dress card are not drawn and the
  card closes under the last line. On or never set: the swatches as drawn.

## Where it differs from the kit (and why)

- **Small text is darker** (text contrast 4.5:1, rule 6). Labels `#9C8A84` → `#6E5E59` (on mother-of-pearl
  `#685853`); the soft lines of the cover card and "June 2027" on the date card `#A07C7E` → `#7E5B5D`; the big
  day number `#A07C7E` → `#9D7779` (3:1, large text). Lines and borders are unchanged.
- **Reduced motion shows the date at once** (the bud open, no pearl to touch), as the kit's notes say; the kit's
  page waited for a tap first.
- **The time on the date card** is the main function's time ("At 10:30 am"); the kit spelt it in words.
- **Keep this date** opens a short list (Google, Apple, Outlook) instead of going to Google only; closed, it is
  the kit's button.
- **Dress code:** the schema has one line of dress code for each function and no colours. The four swatches
  stay as pictures; the caption "Blush rose · colour inspiration" is left out, because it names a colour the
  couple did not choose.
- **Where:** every function with its own venue gets its own plaque; the garden picture is drawn once.
- **Timeline:** times are written as the platform writes them ("5:00 pm", not "17:00").
- **Reply form:** the real form, so it also has an answer for each function, people and food when the couple
  asks for them, the person check and the privacy line. The − and + buttons are 44 px (40 px in the kit).
  Without JavaScript the form is in the page and the envelope is not shown.
- **Long words shrink to fit their picture.** The cover card, the letter and the plaques are pictures of a
  fixed shape, so longer names, venues or notes are drawn smaller (never under 55%) until they fit. A letter
  over 330 letters keeps the same paper with its middle stretched.
- **No try-your-photo or upload block** (the kit's page has none either), no gift block, no guest uploads.
- Art: the kit's files as they are. The kit's sample photo (`photo.webp`) is not shipped.

Tests: `packages/template-kit/test/peony.test.ts` (markup, and a real browser when Chromium is installed).
