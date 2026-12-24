# Calla (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Calla), built in `templates/calla/` on 24 Dec 2026.
Owner: "The main priority is our template. The template looks and animations and everything … don't change
anything. The starting animation, the video opening, is very important for me." A sealed olive envelope opens
in the owner's film over sepia calla lilies; then four film-like scenes, one per screen: Save the Date, the
names over the couple's photo, the date on linen, and the monogram in a silver frame with a line typing out,
before the envelope closes again.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Olive and ivory**, the kit's only set.
Fonts: Pinyon Script and Cormorant Garamond, with the two "easy to read" and "modern" font choices like Rosé
Swan. Photos: the cover photo only (behind the names).

## The opening

The same structure and script as Rosé Swan's film opening, with this kit's numbers. A sealed still
(`assets/opening.webp`, 1080 × 1920) with "Tap the seal to open" (fading between 1 and 0.5 every 2.6 s) waits
for a tap; the kit puts no initials on this seal. The film (`assets/opening.mp4`, the web copy of the kit's
file: same 720 × 1280 picture, 0.7 MB instead of 7 MB, `data-cut="0.64 4"`) plays once: the flap and its wax
seal curl up while the lower half slides down, over the lilies (about 3.4 s). From 0.35 s before its end the
film fades over 0.9 s and, over its last picture, Save, THE and Date arrive (1.3 s each, 0.6 s apart), then
Next. A missing or stalled film (4 s) fades straight to the page; reduced motion shows no opening; without
JavaScript the page simply shows. The couple's song starts on the tap.

## How the content maps

| Page part | Comes from |
| --- | --- |
| 1 Save the Date (Cover) | the kit's words |
| 2 Names (Cover) | `people.primary`, "&", `people.secondary`, "are getting married" ("are getting engaged", "are celebrating their anniversary" by occasion); `cover.photo` behind them in the kit's sepia wash, or the kit's dark empty slot |
| 3 The date (Cover) | `mainDate` as DD, MM and YY on three lines; `city` under it |
| The couple's other blocks | `story`, every function (name, date, time, place, dress code, notes, map, Get directions, Add to calendar), the reply form, Watch live, Links, Good to know, "Leave a wish": between scene 3 and the last scene, in the couple's order |
| 4 Monogram (Footer) | the first letters of the two names in the silver frame; the kit's line "We can't wait to celebrate with you!"; the closing envelope; then "Made with Linksmyevent" and "Report this page" |

When the couple shows only the cover and the footer, the page is exactly the kit's four scenes.

## Motion

All of it is the kit's, with the kit's timings, in `script.js` (Web Animations and transitions; no keyframe
rules, no presets). Every backdrop drifts and zooms between 1.04 and 1.1 (16 s, there and back); the light
beam on the linen drifts across (9 s). Scenes play once, when half on screen. Names: the photo brightens
(1.4 s), the first name writes on (1.4 s), "&" fades in (0.9 s at 0.9 s), the second name writes on (1.5 s),
then the line (1 s), then Next. Date: the three numbers rise and clear 0.9 s apart (1.3 s each), then the
place (1.1 s). Monogram: the frame fades in from 0.94 (1.5 s), the letters write on (1.6 s at 0.5 s), the line
types out (65 ms a letter, 90 ms a space); 2.6 s later the pocket rises and the flap and seal come down
(2.2 s, the flap 0.25 s later), the seal breathes and "Tap the seal to open again" fades in (0.8 s). A tap on
the seal presses it and opens the envelope again (2.1 s). Next glides to the next screen (1.1 s, snapping
paused meanwhile); once a scene has played, a tap anywhere on it does the same.
Reduced motion: no opening, nothing moves, every word shows at once, and (as in the kit) the envelope lies
closed over the last scene as soon as it comes on screen; a tap on the seal lifts it at once.

## Where it differs from the kit page (and why)

- **Live content, not the sample.** Names, initials, date, place and photo come from the couple.
- **No "Tap to add your photo" box.** The kit lets a visitor try a photo in scene 2; only the couple adds
  photos, so the scene shows `cover.photo`, or the kit's empty slot without the box.
- **The closing line is the kit's own words.** The kit lists it as a field; the content has none for it, so it
  always reads "We can't wait to celebrate with you!". `cover.tagline`, `people.hosts` and `story.photo` have
  no place in this design and are not shown.
- **Scene 4 is the page's footer**, so it comes last, and the couple's other blocks sit between scene 3 and it.
  Next on scene 3 goes to whatever follows it.
- **Added, plainly, in the kit's own type and colours** (ivory on the page's sepia, Pinyon Script headings,
  Cormorant italic words, buttons shaped like the kit's photo box): the story's words, the functions, the real
  reply form, Watch live, Links, Good to know, the page's "Leave a wish" block, "Made with Linksmyevent" and
  "Report this page".
- **No countdown and no gallery.** The kit page has neither, so the Countdown and Album sections draw nothing.
- **Longer names step down in size** (over 10, 15 and 24 letters) and may wrap; the kit's sample names are seven
  letters. Up to 10 letters the size is the kit's.
- **Other occasions and one name.** "are getting engaged", "are celebrating their anniversary"; a page with one
  name has no "&" and one letter in the frame.
- **Text contrast.** Nothing had to be darkened or lightened: ivory `#E9E0CF` on sepia `#28231F` is 11.8:1.
- **Music.** The couple's song starts on the tap (the page's own button); the kit page has no tune.
- **Pictures.** The still is a lossy WebP at the same 1080 × 1920 (49 KB instead of 0.9 MB). The other art is
  the kit's own files, untouched. The film's web copy is used untouched.
- **The opening is as tall as the screen**, as in the kit (`100svh`); scenes keep the kit's 600 px minimum.

Kept as the kit has it, though it may be a slip there: the thin caret after the typed line is always drawn
(the kit's script hides it, but the kit's own style shows it again), before the typing and after it.

In the local preview a film is not sent in parts, so it starts from 0 s instead of 0.64 s there (0.64 s more
of the closed envelope). The real page server sends films in parts.

Tests: `packages/template-kit/test/calla.test.ts` (markup, and a real browser when Chromium is installed).
