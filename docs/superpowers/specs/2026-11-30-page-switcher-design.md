# Many pages in one account: the page switcher (phase 2, task 2.13)

Date: 30 Nov 2026. Owner approved the plan in chat ("Ok").

**Why.** A family often makes an engagement page and then a wedding page. "Make another page" already exists,
but there was no way back to the first page: the app opened the newest one.

**Decided with the owner.**
- The switcher appears only when the account has two or more pages; one-page accounts see no change.
- Phone: a pill naming the current page at the top of every main screen (Home, Guests, My page, Photos,
  Share, More), so guests and photos never go to the wrong page.
- Computer: the page badge in the left sidebar is the switcher.
- Both open "Your pages": each page with its name, occasion, date and status (Live, Draft, Offline,
  Memory page, Taken down), a tick on the current one, and "Make another page". Picking one switches the app
  to it, opens its Home and says "Now on <page title>"; the choice is remembered.
- More gets a "Your pages" row (two or more pages) next to "Make another page".
- Each page keeps its own guests, replies and photos (as today). The live-page limit per plan comes with
  payments (Phase D); the beta switch keeps it open.
- Not now: deleting a page (with account deletion, Phase G).

**Approaches.** (1) The pill rendered once by the app frame (`Shell`) above every screen, shown on phones
only (chosen: one place, every screen covered). (2) A pill added to each screen's header (six edits, easy to
miss one). (3) A switcher only on Home (cheapest, but the wrong-page mix-up stays).

**How.** `rememberEvent` becomes a tiny store (`useSyncExternalStore`) so the whole app re-renders on a
switch; `components/PageSwitcher.tsx` holds the pill, the sidebar button and the sheet; the event list
already returns each page's title, occasion, date and status (no API change).

**Check.** `e2e/page-switcher.mjs`: a couple makes a wedding page and an engagement page, adds a guest to
the engagement, switches to the wedding (the guest is not there) and back (it is), on a phone and through
the sidebar on a computer; one-page accounts show no pill.
