# Moonrise (premium wedding design)

The owner's design from the sixth set of kits (29 Dec 2026), built in `templates/moonrise/` the same day. One night
on a lake. It opens with a lotus, starts just after sunset, night falls as the guest scrolls, and dawn breaks on the
last screen. The owner's order: the look and the animations are not changed, and the opening film matters most.

Made for: wedding, engagement, anniversary. Tier: **premium**. This is a dark design. Colours: the kit's two sets,
**Moonrise** (night `#0D0F2E`, panels `#211A4A`) and **Emerald** (night `#061A26`, panels `#0D2F3A`), both with text
`#F8ECDD`, headings `#FFE2B4`, gold buttons and lines `#F3C98B`, and dark text at dawn (`#2F1C46`, names `#4A2150`).
Fonts: Elsie Swash Caps headings and Alegreya Sans text (Noto Serif Malayalam and Noto Serif Devanagari switch in by
themselves), with the "easy to read" (Noto Sans) and "modern" (Outfit) choices at the kit's own sizes.

## How it was built

The kit is a plain page (`index.html`, `style.css`, `theme.css`, `js/core.js` shared by its family, `js/sky.js`,
`js/theme.js`). Ours keeps it almost word for word:

- `styles.css` is the kit's two stylesheets with every name prefixed `mr-`, so nothing in it can touch
  Linksmyevent's own parts. The kit's ids are classes. The arch that cuts each photo is `--mr-arch`.
- The sections write in Liquid what `core.js` and `theme.js` wrote in the browser. The kit's fixed order is kept
  whatever order the couple chose: each section file starts with a mark (`<!--mr:story-->`) and the layout places
  the pieces. `sections/_fig.liquid` holds the kit's five star figures as its own code drew them.
- `script.js` is the kit's movement code with the kit's numbers: `sky.js` (the sky, the moon, the lanterns, the
  water), the shared parts of `core.js` and all of `theme.js`. It runs on GSAP from `@linksmyevent/motion/scroll`.
- The sky is one canvas fixed behind the whole page (`.mr-sky`), drawn in code: colour, 150 stars, four clouds, one
  moon, shooting stars and the painted lanterns. No picture is used for it.
- Pictures are the kit's own "light version" files (WebP, at least twice the size a phone draws them, about 430 KB
  in all). The film is the full-quality one, copied as it came.
- Designs may not hold `@keyframes`, so the kit's three small stylesheet animations (the shimmer of the moon's path,
  the nine bobbing lamps, the flicker of the big lantern) are run by `script.js` with the same times.
- The kit takes the letter I of its headings from the plain cut of the font (the swash I reads as a J). Google Fonts
  cannot swap one letter, so `script.js` marks each I in a heading and `styles.css` gives it Elsie.
- "Bigger text" is the kit's own larger size (23 px letters); the page is not zoomed.
- The kit's four sample photos of people are not shipped. Its closing line ("We can't wait to see you") is left out:
  there is no content field for it.

## The opening

A fixed block over the page (`data-part="envelope"`): the first frame of the film (`opening.webp`), "The wedding of"
(or engagement, anniversary), the names and the date in live letters, and the button "Open invitation". The names
shrink until they fit. The tap plays the film (`opening.mp4`, 6.4 s, 720 by 1280, silent, copied as it came): the
lotus opens, golden sparks rise and become the full moon, and the palace lights up. At 0.9 s before the end the film
melts into the cover over 0.9 s while the cover's own scene starts from where the film ends. "Skip" shows one second
after the tap. A film that cannot start (5 s) goes to the page. Less motion: no opening. Without JavaScript the page
simply shows. In the couple's preview the opening is left out. A link that ends in `#rsvp` goes to the reply after
the film.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | `people.hosts`, the names, `cover.tagline`, `mainDate`, in the sky under a blossom branch, over the lit palace, its live reflection, two swans and the lotus pond. Long names shrink until they fit |
| Cover photo | `cover.photo` in a gold arch (300 by 402) in its own part under the cover. Left out without a photo |
| Countdown | "Until the big day" (or "Until we get engaged", "Until we celebrate"): the moon at today's phase over days, hours, minutes, seconds. "Save the date" keeps the first function of the day. Gone from the day itself |
| Story | `story.heading`, `story.photo` in a smaller arch, `story.text` in one piece that keeps the couple's line breaks |
| The celebrations | every function: one of five star figures in turn (lotus, bird, arch, lamp, crown), name, day, hours, and a dotted route between them |
| The lake | a lamp-lit boat under the full moon, among nine floating lamps. It has no words |
| Where to find us | one arched card for each function: day, hours, `venueName`, `address`, `notes`, Directions, Add to calendar, and the live map when the couple switch it on |
| What to wear | a lotus for each function with a `dressCode`; a tap opens it and shows the words. The four fixed colour dots unless the couple hide them |
| Reply | "Will you be there?", the form in an arched panel. Once saved, the kit's words take the form's place ("See you there!" or "Thank you for telling us"), a yes sends up a lantern, and "Change my reply" brings the form back |
| Leave a wish | after the reply, where the kit keeps a place for it, in the same arched panel |
| Photos | the first six album photos, one wide and then two side by side. With more, the sixth says how many more and "View all photos" opens Linksmyevent's viewer on every photo |
| Watch live, Links, Good to know | `livestream`, `links`, `faq` |
| Closing | the names at dawn over the palace. "Report this page" and the badge stand on the kit's own strip under the lake |

