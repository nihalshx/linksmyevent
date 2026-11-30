# Part 1 · One website: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The couple's account lives on the website at `linksmyevent.com/account`, with the website's header,
tabs and footer. `app.linksmyevent.com` only redirects there. The name next to the logo is the drawn Fraunces
wordmark.

**Architecture:** The React account app (`apps/app`) is built for the base path `/account/`, with React Router
basename `/account`. It stays its own Worker (`lme-app`, assets only, no public route). The site's Worker
(`apps/site/worker`) forwards every `/account` request to it through a service binding `APP`, the same way it
already forwards event pages to `RENDER`. The old app hosts move to the site's Worker, which answers them with
redirects. The API treats the website's origin as the account's origin.

**Tech Stack:** Vite + React Router 8, Cloudflare Workers (static assets, service bindings), Hono API,
Better Auth, Astro site, Vitest, Playwright e2e scripts (`e2e/*.mjs`).

**Spec:** `docs/superpowers/plans/2026-11-30-build-roadmap.md` (Part 1 and "What the owner decided"), plus the
canvas boards AppHome, AppHomeDesk, AccountMenu and LogoOptions at
https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP.

## Global Constraints

- Account address: `https://linksmyevent.com/account` (staging `https://staging.linksmyevent.com/account`,
  dev `http://localhost:5173/account`). Vite `base: '/account/'`, router `basename: '/account'`.
- Screens keep their paths inside the account: `/account`, `/account/guests`, `/account/page`,
  `/account/photos`, `/account/share`, `/account/more`, `/account/setup/*`, `/account/signin`,
  `/account/signin/code`, `/account/signup`.
- `app.linksmyevent.com/<path>?<query>` → 301 to `https://linksmyevent.com/account/<path>?<query>`. The same
  for `app.staging.linksmyevent.com` → `staging.linksmyevent.com`. Website `/signin` and `/signup` → 302 to
  `/account/signin` and `/account/signup`, with the query kept.
- Event page addresses do not change.
- Tabs, in this order and these words: Home, Guests, My page, Photos, Share, More. Phone menu words come
  from the AccountMenu board: "Your account", Home, Guests, My page, Photos, Share, "Page settings", "Your
  pages and more", "Linksmyevent", Designs, Pricing, Help, "Sign out".
- Computer layout starts at 1024 px (the app's existing breakpoint). Design at 375–390 px first; touch
  targets at least 44 px; real `<a>` and `<button>`; no horizontal page scroll.
- Wordmark: "links*my*event", Fraunces 600, letter-spacing −0.02em. Light: `#5A2A10` with "my" italic
  `#E04500`. Dark: `#FFFFFF` with "my" `#FFC58F`. Shipped as SVG paths; no page loads Fraunces.
- Security: event pages by path share the account's origin from now on. The event page CSP must keep
  `script-src` free of `'unsafe-inline'` and `'unsafe-eval'` (a test pins it). Reviewed again in Part 10.
- No guest names or phone numbers in logs. The account stays `noindex`, and robots.txt disallows `/account`.

## Review Focus

1. **Old links**: `app.linksmyevent.com/guests?remind=1` from an old email or a bookmark must land on
   `/account/guests?remind=1` with the query kept (Task 3 test).
2. **Return after sign-in**: a signed-out visitor who opens `/account/guests` must come back to
   `/account/guests` after Google or email sign-in, not to `/guests`, which is the site's 404 (Task 2:
   callback URL; Task 6: e2e).
3. **Refreshing a deep link**: reloading `/account/page/functions` must return the app, not the site's 404
   (Task 3: any `/account/*` path is forwarded; Task 2: `dist/index.html` exists for the fallback).
4. **Narrow phones**: at 375 px the six tabs scroll sideways inside their strip; the page itself never
   scrolls sideways (Task 6 e2e).
5. **Paths taken by pages**: no new page can take a planned website path such as `make` or `reviews`
   (Task 1 test). Existing pages with such a slug are listed before deploying (Task 8 docs).

