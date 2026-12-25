# Midnight Lace (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Midnight Lace), built in `templates/midnight-lace/` on
24 Dec 2026. Owner: "The main priority is our template. The template looks and animations and everything … don't
change anything. The starting animation … is very important for me." A midnight-navy envelope sealed in cream wax
parts along its flap over "You are cordially Invited"; then a stack of navy cards edged in silver lace, each its own
full screen, snapping lightly into place.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Midnight and silver**, the kit's only set
(navy `#111A2C`, silver `#DCE0E8`, dim silver `#A9B0C0`, wax `#D6CEAD`). Fonts: Bodoni Moda, Pinyon Script and Jost,
with the two "easy to read" and "modern" font choices like Rosé Swan. Photos: the cover photo and one more on the
Thank You card (Gallery 1); the kit page has no gallery.

## The opening (code, no film)

This kit has no film: the envelope is built in code from the kit's own pieces and plays with the kit's numbers.

- Pieces: the navy paper with "You are cordially / Invited" lying on it; over it the envelope back (linen texture at
  72% brightness, a top and a bottom flap cut from the same texture, two fold lines in `#4A5A82`), clipped along the
  right flap's V; the big right flap (`flap-r.webp`) with a glint and the wax seal on its tip (34% across, 50% down)
  carrying the couple's initials; "Tap the seal to open" at 11% from the bottom.
- Sealed: the seal breathes, scale 1 → 1.04 → 1 over 2.4 s, for ever.
- Tap (anywhere, one button over the whole envelope, "Open the invitation"): the hint fades (0.3 s); the seal presses
  in, 1 → 0.9 → 1 (0.42 s). Then the flap and seal glide right to 104% with a tilt of up to −9° (2.3 s,
  `cubic-bezier(.4,0,.15,1)`, perspective 1400 px), the seal turns 12° (same 2.3 s), the glint crosses (1.3 s), and
  the rest slides left to −104% (2 s after 90 ms, `cubic-bezier(.45,0,.2,1)`). The words are read until 3.5 s; the
  cover's lines rise and the envelope fades (1.1 s).
- Reduced motion shows no opening. Without JavaScript the page simply shows. The couple's song starts on the tap.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Seal | First letters of `people.primary` and `people.secondary` |
| Cover | `cover.photo` in the lace frame, in black and white (the empty frame when there is none); names; `mainDate` as month / weekday, day, "At 10:30 AM" / year (the time is the first function on that day; none when no function is on the day); that function's venue (or the first function's) and `city` |
| Timeline (Functions) | every function: time on a 24-hour clock as the kit writes it (with "Fri 12 Feb ·" before it when the functions are on more than one day) and name |
| Details (Functions) | Dress code: the kit's five dots and every function's `dressCode` in words (hidden when no function has one). Then every venue once: name, address, notes, Open in Maps. One venue is headed "Location"; several are headed by their functions' names |
| RSVP (Reply) | "Kindly / RSVP", Reply online, "By 31 January 2027" from `rsvp.deadline`; the reply form in a sheet from the bottom of the screen |
| Thank You (Footer) | the first album photo in black and white with a slow zoom (no frame when there is none), "Thank You", names · `mainDate` as DD.MM.YYYY |
| Watch live, Links, Good to know | `livestream`, `links`, `faq`, each in the kit's framed card |
| Countdown, Story, Album | nothing: the kit page has none of them |

## Motion

All of it is the kit's, with the kit's timings, in `script.js` (Web Animations and transitions; no keyframe rules, no
presets): each card's lines fade up 10 px (1 s each, 0.15 s apart) when 35% of the card is on screen; the
timeline's dividers draw in (1 s); the dress-code dots pop in with an overshoot (0.5 s each, 0.12 s apart, 0.5 s
after the card); the lace border fades in (1.4 s); "Thank You" writes on (1.8 s after 0.3 s) while the photo zooms
1 → 1.09 (14 s); the sheet slides up (0.55 s) under a scrim (0.35 s). Reduced motion: no opening, every line shown
at once, no write-on, no zoom.

## Couple switches

1.0.1 (26 Dec 2026, the owner's decision: the design stays as drawn and the couple gets switches in Functions).
`template.json` lists `"options": ["liveMap", "dressColours"]`.

- **Live map** (`content.settings.liveMap`). On: each venue's block in the Details card gets a live Google map
  (`maps_embed`) between its address and "Open in Maps", which stays. The map is the card's full width, 4:3, in the
  card's own thin silver line with square corners, on envelope navy while it loads, and in black and white like
  the design's photos. Each venue has one map (functions at the same venue share it); a venue with no address
  and no pin has none. Off or not chosen: the page is the same, byte for byte, as 1.0.0.
- **Dress colours** (`content.settings.dressColours`). Off: the five dots are not drawn and the couple's words sit
  directly under "Dress code". On or not chosen: as drawn.

## Where it differs from the kit page (and why)

- **Live content, not the sample.** Names, initials, date, time, venue, functions, photos and the reply-by day come
  from the couple. The kit's two sample photos are not shipped.
- **One button over the envelope.** In the kit the seal is the button and a tap anywhere opens; here one full-size
  button labelled "Open the invitation" does both, so the keyboard ring is drawn just inside the envelope's edge
  instead of round the seal.
- **No phone number on the RSVP card and no Hotel block.** The content has no field for either. "Reply online" sits
  22 px under "RSVP", where the phone line's gap was.
- **Dress code.** The kit shows five colour dots as the dress code itself. The content has the dress code only in
  words, so the words are written under the dots and the dots stay as the design's own decoration (hidden from
  screen readers). **They are always the kit's wine, emerald, black, grey and ivory, whatever the couple wrote**; the couple can hide them (see Couple switches).
- **Timeline.** With functions on several days the day is written before the time; the kit's sample is one day.
- **Reply form.** The kit's mock form became the real one in the same sheet, type and words: phone is optional, an
  answer for each function ("Joyfully yes" / "Sadly no"), guests (− / + round the number, up to the couple's limit),
  food, a note, the privacy line.
- **Touch targets.** The − / + buttons and the yes / no rows are 44 px (40 px in the kit); "Open in Maps" keeps its
  size and has a 44 px tap area.
- **Added, in the kit's framed card and type:** Watch live, Links, Good to know. The page's "Leave a wish" block
  takes Bodoni capitals for its heading. Under "Thank You", "Made with Linksmyevent" and "Report this page" stand
  where the kit has its "Sample names, details and photos" tag.
- **Not drawn:** countdown, story and gallery (the kit has none). A couple's story text is kept but not shown by
  this design.
- **Lines wait hidden only when the script runs.** Without JavaScript or with reduced motion everything is simply
  there. A card much taller than the screen (many questions, many venues) comes in when it fills 70% of the screen,
  because 35% of it can never be on screen at once.
- **Long names** step down in size (the longest word decides) so no word breaks.
- **Text contrast.** No colour had to change: the kit's silver and dim silver on navy pass 4.5:1.
- **Music.** The kit's preview has none; the couple's song (when they chose one) starts on the tap.

Known small thing: the kit's wide letter-spacing on small capitals also spreads Malayalam and Hindi letters (venue
and function names in those scripts read a little loose).

Result: all ten checks pass; heaviest page about 850 KB; Lighthouse mobile accessibility 100. The design folder is
about 0.75 MB (no film). Tests: `packages/template-kit/test/midnight-lace.test.ts` (markup, and a real browser when
Chromium is installed).

1.0.2 (25 Dec 2026): after a reload the page starts at the top again, so the opening always ends on the cover (the browser used to put back the old scroll position behind it).
