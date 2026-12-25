# Photo Booth (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Photo Booth), built in `templates/photo-booth/` on
24 Dec 2026. Owner: "The main priority is our template. The template looks and animations and everything …
don't change anything. The starting animation … is very important for me." Crimson velvet, an antique gold
photo-booth plate and a red lace heart that says "Press the Button". Press it and the couple's photo strip
prints out of the slot; "Open invitation" lets rose petals fall and shows a collage, a countdown, the venue
and a reply card in a lace envelope.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Crimson velvet**, the kit's only set.
Fonts: Pinyon Script and Cormorant Garamond, with the "easy to read" and "modern" font choices like Rosé Swan.
Photos: the first four album photos, as the photo-booth strip (`photoSpots.gallery` is 4; no cover or story
photo, as on the kit page).

## The opening

This kit has no film: the opening is code, copied from the kit's script with its pieces, timings and easings.
It is a fixed full-screen block (`#pb-booth`, `data-part="envelope"`) over the hidden page, because the kit
shows the booth first and swaps it for the page.

1. The booth fades in (0.9 s); the heart breathes (scale 1 → 1.035, 2.6 s loop).
2. A press on the heart, on the brass button of the plate, or on the empty velvet: the heart dips and drops
   away to the lower right (1.1 s); the plate flashes blush through a masked `mix-blend-mode: color` layer
   (2.6 s); after 0.45 s the plate steps back and up (1.3 s); at 0.95 s "We are getting married!" and the names
   clear from a blur (1.3 s); at 1.85 s the strip prints out of the slot in four steps (3.6 s); then "Open
   invitation" rises in (0.9 s) and pulses (2.4 s loop).
3. Open invitation: the button dips (0.32 s); 13 rose petals drift down (6–7.6 s each, up to 1.6 s apart, each
   on one path of 72 samples); after 1.5 s the booth fades out (1.1 s) and the page fades in (1.1 s); the ten
   collage pieces land 240 ms apart.
4. "Go back" at the end of the page: crimson covers the screen (0.45 s), the booth returns with the plate
   flashing blush (1.5 s) and the heart coming back (0.9 s). The opening can be played again.

Reduced motion: no booth; the page shows, finished, and nothing moves. Without JavaScript: the same. The
editor's preview shows the page without the booth, as every design does.

## How the content maps

| Page (kit) | Comes from |
| --- | --- |
| Booth header | "We are getting married!" (engaged / celebrating our anniversary by occasion), `people.primary` & `people.secondary` |
| Photo strip (booth and collage) | `album.photos` 1–4 in black and white, then `mainDate` as 14.02.2027 |
| Collage | the kit's art; "Save the Date"; the heart with `mainDate` and `city` (a comma starts the second line); the disc with the first letter of `people.primary` |
| Play button on the disc | the couple's song (the page's own "Play our song"), when they chose one |
| Countdown | the live clock to the first function of the main day |
| "Formal invitation to follow" | `cover.tagline`, or the kit's words when there is none |
| The celebration (Functions) | every function: venue, address, day and time, dress code, note, View on map. One function is headed "The celebration"; several are headed by their names |
| Kindly reply (Reply) | the envelope and its card, "RSVP now", the reply form on the kit's cream sheet |
| End | the names, Go back, "Made with Linksmyevent", "Report this page" |

"Formal invitation to follow" is drawn after the countdown; when the countdown is off the cover draws it. The
Photos section draws nothing of its own: the kit page has no gallery.

## Motion on the page (the kit's, same timings)

`script.js` runs everything with Web Animations and two CSS transitions; no motion preset is used, because the
kit's own moves differ from them. Each line rises 14 px from a 4 px blur (1.1 s) when four tenths of it are on
screen. The reply card pops to 13% above its place with a springy ease (1.1 s, 0.45 s after the envelope is
six tenths in view), bobs 2.4% every 3.6 s, jumps to 30% on a tap (0.65 s) while the form rises in (0.55 s),
and sinks back to 13% (0.8 s) when the form closes; after a reply the thank-you stays 2.4 s. The disc and its
initial turn once in 6 s while the song plays.

## Where it differs from the kit (and why)

- **Share your address is not drawn.** The kit's button and sheet collect a guest's postal address; the content
  has no place for that. "Formal invitation to follow" stays.
- **The contact line is not drawn.** "For any questions, please write to us at …" needs an email address the
  content does not have.
- **The heart in the collage** shows the date and the city. The kit's third line (the country) has no field.
- **Photos.** The kit's four sample photos are not shipped. A frame the couple has no photo for stays dark
  (`#222`), which is the kit's own empty frame; with no photos the strip is four dark frames and the date.
- **The play button.** It plays the couple's song through the page's own song player and is drawn only when
  there is a song; without one the disc and its initial are a picture. The page's floating "Play our song"
  button is hidden when the disc does its job. The kit's "choose a song" picker is not shipped. The song starts
  on a tap of the disc, as in the kit, not on the first press.
- **Reply form.** The kit's mock form (kept on the device) became the real one in the same styles and words:
  phone, an answer for each function, guests (a list of 1 to the couple's limit), food, a note, the person check
  and the privacy line. With many functions the sheet scrolls. The thank-you line on the page stays for this
  visit only (designs may not store anything on the phone). "by 31 January 2027" follows "Let us know if you
  can join us" when the couple set a reply-by day.
- **Day and time** read "Sunday, 14 February 2027 · 10:30 am" (the product's way), not "16:00".
- **Several functions.** The kit shows one venue. Each function gets the kit's venue block with its diamond
  divider; dress code and note are set in the address's italic.
- **Added, in the kit's plainest type** (gold label, italic text, the "View on map" button, the thin gold line):
  the couple's story when they wrote one, Watch live, Links, Good to know, and the two Linksmyevent links under
  Go back. "Leave a wish" (drawn by Linksmyevent) takes the script heading and the cream sheet's colours.
- **Long names** on the booth step down in size (over 20 and over 36 letters) so they stay above the plate.
- **Tap targets.** View on map, RSVP now and Go back keep the kit's size; an unseen area makes them 44 px tall.
- **Headings for screen readers.** The names on the booth are a paragraph and the page carries a hidden `h1`
  with the names; the look is the kit's (the booth names keep the bold of the kit's heading).
- **Pictures.** The kit's art is used as it is (already at phone size); nothing was re-saved.
- No colour had to change for the 4.5:1 rule. The palette's `--accent` is the kit's gold (`#D7B98A`), because
  the checker wants the accent readable on the velvet; the heart red is `--heart`.

## Couple switches

`"options": ["liveMap"]` (version 1.0.1, 26 Dec 2026). **Live Google map** on: each venue that has a place gets
a live Google map between its details and "View on map", once (functions at one venue share one map). The kit
has no map, so the frame is the "View on map" button's own: a thin gold line, square corners, the dark wine
wash, three wide to two high across the column. "View on map" stays for every function. Off or never set: the
page is exactly as before. The design has no colour dots, so there is no dress-colours switch.

Left as the kit has it: after the strip has printed, the brass button on the plate plays the press again; a tap
on "Go back" is ignored until the collage has finished landing.

Tests: `packages/template-kit/test/photo-booth.test.ts` (markup, and a real browser when Chromium is installed).
