# Jacaranda House (premium wedding design)

The owner's design from the third kit (folder Jacaranda House), built in `templates/jacaranda-house/` on 25 Dec 2026.
A hill train pulls out, and its steam clears to show an old tea-estate house. The house stays in place while the day
passes: the light on it follows the start time of each celebration, from morning to fireflies. The owner's order: the
template's look and animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Hill poster**, the kit's only set (cream
`#F8EDD4`, navy ink `#16314D`, red `#9E2F22`, tea green `#3F7A4C`, night `#0E1730`). Fonts: Federo and Average (Tiro
Devanagari Hindi and Noto Serif Malayalam for Hindi and Malayalam), with the "easy to read" (Mukta, 12.5% larger) and
"modern" (Jost) font choices in the kit's own letters.

## The opening

A fixed block over the page (`data-part="envelope"`): the carriage at the platform (`opening.webp`) with "Tap to let
the train leave", under one full-size button ("Open the invitation"). On the tap the film plays the kit's seconds
(`data-cut="0.6 9.4"`), then fades over 0.9 s onto the same picture of the house, and the words of the cover come in
one after another. A missing or stalled film (4 s) fades straight to the page (0.7 s); reduced motion shows no opening;
without JavaScript the page simply shows. Until the tap the page cannot scroll, and the platform's floating buttons
wait. The film is the web copy of the kit's file, never re-timed or cropped. The couple's song starts on the tap. A
reload starts at the top again, behind the train; a link that ends in `#rsvp` still goes to the reply after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover, over the house | `people.hosts`, the names around "&", `mainDate` and `city` on the lawn. Long names shrink until the sky holds them |
| Cream paper | `cover.tagline`, and `cover.photo` framed as a travel poster |
| Days to go | the station board, to the first function of the main day; it goes 12 hours after the start |
| The line | the little train behind the hedge, always directly above the celebrations |
| The celebrations | "The celebrations", "The engagement" or "The anniversary" over the house, then one ticket for each function: object, name, day, time, venue, address, `notes`, `dressCode`, Directions, Add to calendar |
| Story | `story.heading`, `story.text`, `story.photo` in the poster frame |
| Photos | `album.photos`, to swipe sideways (8 suggested) |
| Reply | "Will you come?" on a letter under the red post box, `rsvp.deadline`, the platform's real form in the kit's shapes |
| Watch live, Links, Good to know | `livestream`, `links`, `faq` |
| Leave a wish | the platform's block, last on the paper, where the kit keeps its place |
| Closing | the names over the house at night, then the dark strip with the badge and "Report this page" |

**How the page is put together.** Each section file starts with a mark (`<!--jh:paper-->`) and `layout.liquid` builds
the page: what the couple puts before the functions shares the first sheet of paper, what comes after them the second,
in the couple's own order. A sheet with nothing on it is not drawn. With no functions the train still runs, under the
first sheet.

**The light** (`sections/functions.liquid`) is the kit's `lightAt`, worked out by the page server from the clock at the
venue (`timeZone`), never the guest's phone: day before 4 pm, golden to 6, dusk to 7:15, then night until 5:30 am. The
four pictures (`day`, `gold`, `dusk`, `night`) line up exactly; replace them only as a set.

**The objects** (`sections/_objects.liquid`) follow the kit's `KIND` list and its counting: basket for breakfasts,
lunches and haldi; garlands for ceremonies and engagements; tray for drinks and welcomes; gramophone for music and
dancing; lantern for dinners and receptions; teapot for tea, mehndi and pujas. Any other name takes the next free one.
The test compares it with the kit's own patterns.
"Mehandi" and "mehandhi" are also read as mehndi (teapot); the kit's list did not have those two spellings.

## Motion (all from the kit, same numbers)

`script.js` runs everything; the design uses no motion preset, because none covers these.

- **Light on the house** crossfades with the scroll as each ticket comes up; the house grows by 7% over the whole day.
- **Jacaranda flowers** fall by day (7 to 11 s), **chimney smoke** rises all the time (6.4 s), **fireflies** come at
  dusk and stay for the night and the closing.
- **The little train** runs behind the hedge with the scroll, puffing.
- **Station board:** a number flips when it changes (0.26 s).
- **Tickets:** the objects sway (1.9 s each way).
- **Reply:** only when the reply is really saved, the letter folds into an envelope (0.8 s), the envelope is posted
  (1.7 s), the post box gives a small jump, and "Thank you" comes back in the letter's place.
- **Words** arrive once as the guest reaches them; names and headings draw their letters together.
- Reduced motion: no opening and nothing moves; each ticket shows a still picture of the house in its own light, as in
  the kit; only the countdown's numbers change.

## Couple switches

`template.json` lists `"options": ["liveMap"]`.

- **Live map** (`settings.liveMap`): on, a live Google map sits on each ticket, in the kit's own frame (220 px tall),
  and Directions stays. Off or never set: the page as drawn.
- **Dress colours:** not offered. The kit has no dress colour dots.

## Where it differs from the kit (and why)

- **Pictures are smaller files, not different pictures:** lossy WebP, sized for phones. The kit's sample photos of a
  couple are not shipped.
- **Times** read as the platform writes them ("9:00 am to 11:00 am"; the kit wrote "9 am to 11 am").
- **Add to calendar** is a link to the platform's calendar file; the kit built the file in the page.
- **Reply form:** the platform's real form, so it also has Phone (optional), the person check, the privacy line and the
  platform's messages.
- **Words with no place in the schema are not drawn:** the line under "Watch live" and the closing line over the names
  were the sample couple's own words.
- **The couple's own order is kept:** the platform's usual order puts the story before the functions, so it stands on
  the first sheet. In the kit's order the page is the kit's page.
- **A word wider than its box** breaks onto the next line. The kit shrinks a heading as far as it takes; here it stops
  shrinking at about 20 px and breaks, so it stays readable.
- **Bigger text** is the platform's button with the kit's own size (letters 25% larger, 37.5% with the "easy" letters)
  instead of a zoom of the whole page.
- **The strip at the end** is a little taller on phones when "Play our song" or "Bigger text" is on the page, so the two
  links stay clear of the buttons.
- **The words on the cover stay on the screen.** On a low, wide screen (a laptop window about 1366 x 650, or a wide
  phone with its bars showing) the kit's picture is taller than the screen, and the hosts and the city were cut off
  with it. There they stand 12 px inside the edge; everywhere else they keep the kit's place.
- **The date and the city** stand about 30 px higher on phones when "Play our song" or "Bigger text" is on the page;
  the two buttons lay on top of the city.
- **The save-the-date and thank-you pages** are Linksmyevent's own; the design only makes sure that photos keep their
  shape there and that very long names break onto the next line.
- **Without JavaScript** the house stays in its morning light behind every ticket, and the board shows only the days.
- The browser's bar takes the palette's cream; the kit named `#8DBBD6`.
- "Play our song" moves out of the page column by script: the column is a size container (the kit's `cqw` sizes), and
  some browsers pin a floating button to a size container instead of the screen.

No colour was changed for contrast.
