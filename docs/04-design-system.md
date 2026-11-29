# 04 · Design system and screens

Approved design canvas (new look, 27 Nov 2026): https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP — pages **Website**, **Couple app**, **Guest pages**. Spec: `docs/superpowers/specs/2026-11-27-new-look-design.md`. Light theme only.

## Tokens

The marketing site carries these in `apps/site/src/styles/global.css`; `packages/ui/tokens.css` (couple app and admin) moves to them in phase B of the launch roadmap.

```css
:root {
  --font-sans: 'Inter Tight', system-ui, sans-serif;
  --font-accent: 'Cormorant Garamond', Georgia, serif; /* inside wedding templates only */

  --ink: #231815;
  --muted: #5F534D;
  --primary: #C2410C;
  --primary-hover: #A93A0A;
  --accent: #FF8A3D;
  --peach: #FCE6CC;
  --sky: #D7ECF0;
  --mint: #DDF0E3;
  --lilac: #EAE2FA;
  --section: #FFF1E6;
  --mint-section: #F4F9F5;
  --surface: #FBF8F5;
  --surface-2: #F4EEE9;
  --line: #F0E6DF;
  --white: #FFFFFF;

  --radius-pill: 999px;   /* buttons, chips */
  --radius-card: 24px;    /* 22–30 px */
  --shadow-float: 0 18px 40px rgba(35,24,21,.12);
}
```

Status pills: coming `#DDF0E3`/`#1F5A37`, waiting `#FFF0D1`/`#7A4A00`, not coming `#F7E3E3`/`#8A2B2B`.

Type scale: 13 / 15 / 17 / 20 / 28 / 40 / 58 / 82 px. Headings weight 500, letter-spacing −0.04 to −0.045em. Body 15–19 px, line-height 1.55–1.6.

## Components (`packages/ui`)

All values come from `packages/ui/tokens.css` (one source for the site, the couple app and admin); `packages/ui/base.css` holds the shared pieces:

Button — pills: primary (orange), dark (ink), secondary (warm grey), white, WhatsApp green, ghost, danger; 52 px tall, `btn-sm` 44 px, `btn-lg` 56 px · Input, Select, Textarea with the label above (52 px, 18 px corners) · Switch (52 × 32 track inside a 44 px tap area, green when on) · Chip / filter pill (44 px, ink when picked) · Card (white, 24 px corners; `card-warn` amber, `card-lilac`, `card-mint`) · Status pill (Coming, Waiting, Not coming, Maybe, Live, Draft) · Progress dots (setup) · Empty state · Toast (ink pill) · Sheet (bottom sheet with a grab handle on phones, dialog on computers) · Logo (the hand-drawn "me" mark, `Logo({ size, label })`).

App-only pieces (`apps/app`): bottom tab bar (phone) and sidebar with the event badge (computer) · Sign-in frame with the dotted hand and two real phones (computers only download the phone picture) · Home link card, reply tiles, reminder card, function rows, "Finish your page" list · Guest rows with soft initials and the floating "Add guest" · Section rows (drag, tinted tile with a count, status, switch) · Three-column editor on computers (sections, form, live preview).

Motion in the app UI (not templates): fade-and-rise on screen load, the hand and phones floating on sign-in, the logo drawing itself on "Your page is ready", confetti. Always off with reduced motion.

Checks: `e2e/lib/look.mjs` runs inside the couple and admin end-to-end flows on every screen (font, button colour and shape, 44 px touch targets, sideways scroll, "beta" wording, text contrast, nothing moving with reduced motion). Approved boards for every app screen: `docs/design/canvas/`.

## Screens

Designed = on the canvas now. To design = Claude Code builds from these rules and the nearest designed screen, then the owner reviews.

