# 03 · Templates: format, starter kit, animations, checker

Templates are made by **our own design team**, in two ways:
- **Code (phase 1):** download the starter kit, build with Claude Code, run the checker, upload.
- **Visual editor (phase 3 step 1, phase 4 step 2):** adjust an existing template in the studio without code.

Both produce the same template package. Couples never see code; they only fill in content.

## Template package

```
my-template/
  template.json        manifest (below)
  layout.liquid        page shell: <head>, fonts, CSS, wraps sections in order
  sections/
    cover.liquid
    countdown.liquid
    story.liquid
    functions.liquid   (each function: name, time, venue, map, Get directions, its own countdown)
    rsvp.liquid        (form posts to {{ runtime.rsvpUrl }})
    album.liquid
    livestream.liquid
    links.liquid
    faq.liquid
    footer.liquid      (shows the "Made with Linksmyevent" badge when runtime.showBadge)
  thank-you.liquid     (the design's own thank-you scene; see "The thank-you scene")
  thank-you.css        (its styles, sent only with the scene)
  styles.css
  script.js            optional; may add the design's own animation (imports only @linksmyevent/motion, or @linksmyevent/motion/scroll for scroll-led movement; no network, nothing under reduced motion)
  assets/              images, SVG ornaments, fonts (licensed for web use)
```

### `template.json`

```json
{
  "id": "kerala-kasavu",
  "name": "Kerala Kasavu",
  "version": "1.0.0",
  "occasions": ["wedding", "engagement"],
  "tier": "premium",
  "tags": ["south-indian", "gold", "traditional"],
  "palettes": [
    { "id": "gold", "name": "Gold", "vars": { "--bg": "#F8F3E6", "--ink": "#3A2A10", "--accent": "#C9A227" } },
    { "id": "maroon", "name": "Maroon", "vars": { "--bg": "#5A1830", "--ink": "#FBF7F1", "--accent": "#D9B77A" } }
  ],
  "fonts": ["Cormorant Garamond", "Plus Jakarta Sans"],
  "animations": ["curtain-reveal", "rise-by-word", "falling-petals", "fade-on-scroll"],
  "introAnimations": ["curtain-reveal", "none"],
  "editable": {
    "palette": true,
    "introAnimation": true
  }
}
```

### Liquid variables available to templates

| Variable | What |
| --- | --- |
| `content` | the full `EventContent` (see 02-data-model.md) |
| `sections` | `content.sections` filtered to enabled, in order |
| `palette` | the chosen palette's CSS variables |
| `runtime.rsvpUrl`, `runtime.turnstileSiteKey`, `runtime.showBadge`, `runtime.mapsEmbedKey`, `runtime.now` | provided by the renderer |
| filters | `date_local`, `time_local`, `countdown`, `img` (returns sized WebP URL), `maps_embed`, `maps_directions`, `wa_share` |

Rules for templates:
- No external `<script>` or tracking. No `fetch` except the RSVP form post.
- Fonts from Google Fonts or files in `assets/` with a web licence.
- Say how many photos the design shows, and the shape of each place, in `template.json`: `"photoSpots": { "cover": true,
  "story": true, "gallery": 4, "shapes": { "cover": 0.75, "story": 0.75, "gallery": [0.75] } }`. A shape is width ÷ height as
  drawn on a phone, from 0.3 to 3; in `gallery` the last one repeats. The account uses it to put each photo where it fits
  and to show the couple the exact frame when they move or zoom a photo (owner, 26 Dec 2026).
- Every section must look right with: 1 to 8 functions, very long names, no photos, Malayalam/Hindi text, `prefers-reduced-motion`.
- Page weight: no limit, free or premium (owner, 5 Dec 2026: the design team looks after quality). The checker shows the heaviest page. Images WebP at the size phones draw them, lazy-loaded below the fold.
- Mobile first. Must also look good at 768 px and 1280 px.

## Parts and the look file (studio visual editor, built 2 Dec 2026)

A design marks the elements the studio may change with `data-part="<id>"` and lists them in `template.json`:

```json
"parts": [{ "id": "names", "name": "Names" }, { "id": "date", "name": "Date" }]
```

At most 24 parts; ids use small letters, numbers and hyphens. The checker fails a listed part with no marker.

