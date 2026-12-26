# Céleste (premium wedding design)

The owner's design, uploaded as `celeste-template.zip` on 29 Nov 2026 and built in `templates/celeste/`.
French-romantic invitation: a sealed envelope with a wax seal and tassel opens, blue silk curtains part, and the
page scrolls through painted lace frames, swans, birds, a music box and sheer curtains.

Made for: wedding, engagement, anniversary. Starts as **premium** (admin can change it, but not to Free while
it weighs over 1 MB). Palette: **Powder blue** only (1.3.0, 5 Dec 2026: the painted art is blue, so a Blush set
only turned the words pink; the owner adds no colour sets they did not design). Fonts: Cormorant Garamond
and Pinyon Script.

1.3.1 (5 Dec 2026): opening a card scrolls only the design's own page, so the website around the phone in
"Try it live" no longer jumps.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Letters on the wax seal | First letters of `people.primary` and `people.secondary` |
| Cover | names, `mainDate`, `city`, `people.hosts`, `cover.tagline`; `cover.photo` appears in the oval behind sheer curtains |
| Save the date | `mainDate` countdown, calendar file from the first function |
| Programme | every function: time, day (when more than one day), venue, notes, map, directions, calendar |
| Dress code | every function's `dressCode`, with the dancing couple; hidden when no function has one |
| Moments | `album.photos`: the first 6 cross-fade in the oval, all of them in the grid |
| Good to know | `faq`: hotels, shuttle times and gifts |
| Watching from far away | `livestream` |

## Motion

- Presets: `fade-on-scroll`, `rise-by-word`, `twinkle`, `sway` (lantern), `float` (music box),
  `soft-zoom`, `falling-petals`.
- The design's own `script.js` adds the moments the presets don't cover: the opening film, the
  bird flight, the ribbon bands, the sheer curtains, the photo cross-fade and the music box glint. It imports
  only from `@linksmyevent/motion`, does nothing under reduced motion and pauses the birds off screen. The
  owner allowed a design's own animation code on 29 Nov 2026 ("Allow it").
- The couple can't turn the intro off (`introAnimations: ["none"]`); it is part of the design.

## What changed when it was added (and why)

The owner's package failed two checks as sent (page weight about 3.4–5.4 MB, Lighthouse performance 74). The
owner then allowed premium designs up to 2 MB. To pass, without changing how it looks:

- **The checker counts each image once.** A phone downloads an image once however often the page shows it;
  the old count added it per use, which is most of the 5.4 MB.
- **Images re-encoded to the size phones draw them** (1.5× the drawn width, at most 1000 px, WebP quality 70).
  The wax seal and tassel stay at 3× and the cover frame at 2× because they are the close-up details; the
  repeating paper, stripes, harlequin and the bird sprite keep their widths. 3.7 MB of images became 0.9 MB.
  The owner's originals are not in the repository; ask the owner for them if a larger set is ever needed.
- **The page waits behind the envelope.** Until the guest taps, the page under the envelope is hidden
  (`.cel-intro:not(.is-gone):not(.is-opening) ~ .page { visibility: hidden }`, and one line in `script.js`
  marks the intro as opening). Phones then load the envelope and curtains first instead of the whole page.
  Without JavaScript or with reduced motion the intro is skipped and the page shows at once.
- **The curtains load first, the cover art after.** A preload with high priority for the curtain image, low
  priority for the cover's painted art and the photo frames.

Result: all ten checks pass; heaviest page about 1.1 MB of 2 MB; Lighthouse mobile performance 87–88,
accessibility 100.

## Added after the owner's reference video (29 Nov 2026)

The owner sent a screen recording of a paid design by another company as a guide. Only features and motion
are taken from it, never its art, words or layout. Part 1 of 4 (spec
`docs/superpowers/specs/2026-11-29-celeste-mailbox-calendar-design.md`):

- **The reply card comes out of the mailbox.** Under "RSVP" the mailbox says "Tap to open", with a
  "Reply now" button below. Tapping either shakes the mailbox and the lace card grows out of it; focus moves
  to the card. A link ending in `#rsvp` opens it after the envelope. Without JavaScript or with reduced motion
  the card is simply open.
- **Add to calendar** (countdown) and **Calendar** (each function) open a short list in place: Google Calendar,
  Apple Calendar, Outlook. One list at a time; a tap elsewhere or Escape closes it. Works without JavaScript
  (`sections/_calendar.liquid`).

Tests: `packages/template-kit/test/celeste.test.ts` (markup, and a real browser when Chromium is installed).
Still to come: dress-code colours, where to stay and getting there, more reply questions.

1.3.2 (25 Dec 2026): after a reload the page starts at the top again, so the opening always ends on the cover (the browser used to put back the old scroll position behind it).

## 1.4.0 (26 Dec 2026): the owner's opening film

The owner sent `hf_…_a4879fc0….mp4` ("This is celestial intro. Update the template"). It replaces the drawn
envelope and curtains:

- One tap plays the film: the flap lifts, a flash of light, the silk curtains part and show the swan oval. The
  names then arrive inside that oval. The first still second is skipped, so a tap answers at once.
- **The cover is the film's last picture** (`assets/cover.webp`), in the same place on every screen
  (`.cel-film`), so the film turns into the page with no jump. The names, date and place stand in the oval and
  shrink to fit it (`fitCover` in `script.js`); the families' line and the short line stand between the curtains.
- The couple's letters are on the wax seal. Very long names are left off the envelope and wait for the cover.
- The film is 712 by 1266, without sound (2.4 MB; the owner's file was 9.2 MB with a thin grey line at its top
  edge, cut off here). No film, or one that stalls for 4 seconds: the envelope fades straight to the page.
- Reduced motion or no JavaScript: no opening, the cover shows at once.
- The old envelope, flap, seal, tassel, curtain and cover frame pictures are gone. Everything below the cover is
  unchanged.
