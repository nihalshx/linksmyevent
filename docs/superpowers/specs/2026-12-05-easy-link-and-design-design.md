# Easy link and design changes (short design)

Owner suggestion, 5 Dec 2026: couples see their link in the account but don't know how to change it, or how
to switch to another design. Make both obvious and safe. Owner's choice: **preview first**, then the rest is
Claude's call ("go ahead with your picks").

## Why

Couples are often first-time, non-technical users. Today:

- The link card on Home shows the link, but changing it lives in More → Change my link name, which few find.
- Changing the design lives in My page → Change design. Tapping a design changes it at once, with no look at
  the real page first. A live page then needs a second step ("Publish changes") that many miss.
- Changing the link of a live page breaks the old link, so every printed card and forwarded WhatsApp message
  stops working.

## Goals

1. Home's link card says which design the page wears and offers **Change design** and **Change link** right
   there (editors only).
2. **Preview first.** Tapping a design shows the couple's own page in that design (phone or computer), with
   its colour choices. **Use this design** makes it theirs in one step: on a live page it saves and publishes
   (guests see it within a minute); on a page not live yet it saves.
3. **The old link keeps working.** After a link change, the old link takes guests to the new one for as long
   as the page exists. Nobody else can take the old name. The couple can switch back to it.

## Non-goals

- No new screens: Change link reuses More → Change my link name; Change design reuses My page's sheet.
- No change to plan locks: a locked premium design can be previewed, but shows the Plus notice instead of
  "Use this design". Limits stay on the server.

## Approaches considered (old links)

1. **Remember old names in D1 and keep their KV key** (picked). The page server already maps
   `slug:<name>` → page; when the name asked for is not the page's current name, it answers 301 to the new
   address. Small, no new lookup on the hot path.
2. Redirect entries in KV only: no way to stop someone else taking the name (availability is checked in D1).
3. Warn only (today): breaks printed cards. Rejected.

## Decisions (Claude's calls)

- Table `old_links` (slug primary key, event id with cascade delete, created at). An old name is recorded only
  when the page has been live at some point (`published_at` set); a page that was never live has no guests
  holding the old link.
- At most **3** old names per page; the oldest is dropped (row and KV key) when a fourth is added. This stops
  one page from holding many names.
- `isSlugAvailable(db, slug, eventId?)` also checks old names; a page's own old names count as available to
  it. Switching back removes that name from the old list.
- KV `slug:<old>` stays pointing at the page. Unpublishing or a plan ending keeps it (the page answers 404
  until it is live again, then the old link works again). Deleting the account removes the keys.
- Page server: when the asked name differs from `snapshot.slug`, answer **301** to the page's address with
  the same query, `Cache-Control: public, max-age=300` (short, so switching back never traps a browser in a
  loop). Custom domains are untouched. A taken-down page still answers 410 on every name.
- Use this design on a live page calls publish after saving. If publishing fails (e.g. a missing function
  date), the design is saved and the error toast says why; the usual "Publish changes" card stays. When the
  page has other unsaved changes, a line says they go live too. Our team's builder (Built for you) only saves.
- Wording: the link screen says "Your old link will still bring guests to your page."
