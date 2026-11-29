# A page per design on the website, with "Try it live" (short design)

Approved by the owner on 29 Nov 2026 ("Ok"). Phase C, remaining step 2 (`docs/status.md`). The owner chose
"Try it inside the phone" for the live preview.

## Why

Each design gets its own page that Google can find (`docs/06-seo-performance.md`, `docs/phase-2-launch.md`
2.17), and visitors can try the real design before signing up, as in the owner's reference video.

## Goals

- **`/templates/<slug>`** for every design on the website (Céleste and Simple):
  - top: the phone with the design's cover picture; **Try it live** loads the real design with sample names
    inside the phone (the page stays fast until the tap); **Open full screen** opens the same sample;
  - beside it: name, Free or Plus, what it's made for, a short description, its colours, **Use it**
    (sign-up, then setup starts on this design);
  - **What's inside**: a short list of what the design does;
  - four questions: change the design later, own words and photos, every phone, is it free;
  - other designs, breadcrumbs (Home › Designs › Name) with BreadcrumbList JSON-LD, own title, description and
    1200×630 sharing picture.
- **The sample** at `linksmyevent.com/_demo/<design>` (the site's Worker hands `/_demo` to the page server, as it
  does `/_t` and `/_lme`; same on staging): the published version of the design, with a sample couple for its
  first occasion, sample photos, and dates moved so the main day is about two months ahead. Replies say "This
  is a sample page. Replies work on your own page." and nothing is sent. Hidden from Google; only our own
  site (and the couple app) may frame it (the event page CSP already says so).
- **Gallery**: Simple gets a card; "Preview" on a card opens the design's page (the small pop-up goes).

## Non-goals

Occasion pages and city pages (Phase G), admin-editable words for these pages (Phase G, rule 10: the words
live in `apps/site/src/content/` until then).

## Approaches considered

1. **Sample from the page server, shown in the phone on tap (chosen).** Always the real, current design.
2. Pictures only. Simple, nothing moves.
3. Real sample events published from an account. Replies would be stored (personal data from visitors).

## Builder's calls

- The page server asks the API which version of a design is published (`GET /v1/public/designs/:slug`,
  no personal data).
- Sample photos ship with the page server's static files (`workers/render/public/_demo/m/`).
- Occasion → sample: wedding `wedding-5-functions.json`, engagement `engagement.json`, anniversary
  `anniversary.json`, birthday `birthday.json`, baby shower `baby-shower.json`, festive `onam.json`,
  other `birthday.json`.
- Sharing pictures come from `apps/site/scripts/make-images.cjs`.
