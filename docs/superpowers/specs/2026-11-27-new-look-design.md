# New look: design for the build

Date: 27 November 2026. Status: approved by the owner on the design canvas ("I really like the whole design. Let's build it.").

Design canvas (source of truth for every screen): https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP — pages **Website**, **Couple app**, **Guest pages**.

## Why

The first look (green, Plus Jakarta Sans) did not match the new hand-drawn orange "me" logo and did not feel premium. Linksmyevent's main promise is **high-quality designs that families can use instantly**, so the designs (templates) must be the hero everywhere, shown in realistic phones. Weddings are the main market; every other celebration (Onam, Christmas, birthdays and more) is welcome.

## Goals

- Premium, calm, light-only look that matches the logo. No dark theme.
- Templates shown in the owner's realistic phone photos (screens cut out, live HTML inside).
- Smooth motion ("butter smooth"): GSAP on the marketing site, CSS in the apps, everything off with `prefers-reduced-motion`.
- Keep every speed and SEO rule in `docs/06-seo-performance.md` (Lighthouse mobile 95+ performance, 100 SEO, total weight under 512 KB on Home, Templates, Pricing).
- No "beta" wording anywhere. The product launches without a beta.

## Non-goals

- No change to the stack (Astro + GSAP site, React apps, Workers, LiquidJS templates).
- No new features. This is a visual rebuild of existing screens plus new built-in templates.
- Nothing from the "do not build" list in `CLAUDE.md` (no payments on event pages, no guest uploads, and so on).

## Anti-goals (would make this a failure even if it works)

- Pages that get slower or fail the Lighthouse budget.
- Animations that stutter on a mid-range Android phone, or that run when the visitor asked for reduced motion.
- Invented facts shown as real: sample reviews must stay labelled as samples; sample prices must never reach production.
- Hard-coded marketing words. Words stay in `apps/site/src/content/site.ts` (shaped like `site_settings`), per golden rule 10.

## Design system (replaces the old green system)

| Token | Value |
| --- | --- |
| Font | Inter Tight 400–800 for everything; Cormorant Garamond (500–700, italic for a few accent words) only inside wedding templates |
| Ink / muted | `#231815` / `#5F534D` |
| Primary (buttons) | `#C2410C`, hover `#A93A0A`; accent orange `#FF8A3D`; logo gradient `#FF9A2E → #FF6600 → #E04500` |
| Pastels | peach `#FCE6CC`, sky `#D7ECF0`, mint `#DDF0E3`, lilac `#EAE2FA`, section `#FFF1E6`, mint section `#F4F9F5` |
| Surface / lines | `#FBF8F5`, `#F4EEE9` / `#F0E6DF` |
| Status | coming `#DDF0E3/#1F5A37`, waiting `#FFF0D1/#7A4A00`, not coming `#F7E3E3/#8A2B2B` |
| Shape | pills (999 px) for buttons and chips; cards 22–30 px; touch targets 44 px+ |
| Headings | weight 500, letter-spacing −0.04 to −0.045 em |

`CLAUDE.md` and `docs/04-design-system.md` are updated to this system as part of step 1.

## Assets

- Phone frames from the owner's photos (`phone-front`, `phone-tilt-left`, `phone-tilt-right`, WebP with a transparent screen hole). Screens sit behind the frame using a `matrix3d` transform computed from the photo, so content stays live and sharp. **Owner to confirm the photos may be used commercially.**
- Dotted hand (`hand-dots.svg`, bright yellow → orange → touch of pink), made from the owner's hand photo. Pattern A (small dots) unless the owner picks another.
- Logo: static SVG for the header, the owner's `me-logo-toplight-draw-once.svg` / `-loop.svg` (about 92 KB compressed each) used small and lazy-loaded only (footer, sign-in, "Your page is ready"), never above the fold on the marketing site.

## Approaches considered

1. **Restyle in place** (keep current components, change colours and fonts): quick, but the new layouts (template showcase, real-phone mockups, sign-in panel) are different structures; we would fight the old components.
2. **Rebuild the public site, upgrade the apps through shared tokens, templates as their own step** (chosen earlier with the owner): new Astro components for the site; `packages/ui/tokens.css` carries the new system into the couple app and admin; new built-in templates added beside Royal.
3. **One big-bang rewrite of everything**: too risky for a live product.

Chosen: **2**.

## Build order (each step ends with tests, a visual check against the canvas, and a push)

1. **Marketing site** (`apps/site`): Home (hero with real phones, template showcase, functions, numbers, statement, photo scenes, live invitation demo, reviews marked as samples, celebrations, plans, FAQ, footer), Designs gallery (`/templates`), Pricing (plans + comparison + payment questions), 404, restyled contact and legal pages. GSAP motion. Content stays in `site.ts`.
2. **Sign-in** (couple app): split screen with the dotted hand and two tilted real phones; Google + email code only.
3. **Couple app screens** via tokens and per-screen changes: setup flow, Home, Guests (+ add guest sheet), My page, Photos, Share & QR, More; desktop sidebar layouts.
4. **Built-in templates**: Ivory, Marigold, Mehendi, Kasavu (Onam), Noel (Christmas), Balloons (birthday), each passing the template checker and the 1 MB event-page budget.
5. **Admin** restyle through tokens (light theme), spot fixes only.

## Decisions I made (owner can change any)

- Sample plan prices stay as data in `site.ts` but **production deploy waits for the real prices**; staging may show them.
- Reviews section ships hidden behind a `site.ts` switch until real reviews exist (the canvas version stays labelled "sample").
- "Use it" on a design opens sign-up and then starts setup with that design picked (`?design=<id>`).
- Header logo is static (fast); the hand-drawn loop plays in the footer and on app success screens.

## Left to the builder

Exact GSAP timelines (within the motion rules), image sizes per breakpoint, component boundaries, test cases.
