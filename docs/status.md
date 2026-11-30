# Where we are (read this after CLAUDE.md)

Updated 30 Nov 2026. The owner sets the order of work; this page records it so no session forgets it.

**Templates are stopped** (owner, 29 Nov 2026: "Let's stop the templates right now. Can we build the remaining
section of our project"). Work moves on to "Next, in this order" below. The designs built so far stay
(Simple and Céleste); parts 2–4 of the Céleste list below are parked, not dropped.

## Templates (stopped 29 Nov 2026; this is how to add one when they restart)

The owner designs the guest-page templates in another chat and sends them here (claude.ai links,
HTML files or screenshots), together with changes to existing ones. For each one:

1. Build it in `templates/<id>/` (the shared section family in `packages/template-kit/family/` can be reused:
   own cover, words and palettes; add the id to `FAMILY_MEMBERS`; see the earlier plans
   `docs/superpowers/plans/2026-11-28-six-designs.md` and `2026-11-29-four-designs.md` for the method).
2. It must pass all ten checks: `CHROME_PATH=/opt/pw-browsers/chromium pnpm template:check templates/<id>`.
3. Compare with the owner's design at 390 px and 1280 px; tell the owner about anything it needs that does
   not exist yet (a new animation, a new question for couples) before building it.
4. Copy the owner's design into `docs/design/canvas/` and add it to `docs/04-design-system.md`.

Built so far: **Céleste** (29 Nov 2026, premium; notes in `docs/design/templates/celeste.md`).

Agreed with the owner after their reference video (29 Nov 2026), one at a time, in this order (2–4 parked
when the owner stopped templates the same day):
1. Céleste: the reply card comes out of the mailbox; Add to calendar offers Google, Apple, Outlook (done).
2. Dress-code colours: couples pick a few colours per function; guests see swatches.
3. Where to stay (hotel cards) and getting there (shuttle or travel times): new sections for every design.
4. More reply questions: each guest's name, food needs per guest, "Do you need the shuttle?"; couples choose.
Each of 2–4 changes the content schema first, then the app, then the designs. Gifts: words only (no payments).
Music (phase 3, 3.11) and the guest language switch (phase 4, 4.2) stay in their phases.

Premium designs may weigh up to 2 MB, free designs 1 MB (owner, 29 Nov 2026), and a design may bring its
own animation code in `script.js` if the checker passes it. Owners' packages often arrive with large images:
re-encode them to the size phones draw them (see the Céleste notes) rather than changing the look.

### Owner's rule: free or premium is chosen in admin (done)

The owner and the design team (super admin, designer) pick Free or Premium on each design card in admin;
the change is audited. Uploading a new version and re-running the seed keep the choice. A design's
`template.json` `tier` is only the starting value for a new design.

### Website while the new designs arrive

The home page's three phones show sample pages in the website's own colours (`site.hero.phones`) and the
design showcase is hidden while `site.showcase.tabs` lists no designs. /templates lists the built designs
(only occasions that have a design get a filter) and says "New designs are on the way" when there are none.
As each new design is built: add it to `apps/site/src/content/templates.ts` (with its page's `slug`,
`description`, `features` and `colours`), regenerate the sharing pictures (`node scripts/make-images.cjs` in
`apps/site`, then shrink them as its header says), save a picture of its cover
(393×852 screen, 600 px wide WebP) as `apps/site/public/designs/<id>.webp`, show it from
`apps/site/src/components/covers/<id>.html` (registered in `TemplateCover.astro`), and update the `gallery`
check in `apps/site/scripts/check-ui.mjs`. List designs in the showcase tabs and switch the hero phones back
to designs when there are enough (ask the owner).

## Now, in this order (the owner finished templates on 29 Nov 2026)

Phase C, remaining steps:

1. ~~Premium lock~~ (done 29 Nov 2026, `docs/superpowers/specs/2026-11-29-plus-lock-design.md`): the server
   refuses a Plus (premium) design on the Free plan unless the `beta_unlimited` switch is on (it is on until
   payments go live; Phase D turns it off with `pnpm flag set beta_unlimited off --env production`). A live
   page keeps its design. The app shows "Plus" with a lock and offers "See plans" or "Use a free design".
   "Use it" on the website starts setup on that design. Every occasion still starts on Simple (the only new
   design, Céleste, is Plus). Test: `pnpm e2e:plus`.
2. ~~A page per design on the website~~ (done 29 Nov 2026, `docs/superpowers/specs/2026-11-29-design-pages-design.md`):
   `/templates/<slug>` for each design in `apps/site/src/content/templates.ts` (Céleste, Simple), with "Try it
   live": the real design with a sample couple, served by the page server at `/_demo/<id>` (the site's Worker
   forwards it). Upload a design to an environment and its sample works there; nothing else to deploy.
