# Kavad Nights (premium wedding design)

The owner's design from the third kit (folder Kavad Nights), built in `templates/kavad-nights/` on 25 Dec 2026. A
painted Rajasthani story box opens its doors on a wedding procession; two string puppets hang on a paper wall; and
every celebration is a painted world of its own. The owner's order: the template's look and animations are not
changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Story box**, the kit's only set (paper
`#F4DEB3`, ink `#3B2116`, red `#A92A22`, cream `#FFF8E6`, box red `#7A231D`). Fonts: Yatra One and Laila (Tiro
Devanagari Hindi and Noto Serif Malayalam for Hindi and Malayalam), with the two "easy to read" and "modern" font
choices in the kit's own letters.

## The opening

A fixed block over the page (`data-part="envelope"`): the closed doors (`opening.webp`) with "Tap to open the story
box", under one full-size button ("Open the invitation"). On the tap the film plays the kit's seconds
(`data-cut="0.8 8.4"`), then fades over 0.9 s onto the same painted arch, and the names are written one after
another. A missing or stalled film (4 s) fades straight to the page (0.7 s); reduced motion shows no opening;
without JavaScript the page simply shows. Until the tap the page cannot scroll, and the platform's floating buttons
wait. The film is the web copy of the kit's file, never re-timed or cropped. The couple's song starts on the tap. A
reload starts at the top again, behind the doors; a link that ends in `#rsvp` still goes to the reply after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover, in the arch | `people.hosts`, the names around "&", `mainDate` ("14 February 2027") and `city`. Long names shrink until the arch holds them |
| Two puppets | always there: real buttons, they dance on a tap or from the keyboard |
| Under the puppets | `cover.tagline`, `cover.photo` in the painted frame |
| Days to go | to the first function of the main day, on four painted tiles; gone 12 hours after the start |
| The celebrations | every function in its own world: name, day, time, venue, address, `notes`, `dressCode`, Directions, Add to calendar. The heading is "The engagement" or "The anniversary" for those occasions |
| Story, Photos | `story` (with its photo in the painted frame), `album.photos` to swipe sideways (8 suggested) |
| Reply | "Will you come?" on a letter under the painted letter box: `rsvp.deadline`, the platform's real form in the kit's shapes |
| Watch live, Links, Good to know | `livestream` (its label under the heading), `links`, `faq` |
| The camel riding home | the names; then a strip with the badge and "Report this page" |

**Walls.** The kit has a paper wall with red dots before the celebrations and one with blue dots after them. Each
section file starts with a mark (`<!--kn:wall-->`) and `layout.liquid` puts the walls together in the couple's own
order: what comes before the celebrations stands on the first wall, what comes after on the second. A wall with
nothing on it is not drawn.

**Worlds.** `sections/_kinds.liquid` is the kit's `KIND` list and its way of choosing: mehndi green, haldi yellow,
sangeet indigo, wedding rose, reception plum, farewell and welcome blue, in English, Hindi, Malayalam and Tamil. Any
other name takes the next world that is free, and then they go round. The tests compare it with the kit's own
patterns. `_paint.liquid` holds each world's pictures, heading colour and measures; `_people.liquid` its small people.
Each world is a top, a repeating middle and a bottom; `script.js` adds height only in whole repeats, so the border
never breaks. The pieces' sizes are written out from the kit's own pixels and showed no seam from 340 to 460 px.

## Motion (all from the kit, same numbers)

`script.js` runs everything; the design uses no motion preset, because none covers these.

- **The names** are written (scale and a small turn, 1.5 s), 380 ms apart; the other lines fade in.
- **The procession:** the horse and the elephant step, the drummer, the trumpeter and the women bob.
- **The puppets** sway from their strings and dance for 1.5 s when tapped.
- **A world** unfolds once from its top edge (1.25 s), then its people wake up: the swing, the dancers, the cows, the
  dog's tail, the kites, the camel. Petals fall in the yellow and rose worlds. Far-away worlds rest.
- **Words** rise 18 px over 1 s; headings are written over 1.3 s.
- **The reply:** only when it is really saved, the letter folds, drops through the slot (1.7 s) and the box jumps;
  then "Thank you" comes back.
- Reduced motion: no opening and nothing moves; only the countdown's numbers change.

## Couple switches

`template.json` lists `"options": ["liveMap"]`.

- **Live map** (`settings.liveMap`): on, a live Google map sits in each world (220 px tall, as in the kit), which
  grows to hold it, and Directions stays. Off or never set: the page as drawn.
- **Dress colours:** not offered. The kit has no dress colour dots.

## Where it differs from the kit (and why)

- **"Mehandi" and "Mehandhi"** also get the green mehndi world. The kit's own list misses these two spellings; nothing
  else about the matching changed.
- **Pictures are smaller files, not different pictures:** lossy WebP, sized for phones. The kit's sample photos of a
  couple are not shipped.
- **Times** read as the platform writes them ("4:00 pm to 8:00 pm"; the kit wrote "4 pm to 8 pm").
- **Add to calendar** is a link to the platform's calendar file; the kit built the file in the page.
- **Reply form:** the platform's real form, so it also has Phone (optional), the person check, the privacy line and
  the platform's messages.
- **Words with no place in the schema are not drawn:** the line over the names at the end ("Come early. Leave late.").
- **A word wider than its box** first shrinks, as in the kit, but not below an easy size; then it breaks.
- **The longest names:** as in the kit, but no letter on the cover goes below 12 px, and with the bigger text the small
  lines shrink a little more, so the words never reach the procession.
- **The platform's own photo viewer** gets one line of CSS, so a tapped photo keeps its shape and is seen whole.
- **Bigger text** is the platform's button with the kit's own size (letters 25% larger, 37.5% with the "easy"
  letters) instead of a zoom of the whole page.
- **"Leave a wish"** is the platform's block, last on the wall before the camel.
- **The strip at the end** carries the badge and the report link, with room for the floating buttons on phones.
- **The procession and the puppets rest** while they are off the screen; the guest sees no difference.
- **Without JavaScript** the countdown shows only the days, and a world with a lot to say may grow by part of a repeat.
- The browser's bar takes the palette's paper (`#F4DEB3`); the kit named `#8E2A22`.
