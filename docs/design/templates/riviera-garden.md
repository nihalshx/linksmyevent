# Riviera Garden (premium wedding design)

The owner's design from the second kit (folder Riviera Garden), built in `templates/riviera-garden/` on 25 Dec 2026. A watercolour garden invitation by the sea: a sealed sage envelope opens in the owner's film, flowers rise
off its lining and fly into an arch around an oval, and the couple's names are written into it. The owner's
order: the template's look and animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Garden and cream**, the kit's only set.
Fonts: Petit Formal Script and EB Garamond, with the two "easy to read" and "modern" font choices. Photos: the
cover photo (in the portrait oval) and four gallery photos (the strip under the story).

## The opening

A fixed block over the page (`data-part="envelope"`): the kit's sealed envelope (`opening.webp`) with the
couple's initials on the gold wax (`data-at=".5 .519 .036"`, kept on the wax whatever the screen's shape) and
"Tap to open" (fading between 1 and 0.5 every 2.6 s), under one full-size button ("Open the invitation"). On the
tap the film plays the kit's seconds (`data-cut="0 5.8"`): the flap lifts, the flowers fill the page and fly into
the arch, the sea paints itself in. 0.35 s before the end the film fades over 0.9 s into the live cover, which is
the same picture in the same place; then the line, the names (1.3 s each) and the date (0.9 s) are written into
the oval 0.3 s apart, and seven loose petals fall. The couple's song starts on the same tap, and
the page is painted behind the film once it has run for a second, so the hand-over starts on time. A missing or stalled film (4 s) fades straight to the page;
reduced motion shows no opening; without JavaScript the page simply shows. The film is the web copy of the kit's
file (same 720 × 1280 picture, 3.5 MB instead of 16 MB), never re-timed or cropped; the still is the kit's
picture at the same 1536 × 2736, saved as a lossy WebP (0.7 MB instead of 4.2 MB).

## How the content maps

