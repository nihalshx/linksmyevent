# Paper Palace (premium wedding design)

The owner's design from the kit `paper-palace` (a palace built from layers of cut paper, sunrise to moonlight,
29 Dec 2026), built in `templates/paper-palace/` the same day. A paper crane flies through the clouds to a paper
palace. The cover stands up from separate sheets of paper, each function is a lit paper room, paper hills, lotus and
elephants slide in between the parts, and the page ends on the palace at night. The owner's order: the look and the
animations are not changed, and the opening film matters most.

Prefix: `pp-`. It is of the same kit family as `willow-river` and `peony-cake` (`content.js` + `page.js` +
`motion.js`, a film opening and WebGL).

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Paper palace**, the kit's only set (paper
`#FBEEE2`, text `#5F4136`, terracotta `#9A4A30` and `#8D3F27`, card `#FFFAF3`, night gold `#FFE9C4`). Fonts: Forum
and EB Garamond (Manjari for Malayalam, Tiro Devanagari Hindi for Hindi), with the "easy to read" (Cormorant Garamond
headings, DM Sans text, a little larger) and "modern" (DM Sans) choices at the kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/page.js`, `js/motion.js`). Ours keeps it almost word for word:

- `styles.css` is the kit's stylesheet with every class, id and variable prefixed `pp-`, so nothing in it can touch
  Linksmyevent's own parts. The kit's element rules (`section`, `h2`, `img`, `input`, `details`) are kept to this
  design's page with `:where(.pp-page, .pp-opening)`, which leaves their weight as it was, so every later rule of the
  kit still wins as it did. The kit's own photo box and slot marks are left out. The kit's stylesheet has no pictures
  of its own, so the layout sets none.
- The sections write in Liquid what `page.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--pp:story-->`) and the layout places the pieces.
- `script.js` is the kit's `motion.js` with the kit's numbers, on GSAP and ScrollTrigger from
  `@linksmyevent/motion/scroll`. The kit's own GSAP files are not shipped. Fonts come from Google Fonts.
- **The cover.** Without motion the cover is one flat picture (`scene.webp`) behind the carved window
  (`frame.webp`). With motion the script takes the flat picture away and stands the palace up from six sheets
  (clouds, sun, palace, garden, boat, lake front) at different depths. They follow the guest's finger and the phone's
  tilt, the sun turns slowly, the boat drifts and three paper birds fly past. The script reads the folder of the
  pictures from `data-pp-art` on the stage.
- **The paper rooms.** One hidden WebGL canvas gives each function's picture real depth and a flickering light, and
  the same for the palace at night. That code is kept whole, with the kit's fallback: without WebGL the plain
  picture shows.
- Pictures: all of the kit's own light web pictures, untouched (3.5 MB). `opening.mp4` is the kit's file, untouched
  (7.9 MB, with its music: one AAC sound track).
- The kit's three sample photos of people are not shipped. Its closing line ("We will leave a lamp in every window.")
  is left out: there is no content field for it.
- The kit opens a tapped photo in its own box. Ours uses Linksmyevent's photo viewer, as every design does. The kit's
  "Add to calendar" buttons are links to the calendar file.

Four small things are ours, not the kit's:

- **Many long words on the cover.** The kit gives the names 142 px. When the hosts' line, the names and the date
  together would still reach down onto the paper sun, the hosts' line and then the names step down a little more.
  Words that fit are untouched.
- **Phones narrower than 390 px.** The carved window is narrower there, so the cover's words keep inside it (67% of
  the screen instead of the kit's fixed 260 px). From 390 px up the widths are the kit's.
- **A tagline without a photo.** The kit keeps the tagline under the photo. Without a photo it would stand on the
  paper sun, so it goes under the palace.
- **A long word in a name** (a function, a place) steps down in size until it fits its line, so it is never broken in
  two. Names that fit are untouched.

## The opening

A fixed block over the page (`data-part="envelope"`): the still of the paper crane over the clouds, the first
letters of the two names and "Tap to open". The still breathes slowly (4.5 s each way).

A tap plays the film (`opening.mp4`, 8 s) **with its music**: the crane flies through the clouds to the palace. The
music starts only after the tap, as the kit has it, and "Sound on" (top left) turns it off and on. "Skip" stands top
right. From 52% of the film the picture glides (2.4 s) to exactly where the same palace stands on the cover. At 87%
the page is handed over: the film fades for 1 s, the palace already stands, and the names stand up letter by letter.
The music plays to its end over the page, and the Sound button stays until it does.

A phone that refuses sound plays the film without it. If the film cannot play at all, the kit's own fallback is
kept: the first picture grows and melts into the page, and the palace pops up from its sheets. Skip fades the film
and its music out in 0.7 s.

Less motion: no opening. Without JavaScript the opening never shows. In the couple's preview the opening is left
out. While it is up the page cannot scroll and the floating buttons wait. A link that ends in `#rsvp` goes to the
reply after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | the palace through the carved window; `people.hosts`, the names, "invite you to their wedding" (or engagement, anniversary; "invites you to the…" for one name), `mainDate`; lower down `cover.photo` in a second paper window and `cover.tagline`. Long names shrink until they fit |
| Countdown | "Until we say yes" (or "Until the rings", "Until we celebrate"): days, then hours, minutes, seconds, over the paper lotus. Gone after the day |
| Story | `story.heading`, `story.photo` on three sheets of paper, `story.text` (each blank line starts a new paragraph) |
| Celebrations | the paper hills, then every function: a paper room chosen from its name (haldi, mehendi, sangeet, reception; any other name the wedding room), name, day, time |
| Where to find us | one sheet per `venueName`: the functions held there, address, notes (said once), Get directions, a calendar line per function, and the live map when the couple switch it on (`settings.liveMap`, the kit's `showLiveMap`) |
| What to wear | the elephants; one line per function with a `dressCode`; the four paper squares of colour unless the couple hide them (`settings.dressColours`, the kit's `showDressColours`) |
| Reply | the form on a sheet of paper. Once saved, the writing fades, the same sheet folds down into the kit's thank-you ("See you there" or "We'll miss you") and a paper boat sails away, with "Change my reply" |
| Leave a wish | on its own sheet under the reply, where the kit keeps its place |
| Photos | the album as paper prints, two side by side then one wide; tap to enlarge (Linksmyevent's viewer) |
| Watch live, Good to know, More from us | `livestream`, `faq`, `links` |
| Closing | the palace at night, the names, the date |

## The movement (the kit's own timings)

| Where | Movement | Timing |
| --- | --- | --- |
| Cover | the sheets stand up one after another (only without the film), the window comes forward, the names stand up letter by letter; then sun, boat, birds and depth go on | 0 to 5 s |
| Cover, scrolling | the sheets move apart by depth; the photo's window unfolds and the photo is uncovered | follows the scroll; 1.9 s |
| Headings | paper letters stand up one by one | 0.95 s |
| Countdown | number counts down to its value, each second flips, the lotus stands up and floats | 2.2 s, 0.55 s, 1.7 s |
| Story | the photo swings in and its two sheets slide out | 1.5 s, 0.9 s |
| Functions | the hills rise with the scroll and sway; each room stands up, its two rings pop out, the room has depth and flickering light | 1.5 s |
| Venue, reply | each sheet unfolds from the top and two more sheets slide out under it | 1.4 s |
| Dress code | two elephants walk in from the sides, the colour squares drop and bounce | 4 s, 1.1 s |
| Photos | prints swing in from the two sides | 1.5 s |
| Reply sent | the writing fades, the sheet folds down, a paper boat unfolds and sails off | 1.85 s, then 4.5 s |
| Closing | windows flicker, 30 paper stars twinkle, the names stand up | goes on |

After a saved reply Linksmyevent's own thank-you scene follows 6.4 s later (`thank-you.liquid`): the palace at night
with the lotus. The kit's boat needs about 6.3 s in all, so it sails off first.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/paper-palace` passes all ten checks (accessibility 100; heaviest page
about 10.9 MB, of which the film is 7.9 MB). `packages/template-kit/test/paper-palace.test.ts` covers the markup and,
in a browser, the opening with its film and Sound button and the film ending on the cover, Skip, the film that cannot
play, the WebGL rooms and their plain fallback, the parts that arrive as the guest scrolls, the reply and the paper
boat, a `#rsvp` link, the countdown, long names at 360, 390 and 430 px, less motion and no JavaScript.