---

### Task 1: Reserve every planned website path

**Files:**
- Modify: `packages/content/src/reserved.ts` (the "marketing site routes" block)
- Test: `packages/content/test/slug.test.ts`

**Interfaces:**
- Consumes: `checkSlug(input: string): SlugCheck` (existing).
- Produces: nothing new; later parts rely on these paths being reserved.

- [ ] **Step 1: Write the failing test** in `slug.test.ts`:

```ts
it.each(['make', 'try', 'reviews', 'our-story', 'story', 'invitation-guide', 'guide', 'ideas',
  'celebrations', 'designs', 'compare', 'offer', 'offers', 'menu'])('reserves the website path %s', (s) => {
  expect(checkSlug(s)).toMatchObject({ ok: false, reason: 'reserved' })
})
```

- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/content test -- slug`. Expected: FAIL for the words that are
  not reserved yet.
- [ ] **Step 3: Add the missing words** to `RESERVED_SLUGS` under a comment `// planned website pages (build
  roadmap, 30 Nov 2026)`. Words shorter than `SLUG_MIN` are refused as too short, so the test must still say
  `reserved` for each word; if one is shorter, drop it from the test.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(content): reserve the website's planned paths`.

### Task 2: Build the account for `/account`

**Files:**
- Modify: `apps/app/vite.config.ts`, `apps/app/src/main.tsx`, `apps/app/src/lib/site.ts`,
  `apps/app/src/routes/SignIn.tsx`, `apps/app/src/components/SignInArt.tsx`,
  `apps/app/src/routes/setup/Setup.tsx`, `apps/app/package.json`
- Create: `apps/app/scripts/finish-build.mjs` (replaces `scripts/headers.mjs`), `apps/app/scripts/check-dist.mjs`,
  `e2e/lib/urls.mjs`
- Modify: `apps/site/src/content/site.ts` (`brand.appUrl`), `apps/site/src/content/site.test.ts`, and every
  `e2e/*.mjs` that defines `APP`

**Interfaces:**
- Produces: in `apps/app/src/lib/site.ts`
  - `asset(path: string): string`: a public file's URL under the base (`asset('signin/phones.webp')` →
    `/account/signin/phones.webp`).
  - `accountUrl(path: string): string`: the absolute URL of an account screen
    (`location.origin + '/account' + path`).
- Produces: `e2e/lib/urls.mjs` exports `APP` (`process.env.APP_URL ?? 'http://localhost:5173/account'`).

