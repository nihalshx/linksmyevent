# Raj Bagh (premium wedding design)

The owner's design from the second kit (folder Raj Bagh), built in `templates/raj-bagh/` on 25 Dec 2026
(version 1.0.0). Palace doors open onto a palace on a lake at night, and the page is one walk: scrolling down moves
the camera sideways through painted halls, one for each part of the invitation. The owner's order: the template's
look and animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Palace halls**, the kit's only set (one
deep colour for each hall, gold `#ECCD8C`, ivory `#FBEFD6`, lake night `#0C2E35`). Fonts: Cormorant Upright and
Marcellus (Tiro Devanagari Hindi and Noto Serif Malayalam for Hindi and Malayalam), with the two font choices "Easy
for elders to read" (Mukta, 12.5% larger) and "Modern and plain" (Jost) in the kit's own letters.

## The opening

A fixed block over the page (`data-part="envelope"`): the closed doors (`opening.webp`) with the kit's gold emblem on
their seal (`data-at=".5 .6 .02"`; this kit has no initials) and "Tap to enter", under one full-size button ("Open
the invitation"). On the tap the film plays the kit's seconds (`data-cut="0 5.6"`). From 5.25 s it fades over 0.9 s
while the names arrive on the live welcome hall, which is drawn to match the film's last picture. A missing or
stalled film fades straight to the page (0.7 s); reduced motion shows no opening; without JavaScript the page simply
shows. Until the tap the page behind is not drawn; it is drawn on the tap, while the doors still
stand closed, so the hand-over never stops for its first painting. It cannot scroll until the hand-over. The film is the kit's web film, never re-timed or
cropped (4.5 MB). The couple's song starts on the tap.

## How the content maps

| Hall | Comes from |
| --- | --- |
| Doors | the kit's emblem |
| Welcome, over the lake | `people.hosts`, the names around "&", `mainDate` ("14 February 2027") and `city`. Names shrink until they fit |
| Invitation, crimson | `cover.tagline` and `cover.photo` in the arched frame; left out when there is neither |
| Our story, lake blue | `story.heading`, `story.text`, `story.photo` |
| One hall for each function | name, day, time, venue, address, `notes`, `dressCode`, Directions, Add to calendar |
| Reply, crimson | "Will you be there?", `rsvp.deadline` ("Please tell us by 31 January."), the platform's real form in the kit's shapes |
| Photos, violet | `album.photos`, eight at most, to swipe sideways |
| Good to know, indigo | `livestream`, `faq` and `links` together, in the kit's order; "Leave a wish" follows them |
| Closing, over the lake | days to go (not drawn after the day), the names, Linksmyevent's two links |

The halls follow the couple's own section order, and a part with nothing to show has no hall and no diamond.

The function halls follow the kit's `KIND` list (`sections/_kind.liquid`, English, Hindi and Malayalam names) and its
paintings (`sections/_scene.liquid`): mehendi (peacock terrace), haldi (swing under a yellow canopy), sangeet (sitar
and drums), baraat (elephant and horse), pheras (mandap), lamps (receptions and dinners) and garden (engagements and
pujas). Any other name takes the next hall that is free, counted as the kit counts.

## Motion (all from the kit, same numbers)

`script.js` runs everything; the design uses no motion preset, because none covers these.

- **The walk:** halls stand 1.32 screens apart with a wall between them; paintings move at their own depth, and a
  slow hand-held drift never stops. A hall whose words are longer than its pane adds that much scrolling, with a small
  arrow while there is more. The diamonds, the arrow keys and a sideways swipe also walk.
- **By itself:** after the opening the walk goes on alone, 5.2 s in each hall, until the guest touches, scrolls or
  taps the play button. It stops at the reply form.
- **The elephant and the horse** are filmed (`animals.mp4`, colours in the upper half, transparency in the lower; a
  small WebGL shader joins them). It loads 2.5 s after the opening and plays only near its hall. Without WebGL or the
  film the paintings stay.
- **Words** come in the first time a hall is reached: names and headings out of a blur over 1.5 s, the rest over
  1.1 s, each 0.19 s after the last.
- White doves cross under the words on arriving at a hall and after 6.5 quiet seconds; petals fall every 1.9 s;
  hanging flowers, lanterns and trees sway (3.2 to 4.3 s); stars and the light on the water twinkle; the sangeet
  lamps glow.
- Reduced motion: no opening, no doves, petals or film, no drift, and all words shown; only the countdown's numbers
  change.

## Couple switches

`template.json` lists `"options": ["liveMap"]`.

- **Live map** (`settings.liveMap`): on, a live Google map sits under each function's buttons, in the kit's own frame,
  and Directions stays. Off or never set: the page as drawn.
- **Dress colours:** not offered. The kit has no dress colour dots.

## Where it differs from the kit (and why)

- **Pictures are lighter files, not different pictures:** WebP at about twice the size the page draws them. The two
  films are used as they are (4.5 MB and 3.7 MB). The kit's sample photos of a couple are not shipped.
- **Times** read as the platform writes them ("4:00 pm"; the kit wrote "4 pm").
- **Add to calendar** is a link to the platform's calendar file; the kit built the file in the page.
- **Reply form:** the platform's real form, so it also has Phone (optional), the person check, the privacy line and
  the platform's messages. The kit's free sentence above it became "Please tell us by" and the couple's date.
- **Words with no place in the schema are not drawn:** the line under "Watch live" and the closing line under the
  names.
- **A strip at the foot of the closing hall** holds Made with Linksmyevent and Report this page.
- **Very long names with larger letters on** ("Bigger text", "easy for elders"): the lines over the lake may go down to
  the size the kit stops at with its usual letters, so the date stays above the palace. A very long function name
  breaks in the reply form.
- **"Play our song" and "Bigger text"** are the platform's buttons, in the free top right corner, in the kit's round
  shape.
- **"Leave a wish"** is the platform's block, moved into Good to know (or under the reply when that hall is not
  there); only its background and heading letters are the design's.
- **A link ending in `#rsvp`** (or in a function's id) goes to its hall after the opening, and the walk then waits for
  the guest. In the account's preview the walk does not start by itself.
- **The countdown** counts to the platform's target, the first function of the main day.
- **Linksmyevent's photo viewer and save-the-date page** show the photos in their own shape: the kit has no such pages, so
  the design only gives their photos `height: auto`.
- **Without JavaScript** the halls stand one under another, each as tall as its words need.

## Copied from the kit as it is

- A title a little too wide for the arch ("How it started", "Ring ceremony") stays on one line, so its first and last
  letters touch the arch's cream trim, as the kit's own page sets it.
- The hanging flowers over the welcome hall are not there on a first visit: they sit just above the screen, where a
  browser does not fetch a lazy picture. They fade with the film, as on the kit's page and in the owner's recording.
  The closing hall has them, and asks for its own pictures so that it always does.
- The kit means a small flame for the mandap, but its script never finds the mandap's layer, so no flame shows.
