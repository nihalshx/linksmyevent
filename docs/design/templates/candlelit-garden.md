# Candlelit Garden (premium wedding design)

The owner's design from the second kit (folder Candlelit Garden), built in `templates/candlelit-garden/` on
25 Dec 2026 (version 1.0.1 after the review of the same day). An embroidered silk envelope opens onto pale cream, a garden paints itself in, its flowers move in a
light breeze, and each celebration has its own pair of candles, lit as the guest reaches it. The owner's order:
the template's look and animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Cream and wine**, the kit's only set
(cream `#FCF8EF`, wine `#7A1B2E`, ink `#46202A`, olive `#5E6130`, silk `#5C5A24`). Fonts: Imperial Script and
EB Garamond (Tiro Devanagari Hindi and Noto Serif Malayalam for Hindi and Malayalam), with the two "easy to read"
and "modern" font choices in the kit's own letters.

## The opening

A fixed block over the page (`data-part="envelope"`): the kit's silk still (`opening.webp`) with the couple's
initials stitched on it (`data-at=".5 .3 .085"`, the kit's thread-coloured script) and "Tap to open", under one
full-size button ("Open the invitation"). On the tap the film plays the kit's seconds (`data-cut="0 2.55"`) until
the silk has opened onto plain cream, then fades over 0.8 s while the garden starts to paint itself in. A missing
or stalled film (4 s) fades straight to the page (0.7 s); reduced motion shows no opening; without JavaScript the
page simply shows. Until the tap the silk is the only thing to tap or tab to: the page cannot scroll, and the
platform's floating buttons ("Bigger text", "Play our song") wait with it. The film is the web copy of the kit's file (same picture, 2.0 MB instead of 9.9 MB), never
re-timed or cropped. The couple's song starts on the tap.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Silk | the first letters of the two names |
| Cover, inside the first painting | `people.hosts`, the names around "&", `mainDate` ("9 October 2027") and `city`, `cover.tagline`. Names shrink to fit; if space is short the tagline moves just below the cover |
| Story, under the first garland | `story.heading`, `story.text`, and in the flowered oval `story.photo`, or else `cover.photo`. With no story, or the story switched off, the garland and the oval with `cover.photo` still follow the cover, as in the kit (`sections/_oval.liquid`, drawn by `cover.liquid`) |
| The celebrations | every function: a pair of candles (the four pairs in turn, left and right), a small painting chosen by its name, name, day ("Friday, 8 October"), time, venue, address, `notes`, `dressCode`, Directions, Add to calendar. The heading is "The engagement" or "The anniversary" for those occasions |
| Photos | `album.photos`, six at most, to swipe sideways |
| Reply, under the second garland | "Will you come?", `rsvp.deadline` ("Please tell us by 1 September."), the platform's real form in the kit's shapes |
| Watch live, under the flower boat | `livestream.url` and its label on the button ("Open the stream" when there is none) |
| Links, Good to know | `links`, `faq` (under the still life) |
| Days to go, under the candelabra | counts to the first function of the main day; not drawn after the day |
| Closing, over the last painting | the names |

The small paintings follow the kit's `KIND` list word for word (English, Hindi or Malayalam): a coffee pot for
breakfasts and lunches; glasses for welcomes, parties and sangeet; a lantern for dinners, receptions and mehendi;
lemon blossom for ceremonies, haldi and engagements; any other name takes the next free one
(`sections/_emblem.liquid`). The windows onto the four paintings and their candle positions are written by the
kit's own `art()` with its numbers (`sections/_art.liquid`).

## Motion (all from the kit, same numbers)

`script.js` runs everything; the design uses no motion preset, because none covers these.

- **The garden paints itself in** over 3.4 s from the corners, and **the breeze** never stops: one WebGL 2
  picture maker bends a net over each painting (the kit's `GARDEN` table and `WIND` 1.35) and copies it into the
  windows on screen. Without WebGL the paintings stand still and everything else works.
- **Candles:** one filmed flame (72 frames, a 3.5 s loop), each candle at its own pace; the halo follows the
  flame's brightness and the wax glows. On the cover they light 3 s and 3.8 s after the opening; at each
  celebration 0.3 s and 0.95 s after it is reached; the candelabra's five 0.38 s apart. A tap puts one out or
  lights it again.
- **Words** rise 22 px over 1 s; names and headings are written from left to right (1.5 to 1.7 s).
- The lantern, lemons and glasses swing (2.7 to 3.3 s), coffee steams (3.2 s), the boat rocks (3.4 s) over its
  ripples, the moth arrives after 3.6 s and circles every 11 s, a petal falls every 2.6 s on the cover and the
  closing, the flowers round the photo nod, and the sealed letter rises (1.1 s) when a reply is saved.
- Reduced motion: no opening, the paintings are plain pictures, every candle is lit and still, nothing moves;
  only the countdown's numbers change.

## Couple switches

`template.json` lists `"options": ["liveMap"]`.

- **Live map** (`settings.liveMap`): on, a live Google map sits under each celebration that has an address or a
  pin, in the kit's own frame (the column's width less its margins, 230 px tall, the kit's thin wine line), and
  Directions stays. This is the kit's own switch, so every celebration has its map, as the kit draws it. Off or
  never set: the page as drawn.
- **Dress colours:** not offered. The kit has no dress colour dots.

## Where it differs from the kit (and why)

- **Pictures are smaller files, not different pictures.** The four paintings are 1152 × 2052 lossy WebP (about
  250 to 320 KB each, instead of 5 MB), the silk still the same size (630 KB instead of 5.8 MB), the flame sheet
  two thirds of its size (80 × 282 a frame), the small paintings twice the size the page draws them. The kit's
  `a/local` copies and its two sample photos of a couple are not shipped.
- **No text had to be darkened:** every small colour already passes 4.5:1 on the cream.
- **Times** read as the platform writes them ("7:30 pm to 11:00 pm"; the kit wrote "11 pm").
- **Add to calendar** is a link to the platform's calendar file for that function; the kit built the file in the
  page.
- **Reply form:** the platform's real form, so it also has Phone (optional), the person check, the privacy line
  and the platform's messages; the number of people is the platform's − 1 + field drawn as the kit's figure;
  food is the kit's row of choices. A function the couple does not ask about is not listed. After sending, the
  sealed letter and "Thank you, name." take the form's place, as in the kit.
- **Words with no place in the schema are not drawn:** the line under "Watch live" and the closing line under
  the names were the sample couple's own words.
- **One photo in the oval:** when the story has its own photo, the cover photo has no place on this page (the
  kit's own rule: the story's photo first).
- **Font choices:** the platform's two names, the kit's letters. "Easy for elders" is Mukta throughout, 12.5%
  larger; "Modern" is Jost. Both step headings down to two thirds and keep Mukta and Noto Serif Malayalam behind
  them for Hindi and Malayalam. (Rosé Swan's two choices use other letters.)
- **A word too long for its column** (an address typed without spaces) breaks onto the next line; in the kit it
  runs off the page.
- **Bigger text** is the platform's button (the whole page 1.2 times larger); the cover refits itself.
- **The countdown** counts to the first function of the main day (the kit counted to one date and time), and
  without JavaScript shows only the days.
- **"Leave a wish"** is the platform's block, placed where the platform puts it; only its heading takes the
  design's script.
- **Without JavaScript** the paintings are plain pictures and the candles stay as painted, unlit.
- "Play our song" moves out of the page column by script: the column is a size container (the kit's `cqw`
  sizes), and some browsers pin a floating button to a size container instead of the screen.

1.0.2 (25 Dec 2026): after a reload the page starts at the top again, so the opening always ends on the cover (the browser used to put back the old scroll position behind it).
