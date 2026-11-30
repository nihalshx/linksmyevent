# Personal guest links (phase 2, task 2.6)

Date: 30 Nov 2026. Owner approved the plan in chat ("Next thing to complete", after the simpler plan).

## Why

Couples send each guest their own link instead of the one plain link. The guest feels personally invited
("Dear Anjali"), their reply form is ready, and the couple's guest list fills itself in: a reply from a
guest's own link always lands on that guest, with no phone-number matching and no "New from the page".

## Owner's decisions

- Every guest sees every function. No invite-only functions and no ticking functions per guest (owner,
  30 Nov 2026; now on the "do not build" list in `CLAUDE.md`).
- A guest's link: `https://<page>/?g=<token>` (e.g. `linksmyevent.com/priya-rahul?g=k3f9x2ab7qmd`).
- "Send invite on WhatsApp" and the WhatsApp reminders use the guest's own link.
- "Make a new link" stops an old link working. A link opened on many phones is marked "may have been
  forwarded"; only a count of phones is kept, never who.
- On their link the guest sees the same page as everyone, plus a greeting with their name in the design's
  own style near the top, and the reply form filled in. A guest who replied before sees their answers;
  saving changes that reply, never a second one.
- The plain link works exactly as today.
- Privacy: personal links are hidden from Google; the extra request returns only the guest's name and
  their earlier choices, never their phone number or message; nothing about guests is logged.
- Simple and Céleste get the greeting spot; the design rules say how new designs show it, and the checker
  tests it.

## Goals

1. Couples can copy or send each guest's own link from the guest sheet, and reminders carry it.
2. A guest's link greets them by name and fills in the reply form, including an earlier reply.
3. A reply sent from a guest's link updates that guest's reply and is linked to the guest.
4. The page stays one cached copy for everyone: personal links never add a page render.
5. Forwarded links can be spotted and replaced.

## Non-goals

- Invite-only functions, invites per function, "invite this group" (decided against).
- Groups, import and export (task 2.7, next).
- Remembering the guest when they later open the plain link (a shared phone would greet the wrong person).
- Tracking whether an invite was sent (reminders keep their "Reminded <date>").
- A `guest` Liquid variable (the page is shared; the greeting is filled in on the guest's phone). The
  phase-2 placeholder row in `docs/03-template-spec.md` is replaced.

## Anti-goals (a failure even if it works)

- A forwarded link showing the guest's phone number or message to someone else.
- Personal links making the page slower or splitting the edge cache per guest.
- A guest's name or token in our logs or in Sentry.
- One event's token opening another event's guest.

## Approaches considered

1. **Shared cached page + a small request for the guest (chosen).** The page HTML is the same for everyone;
   the page script reads `?g=`, asks `/_guest` for the name and earlier reply, and fills them in. No extra
   render, no cache split.
2. **Render a page per guest.** Puts the name in the HTML (no flash), but every guest's first open costs a
   render, the edge cache splits per guest, and big weddings risk the free plan's CPU limit.
3. **Names baked into the cached page for everyone.** Not possible without exposing every guest's name.

## Design

### Data

- `guests.token` already exists (unique). Every guest gets one: new guests when added; existing guests in
  the migration. Token: 12 characters, lowercase letters and digits (builder's call: unguessable at the
  rate limit, short enough for WhatsApp).
- New column `guests.link_devices`: JSON list of up to 10 short hashes of the phones that opened the link
  (each a SHA-256 of a random id the page keeps in the phone's storage plus the server's salt, cut to 16
  hex characters). A link is "may have been forwarded" when 4 or more phones opened it (builder's call: the
  guest, their family member and the couple checking it stay under the line).
- "Make a new link" sets a new token and empties `link_devices`.
- The reply schema (`RsvpSubmissionSchema`, `packages/content`) gets an optional `guestToken`.

### API (`workers/api`)

- `GET /v1/events/:id/guests`: each guest gains `link` (the page URL with `?g=<token>`) and `forwarded`
  (true at 4+ phones), plus `linkPhones` (the count). Viewers can read it.
- `POST /v1/events/:id/guests/:guestId/new-link` (editors): new token, devices cleared, returns the new
  `link`.
- `POST /v1/public/events/:eventId/guest` (public, reached only through the page server):
  body `{ token, device }`. Rate limited with `RSVP_LIMITER` (key `guest:<ip>:<event>`). Looks up the
  guest by event and token; records the device hash; answers `{ name, reply }` with `Cache-Control:
  no-store`. `reply` is `null` or `{ attending, guestCount, food, functions: [{ functionId, attending }] }`
  (the reply linked to the guest, or until linked the guest-list rule: an unlinked reply from the guest's
  phone). Never the phone, message or answers. An unknown token or another event's token: 404 with
  "This link has changed. Ask the couple for their new link." Only for live pages.
- `POST /v1/public/events/:eventId/rsvp` with a valid `guestToken`: the reply is linked to the guest and
  updates their existing reply (same lookup as above) instead of phone or name matching. An empty phone
  keeps the earlier reply's phone (or the guest's); an empty message keeps the earlier message. The Free
  reply limit treats it as an update when the guest already has a reply. An unknown token is ignored and
  the reply is saved as a plain one (it lands in "New from the page").

