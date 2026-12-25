# Thirumanam (premium wedding design)

The owner's design from the second kit (folder Thirumanam), built in `templates/thirumanam/` on 25 Dec 2026. A South
Indian wedding that begins at a temple door, climbs down a painted gopuram among sky lanterns and parakeets, and
walks in through its doorway. The owner's order: the template's look and animations are not changed, and the opening
film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Temple festival**, the kit's only set (sky
`#0A2F8C`, ivory `#FFF6E0`, gold `#F3D489`, green `#00784F`, lilac `#C79BDB`, lime `#CDD63C`, night `#0A1F4E`). Fonts:
Cinzel and Arima, with the platform's "easy for elders" (Mukta, 12.5% larger) and "modern" (Jost) choices.

## The opening

A fixed block over the page (`data-part="envelope"`): the kit's still of the closed doors with "Tap to open the
doors", under one full-size button ("Open the invitation"). The kit puts no initials on it, so there are none. On the
tap the film plays the kit's seconds (`data-cut="0 7.75"`): the doors open, the camera rises to the sky and comes
down to the top of the tower. It fades over 0.9 s onto the live cover, which stands exactly where the film ends, and
the names come in. A missing or stalled film (4 s) fades straight to the page; reduced motion shows no opening;
without JavaScript the page simply shows. The couple's song starts on the tap.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Sky | `people.hosts`, the names around "weds" ("&" when it is not a wedding), `mainDate`, `city`. Names shrink to fit |
| The carpet inside the temple | `cover.tagline` ("Welcome" when there is none) |
| Green room | the emblem, `cover.photo` in the gold arch, and a hanging gold card for every function |
| Lilac room | `story` with `story.photo` in the carved frame, then `album.photos`, six at most, to swipe |
| Lime room | the reply form, Watch live, Links, Good to know |
| Night room | the countdown, "Leave a wish", the names, the tower lit up, the badge and report line |

The ornament on a card follows the kit's `KIND` list (English, Hindi, Malayalam, Tamil): kalasam for nichayam and
haldi, jasmine for mehendi, nadaswaram for sangeet, the lamp for the wedding, a lotus for receptions; any other name
takes the next free one (`sections/_ornament.liquid`).

**The rooms keep the kit's order.** The kit is one walk: each room has its own colour, and the teal car, the elephant
and the pink car stand on the seams between them. The couple's own order of sections is kept only inside a room
(story and photos; reply, live, links and questions), and the countdown is always in the night room. A room with
nothing in it is left out; then the elephant and the pink car take the two seams, which is the kit's own rule.
Each section file marks its piece with an HTML comment and `layout.liquid` puts the pieces in their rooms.

## Motion (all from the kit, same numbers)

`script.js` runs everything; the design uses no motion preset, because none covers these.

- **The walk:** the tower climbs past, then its doorway grows until the guest is inside the pillared hall. It follows
  the guest's own scrolling.
- **Lanterns and parakeets** are drawn on canvases. Each lantern has its own distance, drift and flicker; the parakeets
  fly through every 6.2 s with a filmed wing beat (15 frames).
- **The elephant is a film** (`elephant.mp4`, 720 × 1920: colours in the upper half, transparency in the lower half). A
  small WebGL shader joins the halves over the painted elephant. It loads 2.5 s after the opening and plays only near
  the screen. With no film or no WebGL the painting stays.
- **Cards and bells** swing on their strings, pushed by the scrolling; **cars** roll up, settle and blink their lamps;
  words rise 34 px over 1.05 s; the photo in the frame breathes; the ring round "Open the stream" turns.
- **The night tower** lights up from the ground as the guest reaches the end.
- Reduced motion: no opening, still lanterns, no birds, the painted elephant; only the countdown's numbers change.

## Couple switches

`template.json` lists `"options": ["liveMap"]`: on, a live Google map sits under each card (the kit's own switch, 230 px
tall) and Directions stays. Dress colours are not offered: the kit has no dress colour dots.

## Where it differs from the kit (and why)

- **Pictures** are smaller files, not different pictures; both films are the web copies, never re-timed or cropped.
  The kit's sample photos of a couple are not shipped.
- **Times** read as the platform writes them ("5:00 pm to 8:00 pm"; the kit wrote "5 pm to 8 pm").
- **Add to calendar** links to the platform's calendar file; the kit built the file in the page.
- **Reply form:** the platform's real form, so it also has Phone (optional), the person check, the privacy line and one
  message line above the button. "Please tell us by 10 August." is written from the deadline.
- **Words with no place in the schema are not drawn:** the kit's line under the closing names ("Come early, stay late,
  eat twice."). The live stream's label is drawn as the sentence over the ring.
- **"Leave a wish"** is the platform's block, in the slot the kit left for it above the closing names.
- **The page is hidden until the tap** (the kit leaves it painted behind the doors), as in our other designs.
- **Without JavaScript** the cover is one still picture, the tagline stands at the head of the green room, the cards
  are plain gold panels and the countdown shows only the days.
- **Long words:** the kit's own rule "headings keep every word whole" measured the card after the long word had already
  stretched it, so a long function name still broke inside a word; the room is now read first. A tagline too long for
  the carpet (about 100 letters and more) gets smaller letters, so it never climbs over the lamp. Ordinary names and
  taglines keep the kit's sizes.
- **The elephant's film** is asked for with `crossOrigin`, because "Try it live" and the admin's review show the page
  boxed in as a stranger to its own address; without it the elephant stayed a painting there.
- "Play our song" moves out of the page column by script, because the column is a size container (the kit's `cqw`
  sizes) and some browsers pin a floating button to that instead of the screen.