| Page part | Comes from |
| --- | --- |
| Envelope seal | First letters of `people.primary` and `people.secondary` |
| Cover | "WE’RE GETTING MARRIED" on the curve ("WE’RE GETTING ENGAGED", "OUR 25TH ANNIVERSARY" by occasion), the names, `mainDate` on three lines, Discover (to the next block) |
| Countdown | "Until" and `mainDate`; days, hours and minutes to the first function on the main day; the hanging garland |
| Welcome (Functions) | `people.hosts` (or "Together with their families"), the names, the kit's request line, the weekday and `mainDate` in words ("the fourteenth of February / two thousand and twenty-seven"); the meadow |
| Ceremony & Reception (Functions) | the first function on the main day in the scalloped arch: venue, `city`, date, time, address, notes, the villa painting, Open in Maps, Add to Calendar (the calendar file) |
| Dress Code (Functions) | every function's `dressCode` (one shared dress code is written once); hidden when no function has one |
| Wedding Day Programme (Functions) | every function's time and name in the painted wreath (with the day when the functions are on more than one day) |
| The Weekend (Functions) | every other function on one of the kit's cards: name, venue, date, time, address, notes, Open in Maps, Add to Calendar; between the two medallions |
| How it all started… (Story) | `story.heading` (or the kit's words), "Our Story" opens `story.text` (an empty line starts a new paragraph); under it the first four `album.photos`, drifting until touched |
| Portrait | `cover.photo` in the oval on sage stripes, before the reply form (before the closing when the form is off); not drawn without a photo |
| RSVP | `rsvp.deadline` and the reply form (the platform's real form) |
| Good to know | `faq` on the kit's travel card: each question as a title with its answer, a line between two |
| Watch live, Links | `livestream`, `links`, as the kit's plain small-capital links |
| Closing | "With love", the names, the meadow |

`cover.tagline` and `story.photo` have no place in this design and are not shown.

## Motion (all from the kit, same numbers)

`script.js` runs everything with the kit's keyframes and durations; the design uses no motion preset.

- The plaque (countdown), the scalloped arch (venue) and the wavy frame (dress code) are drawn by code to fit
  whatever words are inside them, and redrawn when their size changes.
- `data-in` is how a painting arrives when it is scrolled to: `bloom` (1.5 s), `grow` (1.8 s), `hang` (1.7 s),
  `hangkey` (1.7 s), `arrive` (2.2 s), `drive` (1.9 s), `sail` (2.2 s). Words fade up 18 px over 0.95 s, 90 ms
  apart.
- `data-idle` is how it lives afterwards, paused off screen: `sway`, `breeze`, `swing`, `palm`, `rock`, `key`,
  `hat`, `purr`, `hover`, and `flutter` (a butterfly is two halves of one painting folding at the body). On the
  cover the idle movement starts from the film's last picture.
- A countdown number that changes fades up (0.6 s). The story opens under its button (0.7 s). The photographs
  drift sideways and back until someone touches them.
- Reduced motion: no opening, nothing moves, everything shows at once. Without JavaScript: the page shows, the
  story is open, the painted frames are not drawn (the venue's words keep a plain paper arch).

## The couple's switch

`template.json` lists `"options": ["liveMap"]`. The kit draws the villa and gives only map links, so:

- **Live map** (`settings.liveMap`): on, a live Google map of each venue sits in the frame of the kit's cards
  (the same line and paper): inside the arch between the address and the villa, and on a function's card above
  its links. Each venue has one map; a venue with no address or pin gets none. Open in Maps stays. Off or never
  set: the page as drawn.
- `dressColours` is not offered: the kit has no dress-colour dots or swatches.

## Where it differs from the kit (and why)

- **Live content, not the sample.** Names, initials, dates, places, programme, story and photos are the
  couple's. The kit's five sample photographs are not shipped.
- **Not drawn (content with no field):** Wedding Day Transportation (shuttle and valet), Travel & Stay (the
  hotels, their prices and phone numbers), the transport question in the reply form, the dress note under the
  dress code ("Long gowns in the colours of the garden…"), and "Join us the evening before" under The Weekend.
  The little shell above Travel & Stay goes with its block and is not shipped.
- **Their paintings are kept on the cards that are drawn.** The kit has four cards (the dinner, the travel card
  and two hotels), each with its own paintings in its own places. The function cards take the dinner's and the
  two hotels' paintings in turn (lily, hummingbird and starfish; key, suitcases and door; loungers, hat and
  scooter); Good to know takes the travel card's (palms, sailboat, scallop, car) and its butterfly. The bus and
  car icons and "Please tell us which you prefer in your RSVP" are left out.
- **Headings follow the content.** "Ceremony & Reception" is kept for a wedding with one function; with more,
  the arch carries the main function's name. "Wedding Day Programme" becomes "Wedding Programme" over several
  days (Engagement, Anniversary by occasion). "The Weekend" is kept when every function is on a Friday, Saturday
  or Sunday; otherwise "The Celebrations". Function cards show the function's name above the venue, the way the
  kit's hotel cards show their tag.
- **The request line** is the kit's ("request the pleasure of your company as they exchange their vows by the
  sea"); for an engagement or an anniversary it ends "as they celebrate their engagement" / "their 25th
  anniversary".
- **The order is the couple's.** Welcome, the venue, the dress code, the programme and The Weekend are one
  block (Functions); the story, the countdown and the reply form go where the couple puts them.
- **Programme:** the last line "Until 1:30 am / Celebration" has no field. Up to four functions (the kit's
  number) sit exactly as in the kit. Five sit a little closer, so the first line stays under the small butterfly;
  more than five are also a little smaller, so they stay in the wreath. Lines with a day ("12 Feb · 9:00 am") or
  more than four lines are wider than the kit's, so each stands up to 7 % to the left or right, where the wreath
  is open, at 16 px instead of 18 and with a soft halo of the paper behind the letters.
- **Function cards** have a little more room than the kit's hotel cards, because the kit's paintings would lie on
  the couple's words: the door's card is 22 px taller at the bottom, the card after the scooter starts lower, a
  function name over 16 letters starts under the painting in the card's corner, and an address keeps 36 px clear
  at the sides (28 px on phones up to 365 px). The hummingbird, suitcases and hat hang under the date row
  instead of at a share of the card's height, so they never cover a date when a card is short; the bird of a card
  with a one-line address stands where the kit's does. On wide phones the links of the door's and the scooter's
  cards stay one under the other.
- **Good to know:** a question over 18 letters keeps 36 px clear at the sides, and a long first one starts under
  the palms (78 px down, where the kit's title stands below its icon).
- **The smallest phones (up to 340 px):** the venue name is 20 px instead of 23, the date 15.5 px and the time
  20 px instead of 22, so long Indian venue names do not break inside a word.
- **Long names are written smaller** in the oval (over eight letters in a word) and in the welcome (over
  eleven), so they stay inside; in the closing from fourteen. Up to that the size is the kit's. A name of several words turns to a new line
  before the sprigs beside the welcome.
- **Add to Calendar** is a link to the calendar file (the kit builds the same file in the page).
- **Reply form:** the real form, so it also has the phone, an answer for each function, food when the couple
  asks, the person check and the privacy line. The guest count is a number box between the kit's − and +.
  Once the reply is saved, the kit's thank-you takes the form's place ("Thank you. We can’t wait to celebrate
  with you." or "Thank you for telling us. You will be missed."); a problem shows as the platform's message under
  the button.
- **Music.** The couple's song starts on the tap that opens the envelope, as in Rosé Swan and the other designs
  (the kit keeps its built-in harp tune off until the guest asks), and stops and starts with the page's own
  button, drawn as the kit's round sound button. With no song there is no button; the harp tune is not shipped.
- **Text contrast (4.5:1).** Small soft text `#6E6F5D` → `#6A6B59` (4.38 → 4.65 on cream); placeholder words
  `#8A836F` → `#7A735F` (3.66 → 4.58 on paper). Nothing else changed.
- **Pictures** re-saved as lossy WebP (quality 84) at twice the size the page draws them at 460 px; the cover at
  1080 px wide because it fills tall screens. Nothing is cropped or redrawn.
- **Added plainly:** "Leave a wish" (page background and heading font only), "Made with Linksmyevent" and
  "Report this page" under the closing meadow.

Kept as the kit has it: the tendril of the corner rose lies over the top of the name field, and the portrait is
held low in its oval (`object-position: 50% 78%`), so a very tall phone photo loses more from its top.

In the local preview a film is not sent in parts; this film starts at 0 s, so nothing differs.

Tests: `packages/template-kit/test/riviera-garden.test.ts` (markup, the switch, and a real browser when Chromium
is installed).