3. ~~Studio uploads for the design team~~ (done 29–30 Nov 2026, `docs/superpowers/specs/2026-11-29-studio-upload-design.md`):
   admin → Designs → Upload a design, review on the page server with any sample couple, publish. The server runs
   seven checks; speed, reduced motion and phone width come from the designer's own `pnpm check` (owner's
   choice). Test: `pnpm e2e:studio`. Phase C is complete.

Then the rest of `docs/phase-2-launch.md`, with **payments last** (owner, 30 Nov 2026: "Can we payment last
phase"). Phases are those of `docs/superpowers/plans/2026-11-27-launch-roadmap.md`:

1. Phase E · Guests and page features (2.7 groups, import and export, 2.8 colours,
   fonts and opening animation, 2.9 album options, password page and easy mode, 2.12 page stats, 2.13 many
   events per account). One page link for everyone: personal guest links (2.6) were built and then removed
   at the owner's request on 30 Nov 2026 ("just a normal link can share everyone").
   - ~~2.7 Groups, import and export~~ (done 30 Nov 2026, `docs/superpowers/specs/2026-11-30-guest-groups-import-export-design.md`):
     one group per guest (filter and remind by group); "Add many" from an Excel/CSV file or the phone's
     contacts (Android Chrome), read on the phone by `packages/sheets`, numbers cleaned to +91, nobody added
     twice; "Download": the guest list as Excel, and a headcount for the caterer (no names or numbers) sent on
     WhatsApp or saved as PDF from the print menu. Test: `pnpm e2e:import` (the messy 300-row file).
   - ~~2.13 Many events per account~~ (done 30 Nov 2026, `docs/superpowers/specs/2026-11-30-page-switcher-design.md`):
     with two or more pages, a pill above every screen on phones (the sidebar badge on computers) opens
     "Your pages" to switch; More has "Your pages" too. Test: `pnpm e2e:pages`.
   - Next: 2.9 album options, password page and easy mode.
2. Phase F · Sharing and team (2.10 own domain, 2.11 co-editors).
3. Phase G · Admin and website control (2.15, 2.16, 2.17 occasion and city pages, 2.18 data export and
   account deletion).
4. Phase D · Plans and payments (2.1–2.5), the last building phase. Until then the `beta_unlimited` switch
   keeps everything open. Features built before it (own domain, password page, co-editors, more live pages)
   are built without plan limits; Phase D adds every limit on the server in one place.
5. Phase H · Launch readiness (security review, legal, load test, full runs on staging, including paying).

Then `docs/phase-3-grow.md` and `docs/phase-4-scale.md`.

## Waiting on the owner

- Real plan prices (the website shows samples; a check stops sample prices reaching production).
- Licence for the phone photos used on the website.
- Razorpay KYC and GSTIN; lawyer review of the legal pages.
- The sign-up hand pattern choice (canvas board "Sign-up hand: pick a pattern").
- A staff account in admin for nihalshx@gmail.com.
- Merge to staging and production: the owner merges, after the whole product is complete.
- Upload the new designs to staging and production (deploys do not do it) and approve them in admin.

## Known small issues (left on purpose)

- The couple app's design picker draws every design's names in a serif font except the starter.
- After the event day, a cached page may say "Today is the day" for up to a day before "Thank you".
- Without JavaScript the countdown shows the days and 00 for hours, minutes and seconds.
- In the cover editor a half-typed year blocks Save until all four digits are in.
- The full couple-flow e2e takes about 13 minutes (it publishes the page in every design).
