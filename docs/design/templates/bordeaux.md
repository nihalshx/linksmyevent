# Bordeaux (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Bordeaux), built in `templates/bordeaux/` on
24 Dec 2026. Owner: "The main priority is our template … don't change anything … the starting animation, the
video opening, is very important for me." Deep wine velvet, a dark peony and ivory satin: the velvet flap of an
envelope glows ruby and lifts, a white letter shows, a dark peony blooms through it, and the names stand on the
peony. Then pages of satin and petals, each at least one screen tall.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Wine and ivory**, the kit's only set.
Fonts: Unbounded (names, headings, the big date, the venue) and Montserrat (all small text, in spaced capitals),
with the "easy to read" and "modern" font choices. Photos: none, as on the kit's page.

## The opening

The same structure and script as Rosé Swan's film opening, with this kit's numbers. A sealed still
(`assets/opening.webp`, 720 × 1280) and "TAP ON THE ENVELOPE" wait for one tap. This kit's envelope carries a
drawn rose, so there are no initials on it. The film (`assets/opening.mp4`, 720 × 1280, no sound) plays
`data-cut="0.28 4.16"`; the still fades as it starts; 0.35 s before the end the film fades over 0.9 s and the
lines of the first screen arrive (1.3 s each, 0.26 s apart, from a 10 px blur). A missing or stalled film (4 s)
fades straight to the page, reduced motion shows no opening, and without JavaScript the page is simply there.
The couple's song starts on the tap. The film is the web copy of the kit's file (same picture, 1.1 MB instead
of 5.1 MB), never re-timed or cropped; the still is the kit's picture as lossy WebP (19 KB instead of 390 KB).

## How the content maps

