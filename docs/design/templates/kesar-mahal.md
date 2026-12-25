# Kesar Mahal (premium wedding design)

The owner's design from the second kit (folder Kesar Mahal), built in `templates/kesar-mahal/` on 25 Dec 2026. A
lantern lifts off a terrace into a sky full of lanterns; the guest climbs down a saffron palace to its fountain,
and the carpet runs on into the celebrations. The owner's order: the template's look and animations are not
changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Saffron palace**, the kit's only set
(night `#01224A`, jade `#327855`, rose `#DB93A2`, ochre `#E2B03A`, gold `#F8D98A`, ivory `#FFF5DF`). Fonts:
Cormorant and Alegreya Sans (Tiro Devanagari Hindi and Noto Serif Malayalam for Hindi and Malayalam), with the two
"easy to read" and "modern" font choices in the kit's own letters.

## The opening

A fixed block over the page (`data-part="envelope"`): the kit's terrace (`opening.webp`) with "Tap to light the
lantern", under one full-size button ("Open the invitation"). No initials: the kit has none here. On the tap the
film plays the kit's seconds (`data-cut="0 7.25"`); 0.35 s before the end it fades over 0.9 s onto the same sky,
and the names come in one after another. A missing or stalled film (4 s) fades straight to the page (0.7 s);
reduced motion shows no opening; without JavaScript the page simply shows. Until the tap the page cannot scroll,
and the platform's floating buttons wait. The film is the web copy of the kit's file, never re-timed or cropped.
The couple's song starts on the tap. A reload starts at the top again, under the terrace, as in the kit; a link that
ends in `#rsvp` still goes to the reply after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Lantern sky over the palace | `people.hosts`, the names around "weds" ("&" for other occasions), `mainDate` ("14 February 2027") and `city`. Long names shrink until the sky holds them |
| First window, on the carpet | `cover.photo`, and `cover.tagline` under it |
| The celebrations (jade) | every function: a painted window chosen by its name, name, day, time, venue, address, `notes`, `dressCode`, Directions, Add to calendar. The heading is "The engagement" or "The anniversary" for those occasions |
| Story (rose) | `story.heading`, `story.text`, `story.photo` in the ivory frame |
| Photos (rose) | `album.photos`, to swipe sideways (8 suggested) |
| Reply (ochre) | "Will you be there?", `rsvp.deadline`, the platform's real form in the kit's shapes |
| Watch live, Links, Good to know (ochre) | `livestream` (its label in the turning ring), `links`, `faq` |
| The closing night | "Days to go" (to the first function of the main day; gone after the day), "Leave a wish", the names, the palace that lights up, the badge |

**Rooms.** The kit builds the page from three coloured rooms with something on each line between them: the saffron
car under jade, the plum car under rose, the brass lamp under ochre. Each section file starts with a mark
(`<!--km:jade-->`) and `layout.liquid` puts the rooms together in the couple's own order: neighbours of one colour
share a room, a new colour starts a new room, and the lamp always stands before the night. In the kit's order the
page is the kit's page; the platform's usual order (story first, reply before photos) has more rooms and cars.

The painted windows follow the kit's `KIND` and `PICK` lists (`sections/_paintings.liquid`): mehendi, haldi,
sangeet, wedding, the palace at night for receptions and dinners, the terrace lantern for engagements; any other
name takes the next free one. Checked against the kit's own patterns with 200 lists of names.

## Motion (all from the kit, same numbers)

`script.js` runs everything; the design uses no motion preset, because none covers these.

- **Lanterns** in two layers over the first sky (17 far, 8 near) and nine in the closing night, each with its own
  drift, sway and flicker; **parakeets** cross three at a time, first after 2.6 s, then every 9 s.
- **The climb:** the palace moves more slowly than the courtyard, and the fountain slides up in front of it. Its
  water falls drop by drop and rings the pool.
- **The cars** roll up out of the distance as the guest scrolls, settle on their springs and flash their lamps;
  the brass lamp grows and flickers.
- **The windows:** petals fall inside (14 for haldi, none at the reception), lamps glow, blossoms swing with the
  scroll. The story photo breathes; the ring round Watch live turns (26 s a turn).
- **Words** rise 34 px over 1.05 s, 90 ms apart. The countdown's figures drop in.
- **The last palace** lights up in a circle from the pool as the guest reaches the end; its windows then flicker.
- Reduced motion: no opening, the lanterns hang still, the cars stand on their lines, nothing moves by itself;
  the last palace is lit when it is reached; only the countdown's numbers change.

## Couple switches

`template.json` lists `"options": ["liveMap"]`.

- **Live map** (`settings.liveMap`): on, a live Google map sits under each celebration that has an address or a
  pin, in the kit's own frame (230 px tall), and Directions stays. Off or never set: the page as drawn.
- **Dress colours:** not offered. The kit has no dress colour dots.

## Where it differs from the kit (and why)

- **Pictures are smaller files, not different pictures:** lossy WebP, sized for phones. The parakeet sheet and the
  opening terrace keep their size. The kit's sample photos of a couple are not shipped.
- **"Dress code" is a lighter gold** (`#FFED9C`, 4.5:1 on the jade; the kit's gold is 3.9:1). No other colour
  changed; the large gold headings pass as they are.
- **Times** read as the platform writes them ("11:00 am to 3:00 pm"; the kit wrote "11 am to 3 pm").
- **Add to calendar** is a link to the platform's calendar file; the kit built the file in the page.
- **Reply form:** the platform's real form, so it also has Phone (optional), the person check, the privacy line
  and the platform's messages. After sending, "Thank you, name." takes the form's place, as in the kit.
- **Words with no place in the schema are not drawn:** the line under "Watch live" and the closing line under the
  names were the sample couple's own words.
- **The first room is always jade,** because the painted carpet runs into it.
- **A word wider than the page** (a long venue or function name, a pasted address) breaks onto the next line; the kit
  breaks only the couple's names this way.
- **Watch live:** a label longer than 20 letters gets a larger ring.
- **Reduced motion:** the kit still grows its cars with the scroll; here they stand still.
- **Bigger text** is the platform's button with the kit's own size (letters 25% larger, 37.5% with the "easy"
  letters) instead of a zoom of the whole page.
- **"Leave a wish"** is the platform's block, in the closing night where the kit keeps a place for it.
- **Without JavaScript** the names stand over the palace, there is no climb and no courtyard, the countdown shows
  only the days, and the last palace is lit.
- The browser's bar takes the palette's night blue (`#01224A`); the kit named `#17307E`.
- The page ends with the lit palace: on phones the floating buttons get their room inside it, under the two links.
- "Play our song" moves out of the page column by script: the column is a size container (the kit's `cqw` sizes),
  and some browsers pin a floating button to a size container instead of the screen.

Copied as it is in the kit: a hairline where the painted carpet meets the first jade room, most visible on a
computer.