### Marketing site (`apps/site`)
| Screen | Status |
| --- | --- |
| Homepage (hero with live phone, floating RSVP cards, template marquee, 3 steps, features, "Run it from your phone", FAQ, CTA) | Designed |
| Template gallery (filters, cards, preview, use this) | Designed |
| Pricing (monthly/yearly toggle, 4 plans, add-ons, billing FAQ) | Designed |
| Legal pages, contact, 404 | To design (plain text pages) |

### Couple app (`apps/app`) — phone first
| Screen | Status |
| --- | --- |
| Sign in (Google, email code) | Built (new look) |
| Email code entry | Built (new look) |
| Choose your link name | To design |
| What are you celebrating? | Built (new look) |
| Names + functions (with Google Maps link field) | Designed |
| Pick a design | Designed |
| Your page is ready (confetti, share) | Built (new look) |
| Home (link, replies, remind, to-do) | Built (phone + computer) |
| Guests (filters, search, status) | Built (phone + computer) |
| Add / edit guest | Built (sheet); import comes later |
| My page (sections list, toggles, design) | Built (phone + three-column computer editor) |
| Edit a section (form per section type) | Designed for Cover; others follow the same pattern |
| Functions list + add/edit function | Partly designed (in setup) |
| Photos (album, upload, order) | Built (new look) |
| Share & QR | Built (new look) |
| Settings, plan & billing, co-editors, domain, stats | To design (phase 2) |

### Event page templates (`templates/`)
The launch set: every design in `templates/` is published by the seed and passes all ten checker checks.
Ten designs share their sections (countdown, functions, reply, photos, footer…) from
`packages/template-kit/family/`; each has its own cover, words and colours. Edit shared sections there and
run `pnpm template:family`. Royal has its own sections.

| Template | Made for | Tier | Colours | Status |
| --- | --- | --- | --- | --- |
| Royal (Indian wedding, petals) | wedding, engagement | premium | maroon, ivory, emerald | Built |
| Ivory (arch, Cormorant names) | wedding, engagement, anniversary | free | cream, blush | Built (board `GuestIvory`) |
| Marigold (garlands, falling petals) | wedding, engagement | free | marigold, rose | Built (board `GuestMarigold`) |
| Mehendi (vines and berries) | wedding, engagement | premium | sage, henna | Built (board `GuestMehendi`) |
| Chapel (church window) | wedding, engagement, anniversary | free | dove, blush | Built (board `GuestChapel`) |
| Ring (photo inside a gold ring) | engagement | premium | lilac, rose | Built (board `GuestRing`) |
| Forever (big gold number of years) | anniversary | premium | gold, pearl | Built (board `GuestForever`) |
| Little star (moon, stars, clouds) | baby shower | free | sky, mint | Built (board `GuestLittleStar`) |
| Balloons (birthday) | birthday, baby shower | free | bubblegum, sky | Built (board `GuestBirthday`) |
| Kasavu (Onam, pookalam) | festive, other | free | kasavu, jasmine | Built (board `GuestOnam`) |
| Noel (Christmas wreath) | festive, other | free | holly, snow | Built (board `GuestChristmas`) |

A new page starts on Royal (wedding, engagement), Ivory (anniversary), Balloons (birthday), Little star
(baby shower) or Kasavu (festive, other); the couple picks another design in setup step 5. Forever's number
comes from the anniversary question "Which year did you marry?" (setup step 2 and the cover editor); without
it Forever shows a gold ∞.

### Studio (`apps/studio`)
| Screen | Status |
| --- | --- |
| Template upload + checks + sample-data preview + details | Designed |
| Visual editor (layers, canvas, Design/Animate/Content) | Designed (build in phase 3 / 4) |
| Templates list, review queue, animation library, team | To design |

### Admin (`apps/admin`)
| Screen | Status |
| --- | --- |
| Overview (numbers, review queue, needs attention, recent users) | Designed |
| Website settings (logo, brand colour, featured templates order, homepage sections, announcement, preview/publish/undo) | Designed |
| Users, user detail, events, templates, moderation, payments, domains, support, settings, team & roles, audit log | To design (same style as overview: table + filters + detail drawer) |