| Page (kit) | Comes from |
| --- | --- |
| Names | "Wedding invitation" (or Engagement / Anniversary), `people.primary` & `people.secondary`, `mainDate` as `14 / FEBRUARY / 2027`, Scroll down |
| Welcome (satin) | `story.heading` (or "Dear family and friends!") and `story.text`. Drawn by the Story section |
| Date and venue (petals) | weekday and `mainDate` as `14 · 02 · 27`, the time of the first function on that day, then each venue once: its name, address (or `city`) and View on map. One place is headed "The venue"; several are headed by their functions' names |
| Schedule (satin) | every function: an icon (the kit's three, in turn), its name, its day when there are several days, its time, left then right down the centre line |
| Dress code (petals) | every function's `dressCode` (one line when they all say the same), the four colours of the design and the gown rail. Hidden when no function has one |
| Guest form (petals) | the reply form: name, phone, "Please confirm by DD.MM.YYYY" (`rsvp.deadline`) with a tick for each function, guests, food, a note |
| Watch live, Links, Good to know | `livestream`, `links`, `faq`, each a plain satin page in the style of the kit's Contacts page |
| Closing | the names, "Made with Linksmyevent", "Report this page" |

Date and venue, Schedule and Dress code are drawn by the Functions section. The Countdown and Photos sections
draw nothing: the kit's page has neither (`photoSpots` is all zero).

## Motion (all from the kit's page, same timings)

`script.js` runs everything with Web Animations, one CSS transition (the tick) and scroll-driven transforms; the
design uses no motion preset, because the kit's own moves differ from them.

- First screen: each line fades in from a 10 px blur, rising 10 px (1.3 s, 0.26 s apart, from 0.25 s); the
  peony zooms 1 → 1.08 and back (22 s); the scroll arrow bobs 5 px (1.8 s).
- Headings come in from a blur with a faint doubled ghost above and below that settles into one, the letter
  spacing closing in (1.5 s). Every other line fades in from a blur, rising 14 px (1.1 s), when 35% of it is
  on screen.
- Backgrounds drift slower than the page (up to 7% of their height); the first screen's peony moves at 35% of
  the scroll. Each page's edge (satin or petals) hangs 16% of the column over the page above.
- Schedule: the centre line draws down, each dot pops (0.5 s) and its event slides in from its side (1 s) as
  the line reaches it. Three events take 2.4 s as in the kit; more keep that pace (0.8 s each).
- Dress code: the four colour circles pop in one by one (0.7 s, 0.16 s apart). Tick: the square fills with a
  small spring (0.25 s). Reply sent: the thank-you line fades in from a blur (0.9 s).
- Reduced motion: no opening, nothing moves, nothing waits hidden. Without JavaScript: the same.

## Couple switches

1.0.1 (26 Dec 2026). The design lists both switches (`options` in `template.json`); the couple finds them in
Functions.

- **Live map** (`settings.liveMap`). On: each venue gets a live Google map between its address and "View on
  map", once per venue, in a 4:3 frame with the pill's own line and glass. "View on map" stays. Off or
  missing: the page is as the kit has it, with no map (the markup is the same byte for byte as 1.0.0).
- **Dress colours** (`settings.dressColours`). Off: the four colour circles are not drawn; the dress code lines
  are followed by the gown rail. On or missing: as the kit has it.

## Where it differs from the kit (and why)

- **Section order is the couple's.** A new page runs names, welcome, date and venue, schedule, dress code,
  guest form, then Watch live, Links and Good to know: the kit's order. Each page hangs the edge of the page
  that follows it (satin before satin, petals before petals), so any order joins up. The last page keeps the
  kit's long ending (36% of a screen of its fabric).
- **Contacts is not drawn.** The planner's paragraph, name and "Get in touch" have no place in the content.
  Its look is used for Watch live, Links and Good to know. So the dress code is followed by the guest form
  (petals on petals) on a new page, where the kit has satin between them.
- **The time under the date** is the first function of the main day (the kit's sample shows the ceremony's
  16:00 while its schedule starts at 15:00). Times read "3:00 pm" (the product's way), not "15:00".
- **Several functions and places.** The kit shows three events at one place. The schedule grows by one step
  for each function (three look exactly as in the kit) and the icons repeat in turn, whatever the function
  is; each place is shown once with its own View on map.
- **Dress code.** The paragraph is each function's own dress code. The four colour circles are the design's
  colours (they follow the palette); the gown rail is the kit's picture.
- **Guest form.** The kit's mock form (names of adults, names and ages of children, kept on the device) became
  the real form: phone, a tick for each function, number of guests, the couple's food choices, a note, the
  person check and the privacy line, in the kit's type, lines and ticks. After sending, Linksmyevent's line
  ("Thank you! Your reply is saved.") shows above the button instead of the kit's thank-you screen, and the
  button reads "Update my reply".
- **Sound button.** Linksmyevent's own "Play our song" button is drawn as the kit's round wine button, top
  right, shown once the film ends. The kit's synthesised tune and its "choose a song" picker are not shipped.
- **Long names and places** step down in size by the length of their longest word, so the wide capitals stay
  in the column. Up to eight letters a word (names) they are the kit's size exactly.
- **"Bigger text"** (Linksmyevent's button) makes the words 1.2 times larger inside the same column.
- **Tap targets.** Pills, ticks and the sound button keep the kit's size; an unseen area around them makes
  them tall enough for a finger. The − / + buttons are 44 px.
- **Added, in the kit's own type and colours:** the closing strip with the names and Linksmyevent's two links;
  "Leave a wish" (drawn by Linksmyevent) sits on satin.
- No colour had to change for the 4.5:1 rule.

Left as the kit has it: the form's letters are 3.4% of the column (about 13 px on a phone), so iPhones zoom in
a little when a guest taps a box. `people.hosts`, `cover.tagline`, `cover.photo`, `story.photo` and function
`notes` have no place in this design and are not shown.

Tests: `packages/template-kit/test/bordeaux.test.ts` (markup, and a real browser when Chromium is installed).
