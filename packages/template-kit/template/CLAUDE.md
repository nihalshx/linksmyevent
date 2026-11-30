# Building a Linksmyevent template

You are helping our design team build an event page template. Read this whole file first.

## The package
- `template.json`: id, name, version, occasions, tier, palettes, fonts, animations, introAnimations.
- `layout.liquid`: the page shell. Keep `{{ page.html_attrs | raw }}`, `{{ page.head | raw }}`,
  `{{ page.body_attrs | raw }}`, `{{ page.sections | raw }}` and `{{ page.scripts | raw }}`.
- `sections/*.liquid`: one file for each of the 10 sections: cover, countdown, story, functions,
  rsvp, album, livestream, links, faq, footer. **Every file must exist.** The couple chooses which
  appear and in what order; your section decides only how it looks.
- `styles.css`: all styles. Palette colours arrive as CSS variables (`var(--bg)` etc.).
- `script.js` (optional): may add the design's own animation moments (allowed by the owner, 29 Nov 2026). Import only from `@linksmyevent/motion` (`animate`, `prefersReducedMotion`), make no network calls, and do nothing when the guest prefers reduced motion; the checker tests both (checks 4 and 9).
- `assets/`: SVG ornaments, small images. Reference with `{{ 'assets/x.svg' | asset_url }}`.

## Rules (the checker enforces them)
1. Read content only from `content.*` (the shared schema), `sections`, `section`, `palette`,
   `runtime`. Never store anything.
2. Everything is escaped automatically. Never use `| raw` on anything a couple typed.
3. No external `<script>`, no tracking, no `fetch`. Iframes only for Google Maps and YouTube.
4. Animations only through `data-anim="<preset>"` with presets from the list in template.json.
5. Must look right with 1 to 8 functions, very long names, no photos, Malayalam/Hindi text and
   `prefers-reduced-motion`. Check all sample files in the preview.
6. Phone first (360 to 390 px), and good at 768 and 1280 px. Touch targets at least 44 px.
7. Text contrast at least 4.5:1 in every palette.
8. Page under 1 MB with sample photos (premium designs: under 2 MB). Images WebP, at most 780 px wide where they span the phone.

## Filters
`date_local` (`"long"`, `"short"`, `"day"`), `time_local`, `countdown` (days), `countdown_label`
("In 80 days"), `img: 400|800|1600`, `img_srcset`, `maps_embed`, `maps_directions`, `gcal_url`,
`ics_url`, `wa_share`, `asset_url`, `countdown_target` (`content | countdown_target`: the moment a
live countdown counts to), `day_count` (`content.functions | day_count`: how many different days),
`number_words` (`3 | number_words` → "three", up to ten), `years_together` (`content | years_together`:
years from `content.people.marriedYear` to the main day, 0 when unknown), `ordinal` (`25 | ordinal` → "25th").

## Live countdown
`<div data-countdown-clock="{{ content | countdown_target }}">` with four boxes inside, each holding
`[data-unit="days"]`, `"hours"`, `"mins"` or `"secs"`. The page script fills them every second and adds
`data-done` when the moment has come (show a "Today" line with `[data-done]` styles).

## Greeting for personal links
Near the top (usually the cover), keep an element with `data-lme-guest` and `hidden` holding one with
`data-lme-guest-name`: `<p class="greeting" data-lme-guest hidden>Dear <span data-lme-guest-name></span>,</p>`.
Words and styling are yours. When a guest opens their own link, the page script puts in their full name and
shows it, and fills in their reply. Long names must wrap inside the design. To see it, press "Open" in the
preview and add `&g=sampleguest` (or `repliedguest`, `longguest`, `htmlguest`) to the address. The checker asks for it.

## The RSVP form
Keep `data-rsvp` on the form, the input names (`name`, `phone`, `attending`, `functions`,
`guestCount`, `food`, `message`), the `data-turnstile` box and the `data-rsvp-status` line.
Linksmyevent's page script handles sending.

Instead of one "Are you coming?" (`attending`) plus function checkboxes, a design may ask
"Coming / Can't come" for each function: two radios per function,
`name="fn-{{ fn.id }}" value="coming"` and `value="no"`, both with `data-fn="{{ fn.id }}"`. The page
script then works out `attending` and `functions` itself and asks the guest to answer every function.

"How many people?" can be a stepper: `<div data-stepper>` with `<button type="button" data-step="-1">`,
`<input name="guestCount" type="number" min="1" max="{{ content.rsvp.maxGuestsPerReply }}" value="1">`
and `<button type="button" data-step="1">`.

## Workflow
`pnpm dev` (preview at phone size with every sample file) → `pnpm check` → fix → zip → upload.
