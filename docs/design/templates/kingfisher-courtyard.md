# Kingfisher Courtyard (premium wedding design)

The owner's design from the fourth kit (`kingfisher-courtyard.zip`, 29 Dec 2026), built in
`templates/kingfisher-courtyard/` the same day. Carved doors with a brass name plate open onto a painted Kerala
courtyard; two kingfishers live on the page. The owner's order: the look and the animations are not changed, and the
opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Silk teal**, the kit's only set (silk teal
`#0D3334`, ink `#143A3B`, paper `#F6EEDD`, hibiscus red `#A93A22`, lamp gold `#ECD08E`, secondary text `#3D5A59`).
Fonts: Pinyon Script and Cormorant Garamond (Manjari for Malayalam, Tiro Devanagari Hindi for Hindi), with the "easy
to read" (Cormorant headings, DM Sans text, a little larger) and "modern" (DM Sans) choices at the kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css`, `js/page.js`, `js/motion.js`). Ours keeps it almost word for word:

- `styles.css` is the kit's stylesheet with every name prefixed `kc-`, so nothing in it can touch Linksmyevent's own
  parts. Pictures come from `layout.liquid` as `--kc-<name>`.
- The sections write in Liquid what `page.js` wrote in the browser. The kit's fixed order is kept whatever order the
  couple chose: each section file starts with a mark (`<!--kc:story-->`) and the layout places the pieces.
- `script.js` is the kit's `motion.js` with the kit's numbers. It runs on GSAP, which every page already loads for
  the presets; the scroll and path plugins it also needs come from `@linksmyevent/motion/scroll`
  (`/_lme/motion-scroll.js`), a file only this design's pages download.
- The kit's six sample photos of people are not shipped. Its closing line ("Come hungry, stay late.") is left out, as
  in the third kit: there is no content field for it.

## The opening

A fixed block over the page (`data-part="envelope"`): the doors (`opening.webp`), the brass plate with the names, and
"Tap to open". The tap tips the plate and drops it (0.8 s) and plays the film (the garland is untied, petals burst,
the doors swing open, the camera glides in). At 4.55 s the film melts into the cover over 0.9 s while the cover's own
scene starts. "Skip" shows while it plays. A film that cannot start (4 s) or runs long (9 s) fades to the page. The
film is silent. Less motion: no opening. Without JavaScript the page simply shows. In the couple's preview the
opening is left out. A link that ends in `#rsvp` goes to the reply after the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | `people.hosts`, `cover.photo` in the brass oval, the names, "invite you to their wedding" (or engagement, anniversary; "invites you to the…" for one name), `mainDate`, `cover.tagline`. Without a photo the names centre. Long names shrink until they fit |
| Countdown | "Until we say yes" (or "Until the rings", "Until we celebrate") in a line-drawn jasmine wreath: days, then hours, minutes, seconds. Gone after the day |
| Story | `story.heading`, `story.photo` in a stitched frame, `story.text`; each blank line starts a new block, and the kingfisher's dotted trail runs from block to block |
| Celebrations | every function: a picture chosen from its name (turmeric bowl, henna plate, tablas, flower plate; any other name the brass lamp), name, day, time |
| Where to find us | one lace sheet per `venueName`: the functions held there, address, notes (said once), Get directions, a calendar line per function, and the live map when the couple switch it on |
| What to wear | one line per function with a `dressCode`; the four fixed colour dots unless the couple hide them |
| Reply | the form in the courtyard, on lace. Once saved, a kingfisher carries the letter off and the kit's card ("See you there" or "We'll miss you") takes the form's place, with "Change my reply" |
| Leave a wish | on its own lace sheet under the reply |
| Photos | the album, two side by side then one wide; tap to enlarge (Linksmyevent's viewer) |
| Watch live, Good to know, More from us | `livestream`, `faq`, `links` |
| Closing | the courtyard at dusk: the two kingfishers come home to the branch, the names, the date |

## The five kingfisher scenes

1. **Swoop**: both come in close to the viewer, cross in a wide S and brake into a hover (2.4 s each).
2. **Dive**: one rises, folds his wings, drops into the lotus tank and comes up in a splash (3.4 s, every 11 s while
   the cover is on screen).
3. **Trail**: he draws the story's dotted path as the guest scrolls and drops petals, then leads the gold thread
   from one function to the next.
4. **Letter**: on a saved reply the form folds into an envelope and he carries it off (2.75 s).
5. **Homecoming**: both fly in and land together on the branch at dusk; petals fall.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/kingfisher-courtyard` passes all ten checks (heaviest page about
4.5 MB with the film). `packages/template-kit/test/kingfisher-courtyard.test.ts` covers the markup and, in a browser,
the opening, Skip, the trails, the reply, the countdown, long names, less motion and no JavaScript.