### Page server (`workers/render`)

- `POST /_guest`: passes `{ eventId, token, device }` to the API through the service binding (like
  `/_rsvp`), with `CF-Connecting-IP`; answers JSON with `no-store`.
- Event pages opened with `?g=` get the same cached copy (the cache key already ignores the query) plus
  `X-Robots-Tag: noindex, nofollow`. `Referrer-Policy: strict-origin-when-cross-origin` already keeps the
  token out of links to Google Maps and elsewhere.
- Demo pages (`/_demo`) and the app's preview ignore `?g=`.

### Page script (`workers/render/runtime/page.ts`)

- When the address has `g=` and the page is live (not preview or demo): get or make a random device id in
  `localStorage` (`lme-device`; a fresh one each time if storage is blocked), `POST /_guest`.
- On success: put the name into every `[data-lme-guest-name]`, show every `[data-lme-guest]` (remove
  `hidden`), fill each `form[data-rsvp]`: the name, "Are you coming?", the function checkboxes or the
  per-function Coming / Can't come radios, the number of people (select, input or stepper) and food; the
  button says "Update my reply" when there is an earlier reply. Every reply from the form sends
  `guestToken`.
- On failure (404, offline): the page stays the plain page; nothing is shown.
- A no-JavaScript form post from a personal link is saved as a plain reply (as today).

### Designs

- The greeting spot: an element with `data-lme-guest` and `hidden`, holding an element with
  `data-lme-guest-name`, near the top of the page, e.g.
  `<p class="greeting" data-lme-guest hidden>Dear <span data-lme-guest-name></span>,</p>`. Words and
  styling are the design's. The name is the guest's name as the couple typed it ("Anjali Nair",
  "Sharma family"), never cut to a first name.
- Simple: a line above the names on the cover. Céleste: a line above the cover kicker inside the frame, in
  the cover's own type (builder's call on size; it must not push the cover out of the frame with long names).
- Starter kit (`packages/template-kit/template`) is Simple, so new designs start with the spot. (The section
  family in `packages/template-kit/family/` has no cover: each design brings its own, so nothing changes there.)
- Checker check 1 also fails a design without a greeting spot (an element with `data-lme-guest` containing
  one with `data-lme-guest-name`, in the layout or any section). The designer's preview (`pnpm dev` in the
  kit) answers `/_guest` with a sample guest, so `&g=sampleguest` shows the greeting (sample tokens are 8+ letters like real ones).
- `docs/03-template-spec.md` documents the spot and drops the `guest` Liquid variable row.

### Couple app (`apps/app`, Guests)

- Guest sheet, for a guest already on the list, a "Their own link" block under the form:
  the link in small text, **Send invite on WhatsApp** (to their number if they have one, else the share
  picker), **Copy link**, and a quiet **Make a new link** with a confirm ("The old link will stop working.
  Send them the new one."). When forwarded: an amber note "This link was opened on <n> phones. It may have
  been forwarded. Make a new link if that's not right."
- Invite words (`lib/words.ts`): "Hi <first name>, <names> would love to have you with us. Here is your
  invitation, with all the details and a place to reply:\n<link>". Reminders keep their words but carry
  the guest's link.
- Guest list row: "· Link may have been forwarded" after the existing small line when forwarded.
- Home, Share and setup are unchanged (they share the plain link).

## Checks (done when)

- Two guests open their own links to the same page: each sees their own name and their own earlier reply;
  the page was rendered once (one cache entry).
- A reply from a guest's link updates the same reply (no second one) and shows on that guest in the
  couple's list; the couple's Home numbers count it once.
- The `/_guest` answer never contains a phone number or message; another event's token gets 404.
- "Make a new link": the old link shows the plain page, the new one greets the guest.
- Opening one link on 4 phones marks the guest "Link may have been forwarded".
- Simple and Céleste pass all ten checks; a design without the greeting spot fails check 1.
- Tests: Vitest in content, db, api, render and template-kit; a Playwright run `e2e/guest-links.mjs`
  (couple adds two guests, publishes, each guest opens their link, replies, changes it; the couple sees
  both linked; a new link stops the old one).

## Left to the builder

Exact token generator, CSS of the greeting in each design, the hash salt (reuse `IP_HASH_SALT`), whether
the device id is sent before or after first paint (after; the page must never wait for it), test names.
