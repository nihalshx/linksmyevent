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

Button (primary, secondary, dark, ghost; sizes 46/50/58 px) · Input, Select, Textarea with label above · Toggle switch · Chip / filter pill · Card · Bottom tab bar (phone) · Sidebar (desktop) · Progress dots (setup steps) · Status pill (Coming / Waiting / Not coming) · Progress bar (replies) · Empty state · Toast · Bottom sheet (phone) / Dialog (desktop) · Phone preview frame · Section row (drag handle, name, subtitle, toggle).

Motion in the app UI (not templates): fade-and-rise on screen load (0.6 s), progress bars grow, confetti on "Your page is ready". Always off with reduced motion.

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
| Sign in (Google, email code) | Designed |
| Email code entry | To design |
| Choose your link name | To design |
| What are you celebrating? | Designed |
| Names + functions (with Google Maps link field) | Designed |
| Pick a design | Designed |
| Your page is ready (confetti, share) | Designed |
| Home (link, replies, remind, to-do) | Designed (phone + desktop) |
| Guests (filters, search, status) | Designed (phone + desktop) |
| Add / edit guest, import | To design |
| My page (sections list, toggles, design) | Designed (phone + desktop editor) |
| Edit a section (form per section type) | Designed for Cover; others follow the same pattern |
| Functions list + add/edit function | Partly designed (in setup) |
| Photos (album, upload, order) | To design |
| Share & QR | To design |
| Settings, plan & billing, co-editors, domain, stats | To design (phase 2) |

### Event page templates (`templates/`)
| Template | Status |
| --- | --- |
| Royal (Indian wedding, petals) | Designed |
| Chapel (Christian / minimal) | Designed |
| Starry (birthday) | Designed |
| Kerala Kasavu (South Indian) | Designed in studio preview |
| 6 more for the launch set | To design by the design team |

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
