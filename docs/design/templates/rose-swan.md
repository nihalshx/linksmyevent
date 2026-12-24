# Rosé Swan (premium wedding design)

The owner's design, sent as `Rose-Swan template kit.zip` on 5 Dec 2026 with its approved phone preview, all
the original art and a reference video, and built in `templates/rose-swan/`. Owner: "Don't change anything …
Just approve it" (premium, about 2 MB allowed). A velvet envelope with the couple's initials on a wax seal
opens; the card rises out of it and becomes the cover: two swans on a painted lake under a stone arch.

Made for: wedding, engagement, anniversary. Starts as **premium** (published on staging on 5 Dec 2026).
Colours: **Rosé and burgundy**, the kit's only set (the owner added no other colours, 5 Dec 2026, so couples see no colour choice). Fonts: Cormorant Garamond, Great Vibes
and Pinyon Script, with the two "easy to read" and "modern" font choices like Céleste.

1.1.0 (25 Dec 2026): the opening is the owner's film (kit "Wedding templates", Rose Swan). A sealed still with
the couple's live initials on the wax waits for a tap; the film plays once (embossed roses light up in gold, light
pours out from under the seal, the swan lake appears) and the live names arrive as it fades. Timings are the
kit's: the still fades as the film starts, the film fades over 0.9 s from 0.35 s before its end, a missing or
stalled film (4 s) fades straight to the page, reduced motion shows no opening. The film in the design is a web
copy of the kit's file (same 720 × 1280 picture, about 2 MB instead of 9.5 MB) and the still is 1080 × 1920; the
coded velvet envelope and its art (env, envgold, flap, seal, card) are gone. Films are kept in file storage, not
in the design bundle (`packages/renderer/src/stored.ts`), and the page server sends them in parts.

1.0.3 (5 Dec 2026): the envelope and a reminder link scroll only the design's own page, so the website around the
phone in "Try it live" no longer jumps when the card becomes the cover.

## How the content maps

| Page part | Comes from |
| --- | --- |
| Envelope seal | First letters of `people.primary` and `people.secondary` |
| Cover | "Wedding Day" / "Engagement Day" / "25th Anniversary" (from the occasion and `yearsTogether`), `mainDate` as DD · MM · YY, names, `people.hosts`, `cover.tagline` |
| Invitation | names, `story.heading` (or "warmly invite you") and `story.text` |
| Countdown | `mainDate`, Add to calendar from the first function; "Thank you for celebrating with us" after the day |
| Schedule of events | every function's time and name (and day when there is more than one); a rose steps to the one on screen |
| Location | every function's venue, address, notes, map (`maps_embed`), Open in Maps and Calendar |
| Dress code | every function's `dressCode`; hidden when no function has one |
| Moments | `album.photos`: the first four, in painted frames |
| Confirm your attendance | the reply form (per-function answers, guests, food, message) in a card that slides up from the wax seal |
| Good to know, Watch live, Links | `faq`, `livestream`, `links` |
| Closing | "Hope to see you there!" and the names |

## Motion

- Presets: `fade-on-scroll` (each block), `sway` (the vine by the dress code), `float` (the swans).
- `script.js` adds what the presets don't cover, all from the kit's preview with its timings: the envelope
  (seal press, gold glow on the embossed roses, the flap opening, the card rising and growing into the cover),
  the cover lines rising, the schedule rose, six gold leaves drifting in Location (paused off screen), the
  "Scroll down" bob, and the breathing reply seal with its sheet (focus kept inside, Escape and the backdrop
  close it, a link ending in `#rsvp` opens it). It imports only from `@linksmyevent/motion`.
- Reduced motion: no envelope, nothing moves, the seal opens the reply card at once. Without JavaScript: no
  envelope, the reply form sits in the page.
- The couple's song starts on the envelope tap, as in the kit (a tap is the guest's own action).

## What changed when it was added (and why)

Nothing a guest sees. The kit's preview is a single page; the design was moved into the repo format:

- Art re-encoded at the size phones draw it (about 1.5×, WebP) from the kit's originals, with the kit's own
  processing script; the envelope gold is made from the envelope the same way.
- The preview's drawn map became each venue's Google map; the preview's mock form became the real reply form.
- **The gold glow loads after the page** (5 Dec 2026): it shows only after the tap, so it no longer competes
  with the envelope. Lighthouse performance went from 84–94 to 94–96 on the same machine.

Result: all ten checks pass; heaviest page about 1.1 MB of 2 MB; Lighthouse mobile performance 87–96 (varies
with the machine), accessibility 100.

The reference video is another company's paid design: only features and motion were taken from it, never its
art or words (the kit's own rights note).

Website: card, design page (`/templates/rose-swan`), looping envelope → cover on the home page cards, and a
sharing picture. Tests: `packages/template-kit/test/rose-swan.test.ts` (markup, and a real browser when
Chromium is installed).