The studio's visual editor (admin → Designs → Edit the look) saves `look.json` in the package, changes per part:

```json
{ "v": 1, "parts": { "names": { "ink": "#5A2A10", "bg": "#FFF1E6", "font": "pinyon-script", "size": 64, "space": 24, "align": "center" } } }
```

- Colours are hex: `bg` (background), `ink` (words), `accent`, `line` (lines and borders). Fonts come only from the
  approved list (`LOOK_FONTS` in `packages/renderer/src/look.ts`). `size` is the size on a 390 px phone (narrower
  phones scale it down), 12–120 px; `space` is padding, 0–80 px; `align` is left, center or right.
- `anim` (`fade-on-scroll`, `rise-by-word` or `float`, a delay 0–3 s and a strength) is allowed only when the
  feature flag `studio_animations` is on: it waits for GSAP's written permission or the switch to Motion
  (`05-decisions-and-risks.md`).
- The renderer turns the look into one `<style id="lme-look">` after the design's CSS; each rule is `!important`,
  so the look wins. If the couple chose a font, the look's fonts are left out.
- Check 8 also checks a look's words against the part's background (or every palette's background): 4.5:1.
- Saving re-runs checks 1–6 and 8; checks 7, 9 and 10 are carried from the live version's stored report. "Send
  for review" saves the next patch version in review; a lead reviewer (or super admin) publishes it.

## Animation presets (`packages/motion`)

One small library of **tested** presets. Templates and the editors only use these by id, so every animation is smooth on cheap phones and can be turned off for reduced motion.

| Preset id | What it does |
| --- | --- |
| `fade-on-scroll` | element fades and rises 16 px when it enters the screen |
| `rise-by-word` | heading words rise in one after another |
| `draw-in` | SVG ornament strokes draw in |
| `curtain-reveal` | intro: two curtains slide open |
| `envelope-open` | intro: envelope flap opens, card slides up |
| `falling-petals` | light petals fall in the background (max 12 at once) |
| `twinkle` | stars or sparkles twinkle |
| `soft-zoom` | cover photo slowly zooms (Ken Burns) |
| `count-up` | numbers count up |
| `sway` | garlands, vines or a bow rock gently from the top |
| `float` | balloons or lanterns drift slowly up and down |
| `spin-slow` | a pookalam or wreath turns once a minute |

API for template `script.js`:

```js
import { animate } from '@linksmyevent/motion'
animate('[data-anim="rise-by-word"]', 'rise-by-word', { delay: 0.6, strength: 'gentle' })
```

Or declaratively in Liquid: `<h1 data-anim="rise-by-word" data-anim-delay="0.6">`. The runtime scans `data-anim` and runs presets; it does nothing when reduced motion is on.

**Engine:** see the licence note in `05-decisions-and-risks.md`. Build `packages/motion` with a small adapter so the engine (GSAP or Motion) can be swapped without touching templates.

## Starter kit (`packages/template-kit`)

What the designer downloads from the studio ("Download starter kit"):

```
starter-kit/
  CLAUDE.md            rules for Claude Code when building a template (copy of the rules above)
  template/            a complete, plain working template to start from
  sample-data/         wedding-5-functions.json, birthday.json, long-names.json, no-photos.json, malayalam.json
  preview/             `pnpm dev` → local server rendering the template with any sample data at phone size, hot reload
  check/               `pnpm check` → the checker (below)
  package.json
```

Designer flow: unzip → open in Claude Code → describe the look ("South Indian, kasavu gold border, curtain intro, petals") → preview at phone size → `pnpm check` → zip → upload in the studio.

## The checker (`pnpm check`, also run by the studio on upload)

Fails the template if any of these fail:
1. `template.json` is valid; every required section file exists.
2. Renders without errors against **every** sample data file.
3. Only uses variables that exist in the content schema (parse Liquid, compare names).
4. No external scripts, iframes other than Google Maps embed and YouTube, or `eval`.
5. Animations only through `@linksmyevent/motion` preset ids that exist.
6. Page weight with sample photos: measured and shown, never a limit (owner, 5 Dec 2026). The heaviest page is saved in the report (`weightKb`).
7. Lighthouse mobile accessibility ≥ 90 (run headless). The speed score is shown, never a limit (owner, 5 Dec 2026).
8. Text contrast passes 4.5:1 for each palette.
9. Works with `prefers-reduced-motion` (no animation errors).
10. No sideways scroll on a 360 px phone with any sample data file.

Output: a JSON report saved with the template version and shown in the studio.

## Publishing a template

Built 29 Nov 2026 in admin (spec `docs/superpowers/specs/2026-11-29-studio-upload-design.md`):

1. The designer runs `pnpm check` in the design's folder (it writes `check-report.json`), then zips the folder.
2. Admin → Designs → **Upload a design** (roles `designer` and `super_admin`, 2-step login). The server re-runs
   checks 1–6 and 8 with the same code (`@linksmyevent/template-kit/server`); checks 7, 9 and 10 (speed score,
   reduced motion, phone width) come from the designer's report, which must be for the same id and version and
   must have passed. Nothing is saved unless all ten pass, and a live version is never replaced. A design's weight
   never stops it, Free or Premium (owner, 5 Dec 2026).
3. The version is saved in review (bundle in KV `tpl:<id>@<version>`, rows in `templates` / `template_versions`),
   and the upload is in the audit log.
4. **Review**: the real page server shows the version through a private link (an hour) with any sample couple,
   colour and width; name and occasions can be corrected (also change them in `template.json`).
5. A lead (`super_admin` or `lead_reviewer`) presses **Publish**. Existing events keep their version until the
   couple publishes again.
6. **A fix for pages already live:** when the published version fixes a bug, admin → Designs shows how many live
   pages show a different version, with **Update live pages to X**. It moves each of those pages to the published
   version: the couple's words, photos and replies stay, the page history gets a line ("Design updated to … by
   Linksmyevent (a fix)") and the audit log records it. The page server's cache key includes the design version, so
   guests see the fix straight away. Use it for fixes only; a new look waits for the couple to publish.

`pnpm template:upload templates/<id> --env staging|production` still works for developers (same checks and rows).

## Couple switches (`options`)

Owner, 26 Dec 2026. A design may list `"options": ["liveMap", "dressColours"]` in `template.json`. The account then
shows the couple a switch for each, in Functions.

- `liveMap`: when `content.settings.liveMap` is true the design draws a live Google map of each venue (the
  `maps_embed` filter, as Rosé Swan does) where it otherwise draws its own map or only a directions button. False
  or missing is the design as drawn.
- `dressColours`: when `content.settings.dressColours` is false the design hides its fixed dress-colour dots. True
  or missing shows them.

A design that lists an option must honour it in both states.

## The thank-you scene

Owner, 27 Dec 2026: every design says thank you with its own art. The scene fills the screen after a guest replies or
leaves a wish, and it opens the page after the day. A design without these files gets a plain scene in its colours.

- **`thank-you.liquid`** draws it from pictures in `assets/`. It reads `thanks.words` (all the words), or `thanks.title`
  ("Thank you") and `thanks.more` (the rest) when they stand apart, and `thanks.mode` (`reply` or `page`). Put
  `{{ thanks.words | raw }}` inside `<div class="ty-words">`. Linksmyevent writes the words; designs never do.
- **`thank-you.css`** sets `--ty-script` ("Thank you"), `--ty-text`, `--ty-ink`, and if needed `--ty-button`,
  `--ty-button-ink`. On the page after the day, `.lme-thanks { --ty-corner; --ty-edge; --ty-edge-ink; --ty-line }`
  dresses the photos and the line under the scene.
- **Sizes**: `calc(var(--u) * 20)` is a fifth of the scene's width, less on short phones. Use `cqw`/`cqh` for edges.
- **Motion** is given: `data-ty="drop | up | left | right | rise | fade | bloom | write"` once, `hang | sway | float | glow |
  flutter | fall | lift | pass | sail` going on, with `--d` for the delay. It all stops with less motion.
- **`data-ty-wait="3000"`** on any part: the design plays its own small scene after a reply; ours waits that long.
- Leave the lowest 80 px quiet: "Back to the invitation" or the badge stands there. Check with very long names
  (`long-names.json`) and "Thank-you page" ticked in `pnpm dev`.

## The badge on Free pages

The footer's link is only a marker. Linksmyevent replaces it with the large moving badge and adds one that floats over the
page after the opening (`packages/renderer/src/badge.ts`). It stands above a menu or button the design fixes to the bottom.