- [ ] **Step 1: Write the failing check** `apps/app/scripts/check-dist.mjs`. It exits 1 with a plain message
  unless all of these hold after a build:
  - `dist/account/index.html` and `dist/index.html` exist, with the same content (the root copy is what the
    assets server's single-page fallback returns);
  - every `src="/…"` and `href="/…"` in that HTML starts with `/account/`;
  - no file in `dist/account/assets/` contains the strings `"/signin/`, `"/brand/` or `"/fonts/` (public files
    linked from the root);
  - `dist/_headers` has the rules `/account/assets/*` and `/account/fonts/*`.
  Add `"check:dist": "node scripts/check-dist.mjs"` to `package.json`.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/app build && pnpm --filter @linksmyevent/app check:dist`.
  Expected: FAIL (`dist/account/index.html` is missing).
- [ ] **Step 3: Implement.**
  - `vite.config.ts`: `base: '/account/'`, `build.outDir: 'dist/account'`, `build.emptyOutDir: true`.
  - `scripts/finish-build.mjs <target>`: everything `headers.mjs` did, with its rule paths under `/account/`.
    It also copies `dist/account/index.html` to `dist/index.html`. Delete `headers.mjs`. The `build`,
    `deploy:staging` and `deploy:production` scripts start with `rm -rf dist`, then call `finish-build.mjs`,
    then `check:dist`.
  - `main.tsx`: `createBrowserRouter(routes, { basename: '/account' })`. Internal links stay as they are.
  - `asset()` and `accountUrl()` in `lib/site.ts`. `SignInArt.tsx` and `Setup.tsx` use `asset()` for
    `signin/…` and `brand/…`. In `SignIn.tsx`, `callbackURL` becomes `accountUrl(next)` and
    `errorCallbackURL` becomes `accountUrl('/signin?error=google')`.
  - Site: `brand.appUrl` becomes `'/account'`. `site.test.ts` expects `useItUrl(templateById('celeste'))` to be
    `/account/signup?design=celeste`.
  - e2e: each script imports `APP` from `e2e/lib/urls.mjs` instead of defining it.
- [ ] **Step 4: Run** the build and check again, then `pnpm --filter @linksmyevent/site test`. Expected: PASS.
  Then `pnpm e2e:stack node e2e/signup-link.mjs`. Expected: PASS (it signs up through `/account/signup`).
- [ ] **Step 5: Commit** `feat(app): serve the account at /account`.

### Task 3: The site's Worker forwards the account and redirects old addresses

**Files:**
- Create: `apps/site/worker/route.ts`, `apps/site/worker/route.test.ts`
- Modify: `apps/site/worker/index.ts`, `apps/site/wrangler.toml`, `apps/app/wrangler.toml`,
  `apps/site/src/pages/robots.txt.ts`

**Interfaces:**
- Produces: `routeRequest(url: URL): Route` in `route.ts`, where
  `Route = { kind: 'redirect'; to: string; status: 301 | 302 } | { kind: 'account' } | { kind: 'event' } | { kind: 'notFound' }`.
  `index.ts` only maps each kind: `account` → `env.APP.fetch(request)`, `event` → `env.RENDER.fetch(request)`,
  `notFound` → the site's 404 page with status 404.

- [ ] **Step 1: Write the failing tests** in `route.test.ts`, one `it` per row:

```ts
const r = (u: string) => routeRequest(new URL(u))
// old app hosts: same screen under /account, query kept
expect(r('https://app.linksmyevent.com/')).toEqual({ kind: 'redirect', status: 301, to: 'https://linksmyevent.com/account' })
expect(r('https://app.linksmyevent.com/guests?remind=1')).toEqual({ kind: 'redirect', status: 301, to: 'https://linksmyevent.com/account/guests?remind=1' })
expect(r('https://app.staging.linksmyevent.com/signin/code?email=a%40b.in')).toEqual({ kind: 'redirect', status: 301, to: 'https://staging.linksmyevent.com/account/signin/code?email=a%40b.in' })
// website sign-in words
expect(r('https://linksmyevent.com/signup?design=celeste')).toEqual({ kind: 'redirect', status: 302, to: 'https://linksmyevent.com/account/signup?design=celeste' })
expect(r('https://linksmyevent.com/signin')).toEqual({ kind: 'redirect', status: 302, to: 'https://linksmyevent.com/account/signin' })
// the account, deep links and its files
for (const p of ['/account', '/account/', '/account/page/functions', '/account/assets/index-a1.js'])
  expect(r(`https://linksmyevent.com${p}`)).toEqual({ kind: 'account' })
// unchanged behaviour
expect(r('https://www.linksmyevent.com/pricing')).toEqual({ kind: 'redirect', status: 301, to: 'https://linksmyevent.com/pricing' })
expect(r('https://linksmyevent.com/priya-rahul')).toEqual({ kind: 'event' })
expect(r('https://linksmyevent.com/Priya-Rahul')).toEqual({ kind: 'redirect', status: 301, to: 'https://linksmyevent.com/priya-rahul' })
expect(r('https://linksmyevent.com/_rsvp')).toEqual({ kind: 'event' })
expect(r('https://linksmyevent.com/accounts-team')).toEqual({ kind: 'event' })
expect(r('https://linksmyevent.com/pricing-old')).toEqual({ kind: 'event' })
expect(r('https://linksmyevent.com/wp-admin.php')).toEqual({ kind: 'notFound' })
```

- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/site test -- route`. Expected: FAIL (`route.ts` does not exist).
- [ ] **Step 3: Implement** `routeRequest`. Check in this order: `www.` → apex; host starting `app.` → the host
  without `app.`, plus `/account` and the path (`/` becomes nothing), plus the search; first segment `account`
  → `account`; `signin` or `signup` → 302; event page paths (`EVENT_PAGE_PATHS`, moved here) → `event`; a valid
  slug → lower-case redirect or `event`; otherwise `notFound`. `index.ts` keeps the comments and uses the route.
  - `apps/site/wrangler.toml`: add an `APP` service binding for each environment (`lme-app-dev`,
    `lme-app-staging`, `lme-app`). Add custom domains `app.staging.linksmyevent.com` (staging) and
    `app.linksmyevent.com` (production).
  - `apps/app/wrangler.toml`: remove both `routes`, set `workers_dev = false` in staging and production, and
    rewrite the header comment (assets only, reached through the site's `APP` binding).
  - `robots.txt.ts`: add `Disallow: /account`.
- [ ] **Step 4: Run** the same command and `pnpm --filter @linksmyevent/site typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(site): serve the account at /account and redirect the old app address`.

### Task 4: The API, sign-in, previews and emails use the website's address

**Files:**
- Modify: `workers/api/wrangler.toml` (`APP_ORIGIN` for staging and production), `workers/api/src/env.ts`
  (comment), `workers/api/src/routes/events.ts:358`, `packages/renderer/src/security.ts:23`
- Test: `workers/api/test/page-live-email.test.ts`, `packages/renderer/test/render.test.ts`,
  `workers/api/test/app.test.ts`

**Interfaces:**
- Produces: `accountLink(env: Pick<Env, 'APP_ORIGIN'>, path?: string): string` in `workers/api/src/email.ts`
  (`${APP_ORIGIN}/account${path ?? ''}`). Every email that links into the account uses it.

- [ ] **Step 1: Write the failing tests.**
  - `page-live-email.test.ts`: with `APP_ORIGIN: 'https://linksmyevent.com'`, the email links to
    `https://linksmyevent.com/account`.
  - `render.test.ts`: the event page CSP's `frame-ancestors` contains `https://linksmyevent.com` and
    `https://staging.linksmyevent.com`, and no `app.` host. Its `script-src` contains neither `'unsafe-inline'`
    nor `'unsafe-eval'`.
  - `app.test.ts`: with `APP_ORIGIN: 'https://linksmyevent.com'`, a signed-in write from origin
    `https://linksmyevent.com` passes the origin check (any answer but 403 `bad_origin`). The same write from
    `https://app.linksmyevent.com` gets 403 `bad_origin`.
  - A test in `app.test.ts` reads `workers/api/wrangler.toml` as text and asserts the staging `APP_ORIGIN` is
    `https://staging.linksmyevent.com` and production's is `https://linksmyevent.com`.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/api test` and `pnpm --filter @linksmyevent/renderer test`.
  Expected: FAIL on the new cases.
- [ ] **Step 3: Implement**: the two `APP_ORIGIN` values, `accountLink`, its use in `events.ts`, and the
  `frame-ancestors` list (`'self'`, the two website origins, `http://localhost:5173`, and the admin origins).
  Dev `APP_ORIGIN` stays `http://localhost:5173`.
- [ ] **Step 4: Run** both test commands. Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): the account's origin is the website`.

### Task 5: The drawn wordmark

**Files:**
- Create: `scripts/make-wordmark.mjs`, `packages/ui/src/brand/wordmark.ts` (generated, committed),
  `packages/ui/test/logo.test.ts`
- Modify: `packages/ui/src/Logo.tsx`, `packages/ui/package.json` (export `"./brand/wordmark"`), root
  `package.json` (devDependencies `opentype.js` and `@fontsource/fraunces`, script `"wordmark"`),
  `apps/site/src/components/Logo.astro`, `apps/site/src/components/Header.astro`,
  `apps/site/src/components/Footer.astro`, `apps/site/scripts/check-ui.mjs`

**Interfaces:**
- Produces: `WORDMARK: { viewBox: string; aspect: number; links: string; my: string; event: string }` (path
  data drawn at a 100-unit font size; `aspect` = width ÷ height).
- Produces: `Logo({ size, label, wordmark = false, tone = 'light' }: { size?: number; label?: string;
  wordmark?: boolean; tone?: 'light' | 'dark' })`. With `wordmark`, the name is drawn at 0.6 × `size` high
  beside the mark, with an 8 px gap. Both are one image named by `label` (default `"Linksmyevent"`).
- Produces: `Logo.astro` gains the same `wordmark` and `tone` props.

- [ ] **Step 1: Write the failing test** `logo.test.ts` (Node, `react-dom/server`):

```ts
const html = renderToStaticMarkup(<Logo wordmark />)
expect(html).toContain('role="img"')
expect(html).toContain('aria-label="Linksmyevent"')
expect(html.match(/<path[^>]+data-part="(links|my|event)"/g)).toHaveLength(3)
expect(html).toMatch(/data-part="links"[^>]*fill="#5A2A10"|fill="#5A2A10"[^>]*data-part="links"/)
expect(html).toMatch(/data-part="my"[^>]*fill="#E04500"|fill="#E04500"[^>]*data-part="my"/)
const dark = renderToStaticMarkup(<Logo wordmark tone="dark" />)
expect(dark).toContain('#FFFFFF'); expect(dark).toContain('#FFC58F')
for (const k of ['links', 'my', 'event'] as const) expect(WORDMARK[k]).toMatch(/^M/)
```

- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/ui test -- logo`. Expected: FAIL (`brand/wordmark` is missing).
- [ ] **Step 3: Implement.** `make-wordmark.mjs` loads `@fontsource/fraunces` `latin-600-normal.woff` and
  `latin-600-italic.woff` with opentype.js. It lays out "links" (normal), "my" (italic) and "event" (normal) at
  size 100 with kerning and −2 units of letter spacing, and writes `wordmark.ts` with coordinates rounded to one
  decimal. Run it with `pnpm wordmark`.
  - In `Logo.tsx`, the paths carry `data-part`. The wrapper `<span>` has `role="img"` and the label, and both
    SVGs are `aria-hidden`.
  - Site: the header and the footer use the wordmark (footer tone to match its background).
  - `check-ui.mjs` fails if the built home page's header lacks `data-part="my"`, or if any built file requests
    a Fraunces font.
- [ ] **Step 4: Run** the ui test, `pnpm --filter @linksmyevent/site build`, and the site's `check-ui`.
  Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): the drawn Fraunces wordmark in the site`.

### Task 6: The account with the website's header, tabs and footer

**Files:**
- Create in `apps/app/src/components/`: `SiteHeader.tsx`, `AccountTabs.tsx`, `EventBar.tsx`, `AccountMenu.tsx`,
  `SiteFooter.tsx`; `apps/app/src/lib/auth.ts` (`useSignOut`); `e2e/account-shell.mjs`; `e2e/lib/couple.mjs`
- Modify: `apps/app/src/components/Shell.tsx`, `apps/app/src/routes/More.tsx` (uses `useSignOut`),
  `apps/app/src/styles/app.css` (remove `.sidebar`, `.side-*`, `.tabbar`, `.tab`; add the new pieces),
  `e2e/couple-flow.mjs`, `e2e/page-switcher.mjs`, `e2e/guest-import.mjs`, root `package.json`
  (`"e2e:account": "node e2e/with-stack.mjs node e2e/account-shell.mjs"`)

**Interfaces:**
- Consumes: `Logo` with `wordmark` (Task 5), `SITE_URL`, `useMe`, `useEvent`, `useManyPages`, `PagePill`,
  `PagesSheet`, `EventBadge`, `Sheet` (from `@linksmyevent/ui`).
- Produces: `useSignOut(): () => Promise<void>` (signs out, clears the query cache, goes to `/signin`).
- Produces: `e2e/lib/couple.mjs` exports `signIn(page, email, logPath)` and
  `makePage(page, occasion, names, date, fnName)`, moved out of `page-switcher.mjs` unchanged.

Layout, from top to bottom (boards AppHome, AppHomeDesk, AccountMenu):
- `SiteHeader`, a `<header class="site-header">` pill. It holds the logo with the wordmark, linking to
  `SITE_URL + '/'` (label "Linksmyevent home"). On computers there is also `<nav aria-label="Website">` with
  Designs (`/templates`), Pricing (`/pricing`) and Help (`/contact`) on the website. A round avatar link to `/more`
  (label "Your account") shows the first letter of the name, or of the email. On phones there is also a
  `<button aria-label="Open menu">` that opens `AccountMenu`.
- `PagePill` (phones, when there are several pages), as today.
- `AccountTabs`, a `<nav aria-label="Your account">` with six `NavLink` pills: Home (`/`, `end`), Guests, My page
  (`/page`), Photos, Share, More. On phones it scrolls sideways inside itself; the current tab is ink.
- `EventBar` (computers only): `EventBadge`, or the existing "Switch page: …" button when there are several
  pages, plus "View my page" (the live link, new tab; it reads "Preview my page" and goes to `/page` while the
  page is not live).
- The screen (`<Outlet key={id} />`), then `SiteFooter`: Designs, Pricing, Help, Privacy, Terms and
  "© <year> Linksmyevent".
- `AccountMenu` is a `Sheet`: "Your account" and the page title, then links Home, Guests, My page, Photos, Share,
  "Page settings" (to `/more` until Part 5), "Your pages and more" (`/more`), a "Linksmyevent" group (Designs,
  Pricing, Help), and a "Sign out" button. Choosing a link closes it.
- Header, tabs, event bar and footer get `no-print`.

- [ ] **Step 1: Write the failing e2e** `e2e/account-shell.mjs` (style of `page-switcher.mjs`: a fresh email,
  `signIn`, `makePage('Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')`). Then:
  - **Phone 390×844**, `goto(APP)`:
    - `header.site-header` is visible, and the link "Linksmyevent home" contains an `svg`.
    - The "Your account" navigation's link names are exactly `Home, Guests, My page, Photos, Share, More`, and
      Home has `aria-current="page"`.
    - `nav.tabbar` and `aside.sidebar` are absent.
    - `document.documentElement.scrollWidth <= 390`.
    - Clicking Guests reaches `/account/guests` and shows the Guests heading.
    - "Open menu" opens a dialog with a "Sign out" button, and its Designs link ends in `/templates`; Escape
      closes it.
    - The footer has a Privacy link.
  - **Phone 375×812**: `scrollWidth <= 375` on `/account`.
  - **Computer 1280×800**:
    - The "Website" navigation shows Designs, Pricing and Help.
    - "View my page" has `target="_blank"` and points at the live link.
    - The tabs are visible, and there is no sidebar.
  - **Return after sign-in**: in a new context, open `${APP}/guests`; after email sign-in, the URL is
    `/account/guests`.
- [ ] **Step 2: Run** `pnpm e2e:account`. Expected: FAIL (`header.site-header` not found).
- [ ] **Step 3: Implement** the components and the new `Shell`. Move `signIn` and `makePage` to
  `e2e/lib/couple.mjs`. Update the old e2e checks:
  - `couple-flow.mjs`: the phone and computer shell checks assert the new header and tabs, and no
    sidebar or tab bar. `.tab:has-text("X")` becomes
    `getByRole('navigation', { name: 'Your account' }).getByRole('link', { name: 'X' })`.
  - `page-switcher.mjs`: the step is renamed "on a computer the event bar opens Your pages".
  - `guest-import.mjs`: the print check asserts the header and tabs don't print.
- [ ] **Step 4: Run** `pnpm e2e:account`, `pnpm e2e:pages`, `pnpm e2e:import` and `pnpm e2e`. Expected: PASS.
  Also run `pnpm --filter @linksmyevent/app typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(app): the account wears the website's header, tabs and footer`.

### Task 7: Remove what is left of the Business plan

**Files:**
- Modify: `workers/api/src/routes/events.ts:53`, `packages/renderer/src/publish.ts:15`,
  `packages/db/src/schema.ts:117` (`kind` enum `['personal']`), `apps/site/src/content/site.ts` (the `business`
  plan; the Plus copy "(Plus or Pro)"), `apps/site/src/components/home/Plans.astro` (the `/contact` branch and
  `.cta-business`), `apps/site/src/content/templates.ts:31` (comment)
- Test: `apps/site/src/content/site.test.ts`, plus a case in `workers/api/test/couple-app.test.ts`

- [ ] **Step 1: Write the failing tests.** `site.test.ts` expects plan ids `['free', 'plus', 'pro']`.
  `couple-app.test.ts` asserts the live page limit table has exactly the keys `free`, `plus` and `pro`. To make
  this testable, export `LIVE_EVENT_LIMIT` from `events.ts`.
- [ ] **Step 2: Run** the site and API tests. Expected: FAIL.
- [ ] **Step 3: Remove** each remnant listed above. Run `grep -rni business apps workers packages --include=*.ts
  --include=*.tsx --include=*.astro`. Expected: no product matches (comments in docs are fine).
- [ ] **Step 4: Run** `pnpm -r typecheck` and `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit** `chore: remove the Business plan's leftovers`.

### Task 8: Docs and the full check

**Files:**
- Modify: `docs/01-architecture.md` (Domains table: `linksmyevent.com/account` served by `apps/app` through the
  site's `APP` binding; `app.` only redirects; a note that event pages by path share the account's origin and
  the CSP that protects it; the couple app section), `CLAUDE.md` (layout line for `apps/app`; "Couple app on
  phone: bottom tab bar…" becomes the website header with the six tabs under it, on phones and computers),
  `docs/04-design-system.md` (app-only pieces), `docs/07-launch.md` (deploy notes, below), `docs/status.md`
  (Part 1 done; Part 2 next)
- `docs/07-launch.md` deploy notes:
  - The app deploys before the site; this order is already in `deploy.yml`.
  - If the site's deploy says `app.` is still attached to `lme-app`, detach it in the dashboard (Workers →
    lme-app → Domains), then re-run.
  - Before the first deploy, list live pages whose slug is newly reserved:
    `wrangler d1 execute <db> --env production --remote --command "SELECT slug FROM events WHERE slug IN
    ('make','try','reviews','our-story','story','invitation-guide','guide','ideas','celebrations','designs','compare','offer','offers','menu')"`.
    Expected: no rows. Any row is a decision for the owner.

- [ ] **Step 1: Run the full check**: `pnpm -r typecheck`, `pnpm lint`, `pnpm test`, `pnpm e2e`, `pnpm e2e:pages`,
  `pnpm e2e:signup`, `pnpm e2e:plus`, `pnpm e2e:import`, `pnpm e2e:account`, then the site's build with
  `check-ui`. Expected: all PASS. Write any failure into the ledger and fix it before going on.
- [ ] **Step 2: Compare** the account at 390 px and 1280 px with AppHome, AppHomeDesk and AccountMenu
  (screenshots at device scale 1, for checking only). Fix differences in spacing, order or words.
- [ ] **Step 3: Commit** `docs: the account lives on the website` and push to `claude/hopeful-maxwell-5yiqh4`.
