# 04 · Design system and screens

Approved design canvas: https://claude.ai/artifact/V5DkSzzFvEjm1jVP2v769G
Export each screen as a PNG into `docs/designs/` so Claude Code can look at it while building.

## Tokens (`packages/ui/tokens.css`)

```css
:root {
  --font-sans: 'Plus Jakarta Sans', system-ui, sans-serif;
  --font-accent: 'Cormorant Garamond', Georgia, serif; /* italic, a few heading words only */

  --ink: #0B0F0D;
  --muted: #56605B;
  --primary: #0E7A55;
  --primary-dark: #0B5E41;
  --mint: #E9F6F0;
  --mint-accent: #7FD9B0;
  --surface: #F3F5F4;
  --surface-2: #F6F7F6;
  --line: #E6EAE8;
  --warning: #B45309;
  --white: #FFFFFF;

  --radius-btn: 14px;
  --radius-card: 22px;
  --radius-pill: 999px;
  --shadow-float: 0 12px 32px rgba(11,15,13,.10);
}
```

Type scale: 13 / 15 / 17 / 20 / 28 / 40 / 56 / 66 px. Headings 800 weight, letter-spacing −0.03 to −0.045em. Body 15–19 px, line-height 1.55–1.6.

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