## The movement

| Where | What happens | Timing |
| --- | --- | --- |
| Whole page | the sky turns from sunset to night; stars come out and twinkle, clouds drift, shooting stars pass | follows scrolling (night after 1.5 screens); a shooting star about every 7 s |
| Cover | the palace lights up, the pond rises, the branch swings in | 2.6 s, 2.2 s, 2.2 s |
| Cover | the moon sits behind the hills; without the film it climbs up from them | 4.2 s |
| Cover | the names glow into view; two swans glide in | 1.5 s each from 1.7 s; 7 and 8.5 s |
| Cover, closing | live rippling reflection of the palace | always |
| Every heading | lights up word by word | 1.1 s, 0.13 s apart |
| Photos in arches | the gold arch draws itself as the photo comes into focus | 2.4 s; 1.8 s |
| Countdown | the moon fills to today's phase: a thin crescent until 29 days before, then it grows to full on the day | 2.4 s |
| The celebrations | stars appear, then lines join them; a comet flies the route | 0.7 s a star, 0.42 s a line; comet follows scrolling |
| Lanterns | painted lanterns rise at the two sides and fade near any heading or name | 26 to 52 px a second |
| The lake | the boat crosses under the full moon | follows scrolling |
| What to wear | a lotus of twelve petals opens when tapped | 1.5 s, slight overshoot |
| Reply | a yes sends up one large lantern; twelve more follow. No name is written on it | 7 s |
| Closing | dawn breaks, the sun rises behind the palace, the swans meet | follows scrolling; swans 6 s |

With less motion nothing moves and everything shows at once: the sky is still (dusk on the cover, night after it,
dawn on the last screen), the route is drawn and the reflection is drawn once.

## Text contrast

Measured against the sky's own colours (WCAG): at night every text is 8.8:1 or more in both colour sets (10.8:1 in
Moonrise); on the cover's dusk 6.9:1 or more where the words stand; at dawn the closing's names are 6:1 or more and
its "&" 3.3:1 (large). Panels 12:1, gold buttons 10:1, the strip under the lake 6.4:1. Three passing moments are
lower, and they are the kit's own:

- In the first half screen of scrolling the lowest edge of the sky is still sunset-coloured: text right at the
  bottom edge is 4.0:1 (Moonrise) or 3.3:1 (Emerald) until it has moved up a little.
- While dawn breaks (the closing between 48% and 2% from the top) the last lines above the closing, in the top of
  the screen, and the names as they glow in, pass through lower contrast for about half a screen of scrolling.
- With less motion the kit turned to dawn at once when the closing was 55% up the screen, which left the light
  words above it on a light sky. Ours waits until no words above the closing are on the screen, and until then the
  closing's own words keep the night's light colours. This is the one place the kit's behaviour was changed.

## What is ours, not the kit's

- The reply form is Linksmyevent's (it saves the reply), dressed in the kit's classes. It adds the phone field, the
  "tell us by" line, the privacy line and "Change my reply".
- Photos open in Linksmyevent's viewer, not the kit's own.
- "Save the date" and "Add to calendar" use Linksmyevent's calendar files. The kit's "Save the date" made an
  all-day entry; ours keeps the first function of the day.
- The countdown and the moon's phase run to the first function of the day, as on every Linksmyevent page. The kit
  ran to midnight.
- Very long words on the cover push the lake down (the cover keeps its lowest 262 px for the palace), so the palace
  never stands behind words. With ordinary names nothing changes.
- The thank-you scene (`thank-you.liquid`): the night sky, the lit palace, the lotus pond and two lanterns.
  Linksmyevent waits 5 s at most before it shows, so it covers the last 2 s of the large lantern's 7 s.
- The film is silent; the kit's "start the song on the tap" hook is not used.
- The design lists 12 photo places, so album photos past the six on the page reach the viewer.

## Checks

`pnpm exec tsx src/cli.ts check ../../templates/moonrise` passes all ten checks (accessibility 100, performance 83;
heaviest page about 7.5 MB, of which the film is 7 MB and the pictures under 0.5 MB).
`packages/template-kit/test/moonrise.test.ts` covers the markup and, in a browser, the opening, Skip, the `#rsvp`
link, the sky from dusk to night to dawn, the route, the star figures, the arches, the Emerald sky, the reply and its
lantern, the lotus, the countdown and its moon, more than six photos, long names at 360 and 430 px, Malayalam, less
motion and no JavaScript.
