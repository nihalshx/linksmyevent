# Shikara Lake (premium wedding design)

The owner's design from the third kit (folder Shikara Lake), built in `templates/shikara-lake/` on 25 Dec 2026.
Embroidered Kashmiri curtains open onto a lake at dawn; scrolling rows a wedding boat from landing to landing, one
for each celebration. The owner's order: the look and the animations are not changed, and the opening film matters
most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Lake at dawn**, the kit's only set (paper
`#F8F2E6`, ink `#1D3646`, rust `#97381F`, teal `#1F6A6E`, gold `#B98A36`, dusk `#16284A`, desk `#24465A`). Fonts:
Aref Ruqaa and Alegreya (Tiro Devanagari Hindi and Noto Serif Malayalam for Hindi and Malayalam), with the "easy to
read" (Mukta, 12.5% larger) and "modern" (Jost) choices in the kit's own letters.

## The opening

A fixed block over the page (`data-part="envelope"`): the closed curtains (`opening.webp`) with "Tap to open the
curtains", under one full-size button ("Open the invitation"). The tap plays the kit's seconds of the film
(`data-cut="0.6 8.2"`), which then fades over 0.9 s onto the same lake, and the names are written on it. The page is
painted behind the film before the fade starts. A missing or stalled film (4 s) fades straight to the page (0.7 s);
reduced motion shows no opening; without JavaScript the page simply shows. Until the film ends the page cannot
scroll and the platform's floating buttons are hidden and out of the tab order. The film is the web copy of the
kit's file, never re-timed or cropped. The couple's song starts on the tap. A reload starts at the top, behind the
curtains; a link that ends in `#rsvp` goes to the reply after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Lake at dawn | `people.hosts`, the names, `mainDate` ("14 February 2027") and `city`. Long names shrink until the sky holds them |
| First sheet of paper | `cover.tagline`, `cover.photo` in the carved window, "Days to go" on four lotus leaves |
| The journey | every function: a landing chosen by its name, name, day, time, venue, address, `notes`, `dressCode`, Directions, Add to calendar, and the live map when the couple switch it on. The heading is "The engagement" or "The anniversary" for those occasions |
| Story, Photos | `story`, `album.photos` to swipe sideways (8 suggested) |
| Reply | "Will you come?", `rsvp.deadline`, the platform's real form on a letter over embroidered cloth |
| Watch live, Links, Good to know | `livestream` (its label is the sentence over "Open the stream"), `links`, `faq` |
| The lake at dusk | the names, five floating lamps, then the strip with the badge and "Report this page" |

**Pieces.** Each section file starts with a mark (`<!--sl:paper-->`, `<!--sl:days-->`, `<!--sl:cloth-->`) and
`layout.liquid` puts the pieces together in the couple's own order. Neighbours on paper share one sheet, so a part
that is off leaves no hole. Five chinar leaves fall over the first sheet, four over the second, three over the
others. "Leave a wish" is always last before the dusk, where the kit keeps its place.

**Landings** (`sections/_landings.liquid`) follow the kit's `KIND` and `pickArt`: a lantern tent for mehendi, music
and parties; a chinar island for ceremonies and engagements; a houseboat for receptions and dinners; a rose pavilion
for haldi, welcomes and breakfasts. Any other name takes the next free one. Checked against the kit's own code with
400 lists of names in English, Hindi, Malayalam and Tamil. One approved addition to the kit's list: the spellings
"mehandi" and "mehandhi" also bring the lantern tent.

## Motion (all from the kit, same numbers)

`script.js` runs everything; the design uses no motion preset, because none covers these.

- **The journey:** two layers stay put while the page scrolls. The lake pans, each landing glides in and slows as
  the boat reaches it, and the words rise between the layers, out of the mist. The boat rocks, 16 glints cross the
  water.
- **Words** are written from left to right (headings 1.3 s, the names 1.5 s) or rise 18 px in 1 s.
- **Leaves and lamps:** chinar leaves come down over the paper; lotus leaves and lamps rock on the water.
- **The reply:** when a reply is really saved, the letter folds into the painted box (1.7 s), the lid comes down and
  "Thank you" takes its place. A reply that fails leaves the letter open.

With reduced motion, and without JavaScript, the journey is a plain list with each landing's picture under its
celebration. That list is the page as it is written; `script.js` adds `sl-sail` to turn it into the journey.

## Different from the kit, and why

- The reply has the platform's phone field, its privacy line and the badge strip's two links.
- Times are written as the platform writes them: "9:00 am", not "9 am".
- Not drawn, because the content has no field for them: the closing line ("Your boat will be waiting."), and the end
  of the reply sentence (", so we can count the boats").
- The last celebration gets room under it when its words are longer than 42% of the screen. In the kit the end of
  such words (Directions, the map) stays under the lake for ever. Short words are not affected.
- A single word too long for the line even at half size breaks instead of shrinking to a few pixels, and very long
  names on the cover stop shrinking at 6% of the column (the kit goes on until they are smaller than the families'
  line). Every other name steps down exactly as in the kit, until the words fill 46% of the picture at most.
- The platform's own photo viewer and save-the-date page get two lines of CSS, so photos keep their shape there and
  never cover the viewer's buttons.
- "Play our song" and "Bigger text" are the platform's buttons. "Bigger text" uses the kit's sizes (25% larger).
- The kit's pictures are saved again as lossy WebP at twice the size they are drawn; its sample photos are not
  shipped.

Kept as in the kit: while the boat stands at a landing, the end of long words lies behind the landing until the
guest scrolls on, and chinar leaves pass behind words. "The celebrations" stands alone over the lake for a
screen before the first celebration.
