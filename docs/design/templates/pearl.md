# Pearl (premium wedding design)

The owner's design from the kit "Wedding templates" (folder Pearl), built in `templates/pearl/` on 24 Dec 2026.
Owner: "The main priority is our template. The template looks and animations and everything … don't change
anything. The starting animation, the video opening, is very important for me." A closed pearl shell on taupe
opens in the owner's film; the couple's photo in a ring of pearls, their names and the date arrive in its
window. Below, on cream: a blessing line, a shell that opens on the date, pearls pouring down the screen, a
card outlined in pearls and a reply card in a nacre pocket. White petals drift down the whole page.

Made for: wedding, engagement, anniversary. Tier: **premium**. Colours: **Pearl**, the kit's only set.
Fonts: Pinyon Script, Cormorant Garamond, Montserrat and Amiri (the Bismillah), with the two "easy to read" and "modern" font choices
like Rosé Swan. Photos: the cover photo only (the kit page has no gallery).

## The opening

The same structure and script as Rosé Swan's film opening, with this kit's numbers. A sealed still
(`assets/opening.webp`, 1080 × 1920) with "Tap the pearl to open" waits for a tap; the kit puts no initials on
the pearl. The film (`assets/opening.mp4`, the web copy of the kit's file: same 720 × 1280 picture, 0.8 MB
instead of 5 MB, `data-cut="0.48 4.88"`) plays once: gold light wakes in the seams, the shell petals part, the
pearl glides down (4.4 s). From 0.35 s before its end the film fades over 0.9 s and, over its last picture (the
open frame with an empty panel), the photo and its pearls fade in (0.9 s at 0.25 s) and the four lines clear
one after another (1 s each, 0.22 s apart from 0.35 s). A missing or stalled film (4 s) fades straight to the
page; reduced motion shows no opening; without JavaScript the page simply shows. The couple's song starts on
the tap. The oval on the cover is sized (`--ow`) to match the film's last picture, as in the kit.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Cover | `cover.photo` in the ring of pearls (a soft rose placeholder when there is none), "Together with their families", names, "invite you to celebrate / their wedding day" (engagement, anniversary by occasion), `mainDate` as DD · MM · YYYY |
| Blessing | the Bismillah (fixed design text); `cover.tagline` in small capitals (or "Precious things last forever"), "Our invitation awaits" |
| Save the Date (Countdown section) | `mainDate` in the shell as weekday, day, month and year; the time and "Add to calendar" from the function on that day (or the first one); "N days to go" |
| A love worth keeping (Story section) | the kit's words and pearls; then `story.heading` and `story.text` under the pearl string |
| The Details (Functions) | every function: name, date, time, place, address, dress code, notes, map, Get directions, Add to calendar |
| Will you join us? (Reply) | the pocket and its card with `rsvp.deadline` (or the day itself) as DD · MM · YYYY; the reply form over a soft blur |
| Album | nothing: the kit page has no gallery, so the design draws none |
| Join us live, Links, Good to know | `livestream`, `links`, `faq` |
| Closing card (Footer) | `people.hosts` in small capitals (or "Together with our families"), "We would love you there", the kit's closing words, names |

Save the Date and A love worth keeping are part of the design, so they are always drawn, once: by the
Countdown and Story sections when the couple has them on, otherwise by the cover (the shell, without "days to
go") and by the footer (the pearls, without a story).

## Motion

All of it is the kit's, with the kit's timings, in `script.js` (Web Animations and transitions; no keyframe
rules, no presets): up to 7 white petals drift down at a time (9–13 s each, a new one every 2.1 s); words clear
from a 6 px blur and 14 px lower (1.1 s) at three tenths on screen; the shell's lid bobs three times, then on a
tap lifts up and back (1.5 s) and the day appears inside (1 s at 0.7 s); when "A love worth keeping" is well in
view about 110 pearls pour down (1.5–2.4 s each) and the string of 13 pops in bead by bead (from 1.6 s, 0.09 s
apart); the closing card's outline fills with pearls 9 ms apart; the reply card rises out of the pocket (to
−9%, 1.1 s, 0.4 s after it comes into view), bobs every 3.6 s, and lifts to −20% when the form opens (0.55 s).
After a reply is saved the form says thank you, closes after 2.4 s, and the page shows "Thank you, Anna. We
can't wait to see you (2 guests)." with the button reading "Change reply".
Reduced motion: no opening, no petals or pouring pearls, nothing waits hidden; the shell opens at once on a tap.

## Where it differs from the kit page (and why)

- **Section order is the couple's**, and the closing card is the page's footer, so it comes last (in the kit the
  reply pocket is last). The 34% of a screen of empty space under the kit's reply button (for the kit viewer's
  bottom bar) is not kept, because the page goes on below it.
- **Live content, not the sample.** Names, date, photo and reply-by day come from the couple.
- **The Bismillah is fixed** on every page (owner, 24 Dec 2026: "that part of the design … this template is for
  Muslims"), as the kit draws it: Amiri, the kit's size and colour, above the small capitals line. The kit's
  optional Arabic title on the cover is empty in the kit and the content has no field for it, so it is not drawn.
- **No "Add photo" slot.** The kit lets a visitor tap the circle to try a photo; only the couple adds photos, so
  the circle shows `cover.photo` (zoomed on the faces as the kit does for a couple's own photo), or the kit's
  rose placeholder without the words. The kit's sample photo is not shipped.
- **Reply form.** The kit's mock form became the real one in the same styles and words: phone, an answer for
  each function, guests (a list of 1 to the couple's limit, as in the kit), food, a note, the privacy line. The
  thank-you line stays for this visit only (designs may not store anything on the phone).
- **Added, in the design's plainest type and pills:** The Details (functions), Join us live, Links, Good to know,
  "Made with Linksmyevent" and "Report this page". The page's "Leave a wish" block only takes the script font
  for its heading. There is no photo gallery, as in the kit (owner: copy the kit strictly).
- **Text contrast (4.5:1) on plain backgrounds.** Small capitals `#8C807C` → `#756B68` (`#6C635F` on the
  blessing band, `#716764` above "Save the Date"); "Our invitation awaits" `#7A6C66` → `#70635E`; the arrow
  `#8C807C` → `#6C635F`; "Tap to open" and "N days to go" `#A19590` → `#776E6B`; the thank-you line `#8A7C78` →
  `#796D6A`; form labels `#8A7C78` → `#7D706D`; "Send reply" keeps the kit's `#CFA9A3` button with dark words
  (`#4A4240`) instead of white. Words on pictures (the cover panel, inside the shell, the date on the reply
  card, "Tap the pearl to open") keep the kit's colours.
- **Music.** The couple's song starts on the tap and its button sits top left as the kit's chip does (it reads
  "Play our song", the page's own words, and shows only when the couple chose a song). No synthesised tune.
- **Without JavaScript** the shell is drawn open and the reply form sits in the page.
- **Pictures.** The still is a lossy WebP at the same 1080 × 1920 (56 KB instead of 0.9 MB). The other art is
  the kit's own files, already at phone size. The film's web copy is used untouched.
- **Titles.** "1 day to go" for one day; after the day, "Thank you for celebrating with us".

Tests: `packages/template-kit/test/pearl.test.ts` (markup, and a real browser when Chromium is installed).
