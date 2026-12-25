# Nacre (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Nacre), built in `templates/nacre/` on 24 Dec 2026.
Owner: "The main priority is our template … don't change anything … the starting animation, the video opening, is
very important for me." Pearl stationery opened by hand: a pearl ginkgo envelope sealed in champagne wax opens,
the satin bow unties, the satin parts into a diamond, and the embossed card with the couple's names is the cover.
Then a booklet of pearl, paper and navy pages.

Made for: wedding, engagement, anniversary. Premium. Colours: **Pearl and navy**, the kit's only set. Fonts:
Pinyon Script, Cormorant Garamond and Jost (the kit's), with the "easy to read" and "modern" font choices.

## The opening

The same structure and script as Rosé Swan, with this kit's numbers. A sealed still (`assets/opening.webp`) with
the couple's live initials on the wax (`data-at=".505 .4965 .05"`) and "Tap the seal to open" waits for one tap.
The film (`assets/opening.mp4`, 720 × 1280, no sound) plays `data-cut="0.08 8.6"`; the still fades as it starts;
0.35 s before the end the film fades over 0.9 s and the cover lines arrive (1.1 s each, 0.18 s apart). A missing
or stalled film (4 s) fades straight to the page, reduced motion shows no opening, and without JavaScript the
page is simply there. The couple's song starts on the tap. The film is the web copy of the kit's file (same
picture, 2.3 MB instead of 10.8 MB), never re-timed or cropped; the still is the kit's picture as lossy WebP.

## How the content maps

| Page (kit) | Comes from |
| --- | --- |
| Envelope seal, pearl seals | First letters of `people.primary` and `people.secondary` |
| Cover card | `people.hosts` (or "Together with their families"), names, `mainDate` as DD.MM.YYYY, the venue of the main day's function, `city` |
| Countdown + scratch to reveal | `mainDate` (live clock); `cover.photo` under the pearl coating. No photo: the countdown fills the page |
| Location | each venue once: name, address (or `city`), Get directions; the kit's venue painting on the first |
| The Day | every function: time, name, its day (when there are several days), its venue (when there are several) and `notes` |
| Dress Code | every function's `dressCode` (with the function's name when there are several); hidden when there is none |
| Transportation, Where to Stay | `faq`: the first question on the paper card under the stamps ("Good to Know"), each other question in a pearl ginkgo frame |
| RSVP | the reply form (per-function answers, guests, food, message) under the envelope |
| Footer | the seal, "We can't wait to celebrate with you.", the names, the date |

The kit has no page for these, so they are drawn in the kit's plain page style: the story (`story.heading` or
"Our Story", `cover.tagline` in script, `story.text`), Watch live and Links. The design shows one photo
(`photoSpots`: cover only), so the album section never draws.

## Motion (all from the kit's page, same timings)

- Every section is a full-screen page that pins while the next slides over it (sticky with a computed `top`).
- Blocks fade and rise in once (20 px, 1.1 s). This is the kit's own transition in `script.js`, not the
  `fade-on-scroll` preset, so the distance and timing are the kit's.
- Scratch to reveal: rub the oval; past 45% cleared the rest fades (0.8 s). Enter or Space clears it.
- Dress Code: the double-line notched frame is drawn to the block's size.
- RSVP: the flap turns up (0.9 s), the envelope settles lower and smaller (0.8 s), the form opens (0.9 s). A link
  ending in `#rsvp` opens it.
- Reduced motion: no opening, nothing moves. Without JavaScript: pages are not pinned, the reply form is open.

## Where it differs from the kit (and why)

- **Words with no place in the content**: the venue description in Location, the paragraph under the dress code,
  the hotels' stay dates, rate code, parking and Book button, the "View pick-up point" button and the "Where to
  Stay" heading and intro are not in the content schema, so those lines are not drawn. The frames, card and art
  are the kit's.
- **Reply form**: the kit's mock (+1, children, a dietary box per guest) became the real form: phone, an answer
  for each function, number of guests, the couple's food choices, a note, the privacy line. Same look.
- **Preview notes** ("Sample photo…", "Sample names and details") are not part of the design.
- **Quiet text** is `#656A7F` instead of `#6B7085`, so small text reaches 4.5:1 on the ivory paper (rule 6).
- **Reply form touch sizes**: answers are 44 px tall (kit 38) and the − / + buttons 44 px (kit 40), a repo rule.
  The spacing above each question is as the kit's page shows it.
- **The cover grows** instead of spilling when names or the hosts line are very long, and long names step down
  in size. With ordinary names it is the kit's card exactly.
- Art over-sized for a phone was saved again as lossy WebP: `opening` (same size), `ginkgo` 680, `outfits` 440,
  `stamps` 440, `venue` 720 wide. The kit's sample photo and its synthesised tune are not shipped.

Left as the kit has it, although below 3:1: "Countdown" and "See you soon!" in white on the slate band (about
2.1–2.5:1). Changing it would change the kit's colours; it is large display text and the checker's accessibility
score is 100.

1.0.1 (24 Dec 2026): the address line in Location sits left of centre and the reply form's questions are
spaced as the kit's page draws them (the owner wants the kit copied strictly, slips included).

## Couple switches

- **Live Google map** (`options: ["liveMap"]`, 1.0.2, 25 Dec 2026). On: each venue that has a place gets a live
  Google map in Location, 4:3, in the same double line as the buttons, just under the painted view (first venue)
  or under the address (the others), above its "Get directions" button, which stays. Several functions at one
  venue share one map. Off or never set: the page is exactly as before (the test compares the two).

Tests: `packages/template-kit/test/nacre.test.ts` (markup, and a real browser when Chromium is installed).
