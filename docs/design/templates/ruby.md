# Ruby (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Ruby), built in `templates/ruby/` on 24 Dec 2026.
Crimson velvet, gold glitter and ivory lace: the glitter bursts away, velvet curtains sweep open on a dancing
couple, and the names write themselves over the stage. The owner's order: the template's look and animations
are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Ruby and gold**, the kit's only set.
Fonts: Great Vibes, Cormorant Garamond and Jost, with the two "easy to read" and "modern" font choices.

## The opening

A fixed block over the page (`data-part="envelope"`): the kit's glitter with "An invitation is hiding under the
glitter", the couple's live initials, "Blow on the glitter" and "or simply tap", under one full-size button
("Open the invitation"). Six gold glints flash on the glitter every 260 ms. On the tap the film fades in over
380 ms and plays the kit's seconds (`data-cut="0.44 5.52"`); 0.35 s before the end it fades over 0.9 s and the
live lines write on over the stage, which matches the film's last picture. A missing or stalled film (4 s)
fades straight to the page; reduced motion shows no opening; without JavaScript the page simply shows. The film
is the web copy of the kit's file (same 720 × 1280 picture, 2.6 MB instead of 9.9 MB), never re-timed or
cropped. The dancing couple is part of the owner's film and of `couple.webp`; they stay as they are. The
couple's song starts on the tap.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Glitter | First letters of `people.primary` and `people.secondary` |
| Cover (the stage) | `people.hosts` (or "Together with their families"), the names, "invite you to celebrate their wedding / engagement / 25th anniversary", `mainDate` as DD MM YYYY, the venue of the first function on the main day and `city` |
| Letter | `story.heading` (or "Dear family and friends"), `story.text`, the names as the signature |
| Save the date | `mainDate`: five calendar pages (the four months before, then the month, the day circled), the long date, the main function's name and time, Add to my calendar (Google, Apple, Outlook) |
| The evening | every function's time, name and `notes` (the venue name when there is no note); "The day" or "The celebrations" when it is not one evening |
| Where | `cover.photo` in the gold arch, then each function's venue, address and Get directions (one place is shown once) |
| Dress code | every function's `dressCode`; hidden when no function has one |
| Notes | `faq`: each question is a card title, each answer its text |
| Will you join us? | the reply form, in the page as in the kit (per-function answers, people, food, note), `rsvp.deadline` |
| Our moments, Watch live, links | `album.photos` (the first four, in gold arches), `livestream`, `links` |
| Closing | the names |

## Motion (all from the kit, same timings)

`script.js` runs everything; the design uses no motion preset, because the kit's own timings differ from them
(blocks fade up 18 px over 1.1 s). The film opening, the lines writing on (names 1300 ms, others 800 ms), the
couple swaying (8.4 s), the envelope rising and the card sliding out with the scroll, the calendar page flip
(720 ms, tap or swipe up), the pearl strand (3.2 s), the gold line of the timeline (2.2 s), the photo zoom in
the arch (16 s), 26 gold sparkles on a canvas, and the reply button sliding up (0.5 s). Reduced motion: no
opening, no sparkles, nothing moves, pages still turn.

## Where it differs from the kit (and why)

- **No "Use my breath" button.** Event pages forbid the microphone for every design (`Permissions-Policy:
  microphone=()` in `packages/renderer/src/security.ts`), so the button could only ever say "No microphone
  here". The words "Blow on the glitter, or simply tap" stay.
- **Reduced motion shows no glitter** (the repo's rule for openings); the kit kept the glitter until a tap.
- **Dress code:** the schema has one line of dress code for each function. The kit's five named colour dots
  and "For her / For him / Kindly avoid" have no field, and fixed colours would contradict a couple who writes
  "Yellow". They are left out; the four fabric tiles stay as pictures, without their names.
- **Where:** the kit's "By car" and "Stay" notes have no field (such notes go in Notes, from `faq`). The arch
  shows the couple's cover photo; the kit's `venue.webp` is a sample photo and is not shipped. Without a cover
  photo there is no arch. No map is embedded, as in the kit.
- **Save the date:** "welcome drinks at half past five" became the main function's name and time. "Add to my
  calendar" opens a short list (Google, Apple, Outlook) instead of going to Google only.
- **Reply form:** the real form, so it also has the phone, an answer for each function, people and food when
  the couple asks for them, the person check and the privacy line. "I'll reply a little later" shows only when
  there is one question for the whole page. The words on the Send button are centred (in the kit they sit at
  the top of the button).
- **Sections the kit's page does not have** are drawn with its own pieces: photos ("Our moments", up to four
  in the gold arch), Watch live and links (gold buttons on the dark page). `photoSpots.gallery` is 0, so no photos show, as on the
  kit's page.
- **Long content:** very long names make the stage taller instead of covering the couple; a letter over 420
  letters lies as a card on the satin instead of in the envelope, where it could not fit.
- The reply button moves above Linksmyevent's own "Bigger text" and song buttons when the page has them.
- `cover.tagline` and `story.photo` have no place in this design and are not shown.
- Art: the kit's files as they are; only the gold leaf was re-saved smaller (it is drawn 34 px wide).

## Couple switches

1.0.1 (26 Dec 2026). `template.json` lists `"options": ["liveMap"]`.

- **Live Google map** (`content.settings.liveMap`). On: every venue that has a place gets a live Google map
  between its address and "Get directions", in the arch's own double gold line on the dark page (4 : 3, 86% of
  the column). Functions at one venue share one map; "Get directions" stays. Off or missing: the page is as the
  kit draws it, with the same markup as 1.0.0 (only "Get directions").
- **Dress colours** is not offered: this design draws no colour dots. The four fabric tiles are pictures and
  always stay.
- The photo gallery is off (`photoSpots.gallery` is 0), as the kit's page has none.

Tests: `packages/template-kit/test/ruby.test.ts` (markup, and a real browser when Chromium is installed).
