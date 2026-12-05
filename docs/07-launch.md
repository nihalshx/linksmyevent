# 07 · Launch checklist (phase 1, task 1.25)

Work through this in order: staging first, then production. Each step says where to do it. Steps marked **(owner)** need your accounts; the rest are commands in this repo. `pnpm preflight staging` (or `production`) tells you what is still missing.

## Go-live day: everything in one order (Phase F, 5 Dec 2026)

Production last went out on 27 Nov 2026 (`v1.0.0`) and has shown the coming-soon page since 2 Dec. Everything
built since then waits on `main`. This list gathers sections A–O below into one order. The letter after each
step points to the details. Nothing here starts until the owner says **"go live"**.

**What the read-only check of production found (5 Dec 2026):**

- `pnpm preflight production` says ready. Its warnings:
  - no Google sign-in keys;
  - no Razorpay keys;
  - no monthly plan ids;
  - no `CF_ANALYTICS_TOKEN` (visit counts);
  - no `CF_SAAS_TOKEN` (own domains).
  Staging is missing the same two Cloudflare tokens, so visit counts and own domains are off there too.
- The production database is 23 updates behind (migrations `0004` to `0026`). The deploy applies them by itself.
- The queue `lme-exports` doesn't exist yet. The deploy creates it, as it did on staging.
- Cloudflare for SaaS isn't set up yet: no `pages` record, no fallback origin (H).
- `app.linksmyevent.com` is still attached to the old `lme-app` Worker (E2).
- The coming-soon Worker holds `linksmyevent.com`, `www` and `app.`.
- What production's database holds (pages, designs, switches, staff) wasn't read. Claude's read of it was
  blocked; it is read once "go live" is given (step 9).

### Before the day (owner; any order, staging first where it applies)

1. **Legal pages:** read the drafts with a lawyer and give the real refund rules (N1;
   `docs/legal-review.md` lists every point). Razorpay asks for the refund page before it allows live payments.
2. **Razorpay:**
   - Finish KYC on Linksmyevent's own account (not the homenhue.com one).
   - Then, in **Live** mode, put the keys in as secrets (N3).
   - Make the two monthly plans (N4).
   - Add the webhook with all nine events, `subscription.authenticated` included (N6).
   - Payments can also start a few days after launch: until then the switch `payments_on` stays off and
     everything is free.
3. **Cloudflare Workers Paid ($5 a month):** Cloudflare → Workers & Pages → Plans. "Download everything" and the
   photo ZIP need it, and a busy wedding page can pass the free plan's 100,000 reads a day (A4, J2).
4. **Resend plan:** sign-in codes, reply summaries and receipts share one daily limit. The free plan's 100 a day
   is too few once couples arrive (M3). Resend → Settings → Billing.
5. **Two Cloudflare tokens** (each takes two minutes; do staging and production in the same sitting):
   - **Visit counts:** Cloudflare → My Profile → API Tokens → Create Token → Create Custom Token.
     - Name it `linksmyevent-analytics`.
     - Permission: Account → Account Analytics → Read, this account only.
     - Continue → Create, and copy it.
     - Workers & Pages → `lme-api-staging` → Settings → Variables and Secrets → Add.
     - Type **Secret**, name `CF_ANALYTICS_TOKEN`, paste, Deploy.
     - Do the same on `lme-api`. (G2)
   - **Own domains:** the same steps.
     - Name it `linksmyevent-domains`.
     - Permission: Zone → SSL and Certificates → Edit, zone linksmyevent.com only.
     - Save it as `CF_SAAS_TOKEN` on both API Workers. (H4)
6. **Cloudflare for SaaS** (own domains), all in the dashboard → linksmyevent.com (H1–H2):
   - SSL/TLS → Custom Hostnames → Enable.
   - DNS → Add record → Type AAAA, Name `pages`, IPv6 `100::`, Proxied → Save.
   - Custom Hostnames → Fallback Origin → `pages.linksmyevent.com` → Add. Wait for **Active**.
7. **Google sign-in** (optional; the email code works without it) (A1):
   - Google Cloud → APIs & Services → Credentials → Create OAuth client (Web).
   - Redirect URIs: `https://api.linksmyevent.com/v1/auth/callback/google` and
     `https://api.staging.linksmyevent.com/v1/auth/callback/google`.
   - Save the id and secret as the Secrets `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on both API Workers.
8. Say **"go live"** to Claude.

### On the day, in this order

9. **Claude:** read production's database (read only):
   - the counts of accounts and live pages;
   - which designs and switches are there;
   - who is staff;
   - whether any live page uses a link name the website now needs (E3).
   Anything surprising goes to the owner before step 10.
10. **Claude:**
    - Run `pnpm preflight production` with the keys' public halves.
    - Check that the last staging deploy on `main` is green.
11. **Owner:** make the release. GitHub → Releases → Draft a new release → tag `v1.1.0` (new tag, target `main`)
    → Publish release. The Deploy workflow:
    - applies the 23 database updates;
    - creates the exports queue;
    - deploys every Worker.
    The coming-soon page stays in front of the website while this runs, so nobody sees a half-done site.
    If the deploy stops at the queue step, the `github-deploy` token needs Queues → Edit (J1).
12. **Claude:**
    - Upload Simple (id `starter`, 1.2.0), Céleste (1.2.0) and Rosé Swan (`rose-swan`, 1.0.0, premium) to
      production (`pnpm template:upload … --env production`) and publish them in admin → Designs, as on staging.
    - Retire Royal (admin → Designs) if step 9 found no page using it. If one does, ask the owner first.
    - Check api., admin. and an event page answer (K2).
13. **Owner:** take the coming-soon page down.
    - Cloudflare → linksmyevent.com → Workers Routes.
    - Delete the routes of `lme-coming-soon` (root, `www`, `app.`).
    - Then **Add route** `linksmyevent.com/*` with Worker **None** (H3).
    The real website answers at once.
14. **Owner:** retire the old app address (E2).
    - Workers & Pages → `lme-app` → Settings → Domains & Routes → remove `app.linksmyevent.com`.
    - Then Rules → Redirect Rules → Create: when the hostname equals `app.linksmyevent.com`, redirect (301) to
      `https://linksmyevent.com/account`.
    This catches anyone with the old address.
15. **Owner, in admin (production):**
    - Switches: `beta_unlimited` **off** (otherwise nobody needs a plan); `payments_on` **on** only when step 2
      is done (N7).
    - Staff: add nihalshx@gmail.com, and support or finance people if any.
    - Website: publish the words once, check reviews and numbers are real (I2).
16. **Claude:** check it like a guest and like a couple, on a phone, the same way as staging:
    - home, pricing and an Ideas page;
    - sign in and make a page;
    - go live;
    - a guest reply;
    - the old link forwarding after a link change;
    - Lighthouse on the home page and an event page.
17. **Owner:** Google Search Console, sitemaps, Bing, Cloudflare AI settings (O1–O4). These must wait until
    step 13, because Google must see the real website.
18. **Owner:** make one real page and keep it live for a day before telling anyone (C4).

### After launch (the owner said: only once production is live)

19. **Claude:** remove the staging test door (its code, tests and test staff account) and push. **Owner:** delete
    the `admin.staging` network secret in the cloud environment settings.
20. **Owner, Cloudflare clean-up:** delete the `lme-coming-soon` Worker (keep `workers/coming-soon/` in the repo
    for a future pause). `app.staging.linksmyevent.com` and the old `_domainconnect` record were already
    removed on 3 Dec 2026.
21. **Claude:** add the Sentry uptime monitor for `https://status.linksmyevent.com/__health?deep=1` (A3), if it
    isn't there yet.

## A. Accounts and keys

### Already done (27 Nov 2026, through the Cloudflare, Sentry and Resend connections)

- **Storage**: databases `lme-staging` and `lme-production` and KV namespaces of the same names (IDs in the wrangler files); R2 buckets `lme-media-staging`, `lme-backups-staging`, `lme-media`, `lme-backups` (Asia-Pacific, private).
- **Workers created empty**: `lme-api-staging`, `lme-render-staging`, `lme-api`, `lme-render`. The first deploy replaces their code and keeps their secrets.
- **Secrets set on `lme-api-staging` and `lme-api`**: `BETTER_AUTH_SECRET`, `IP_HASH_SALT`, `STAFF_SECRET_KEY` (random, different per environment, generated inside Cloudflare and never shown to anyone) and `TURNSTILE_SECRET_KEY`. **Never change the first three after launch**: a new `BETTER_AUTH_SECRET` signs everyone out, a new `STAFF_SECRET_KEY` locks the team out of 2-step login.
- **Turnstile** widget "Linksmyevent" for `linksmyevent.com` (managed). Its public site key is in the wrangler files and the apps' deploy scripts.
- **Account ID** in every wrangler file, so GitHub doesn't need it.
- **Sentry**: project `linksmyevent` in the `linksmyevents` organization (EU region), with its default alert that emails the team about high-priority issues. Its DSN is set as `SENTRY_DSN` on all four Workers and is in the apps' deploy scripts (the DSN is public: it ships in the browser code), so GitHub doesn't need it.
- **Resend**: domain `linksmyevent.com` (Tokyo region) with sending verified (DKIM and SPF records are in the domain's current DNS). Keys `linksmyevent-staging-api` and `linksmyevent-production-api`, sending only and limited to `linksmyevent.com`, set as `RESEND_API_KEY` on `lme-api-staging` and `lme-api`. The older key "linksmyevent" isn't used by the app; delete it in Resend if nothing else uses it. Receiving is off in Resend (replies go through Cloudflare Email Routing, step 2 below), so the domain shows fully verified.
- **GitHub**: repository secret `CLOUDFLARE_API_TOKEN`, an account token named `github-deploy` (Workers, KV, R2, D1, and Workers Routes on linksmyevent.com; no expiry). If it ever leaks: Cloudflare → Manage account → Account API tokens → `github-deploy` → Roll, and save the new value in GitHub. The repository is **public**, because GitHub didn't start any job on it while it was private (no secret has ever been committed; checked 27 Nov 2026). The `main` branch exists; every push to it deploys staging.
- **Staging is live** (27 Nov 2026, Deploy run #1): `staging.linksmyevent.com` (site, and event pages at `/<name>`), `app.staging…`, `api.staging…`, `admin.staging…`, each with its own certificate. Database migrations 0000–0003 applied. Designs Royal and Starter uploaded (waiting for review) and `beta_unlimited` on.
- **Claude's cloud sessions** for this repository use a personal environment named `linksmyevent`: it can reach the staging and production addresses (to check deploys) and installs dependencies when a session starts.
- **Production is live** (27 Nov 2026, release `v1.0.0`, Deploy run on the tag): `linksmyevent.com`, `app.`, `api.`, `admin.`, event pages at `<name>.linksmyevent.com`, and `status.linksmyevent.com/__health` for monitors. Migrations 0000–0003 applied. DNS: GoDaddy's parked-page records removed, proxied `*` (AAAA `100::`) added. A Cloudflare redirect rule sends `www.linksmyevent.com/…` to `linksmyevent.com/…` (301, query kept), so search engines see one address. Designs Royal and Starter copied from staging (waiting for review) and `beta_unlimited` on. codifykit@gmail.com and nihalshx@gmail.com are super admin.
- **Replies to `hello@linksmyevent.com`** (couples reply to our emails) go through **Cloudflare Email Routing** to codifykit@gmail.com (27 Nov 2026): rule `hello@` → that inbox; MX, SPF and Cloudflare's DKIM key at the root, which don't clash with Resend's records on `send.`/`rsend.`/`resend._domainkey`. Other addresses @linksmyevent.com are rejected. To change the inbox: Cloudflare → linksmyevent.com → Email → Email Routing → Routing rules. Answers written from that inbox come from its own address.

### Still to do (owner)

1. **Google sign-in** (optional for the beta; the email code works without it): Google Cloud → OAuth client (web), redirect URI `https://api.linksmyevent.com/v1/auth/callback/google` (and the staging one). Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as Secrets on the API workers.
2. **Cloudflare Access** for `admin.linksmyevent.com` (and `admin.staging.…`), team emails only. Its AUD tag and team domain go into `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN` in `workers/api/wrangler.toml`. **Done 28 Nov 2026** (staging sites included); see `docs/security-edge.md`.
3. **Outside uptime monitor**: the domain is live, so Claude can add a Sentry uptime monitor for `https://status.linksmyevent.com/__health?deep=1` (every 5 minutes, alerts by email). UptimeRobot or Better Stack (free) work too.
4. **Plan (decide)**: Workers Free fits the first couples. A busy wedding page can pass the free KV limit (100,000 reads a day); Workers Paid ($5 a month) removes that worry. Decide before the first big wedding.

Always pick type **Secret**, not Text, when adding values in the dashboard: our deploys reset Text values to what's in the config files. If you have Node.js on a computer, `pnpm secrets staging` / `pnpm secrets production` asks for the same values in a terminal instead.

## B. Staging

1. ✅ `pnpm preflight staging` until it says "Ready to deploy to staging".
2. ✅ Merge to `main`. The Deploy workflow checks again, applies database migrations, then deploys the API, event pages, couple app, admin and site.
3. ✅ Upload the designs (the checker runs first; Lighthouse needs a few minutes). Done 27 Nov 2026 through the Cloudflare connection (Royal then; since 29 Nov the built-in Simple design until the owner's new designs, each uploaded the same way with `pnpm template:upload templates/<id> --env staging`), with the same checker, KV key and rows as:
   ```bash
   pnpm template:upload packages/template-kit/template --env staging
   ```
4. Open `admin.staging.linksmyevent.com`, sign in once with your email code, then make yourself super admin and reload admin (it asks you to set up 2-step login):
   ```bash
   pnpm staff add you@example.com super_admin --env staging
   ```
   Staging and production each need their own entry in the authenticator app; staging's is named "Linksmyevent Admin (staging)". Lost phone, or want to start again: reset it, delete the old entry in the app, open admin and scan the new QR code:
   ```bash
   pnpm staff reset-2step you@example.com --env staging
   ```
5. Admin → Designs → publish Royal and Starter.
6. ✅ Everything free during the beta:
   ```bash
   pnpm flag set beta_unlimited on --env staging
   ```
7. **Try it like a couple, on a phone**: make a page at `staging.linksmyevent.com/account`, share it on WhatsApp, reply from a second phone, check the "Your page is live" email, add a photo, print the QR card. Then as staff: report the page from the footer, take it down, check the email, restore it. The next morning, admin Overview should say "Backed up … ago".

## C. Production

1. ✅ `pnpm preflight production` until ready.
2. ✅ Tag a release: the Deploy workflow goes to production. On GitHub: Releases → Draft a new release → tag `v1.0.1` (new tag, target `main`) → Publish release. (Or `git tag v1.0.1 && git push --tags` from a computer; Claude's cloud sessions aren't allowed to push tags.)
3. ✅ Repeat B3 to B6 with `--env production` (designs uploaded and beta on; publish Royal and Starter in admin → Designs, and add nihalshx@gmail.com as super admin after their first sign-in).
4. Make one real page yourself and keep it live for a day before inviting anyone.

## D. Beta: 20 couples

- **Who**: about 15 weddings (Malayalam, Hindi and English, some with parents doing the setup) and 5 others (birthdays, a baby shower). Weddings 3–8 weeks away, so guests actually reply.
- **Invite** (WhatsApp, from a real person):
  > Hi! We're starting Linksmyevent, one beautiful link for your wedding: invitation, all your functions with maps, and RSVPs per function. It's free while we're in beta. Make yours in 5 minutes at app.linksmyevent.com. Tell me what's confusing; I read every message.
- **Every day**: admin Feedback (new notes), Reports, and Sentry.
- **Every week**: pick the top 3 issues: what most couples hit, and anything that stops a guest replying. Fix them, ship, mark the notes done, and email the couples who said "You can email me".
- **Phase 1 is done when** (docs/phase-1-mvp.md): a non-technical person makes and shares a page on their phone without help, and at least 3 real events used it end to end.

## E. The first deploy after the account moved to the website (build roadmap Part 1)

1. The app deploys before the site (already the order in `deploy.yml`): the site's Worker binds to it (`APP`).
2. There is no `app.` address any more (build roadmap Part 8d, 3 Dec 2026). After the first deploy without it,
   remove the custom domains `app.linksmyevent.com` and `app.staging.linksmyevent.com` (Cloudflare dashboard →
   Workers → lme-site and lme-site-staging → Domains) and their DNS records. Ask the owner first.
3. Before that deploy, list live pages whose link name is now reserved for the website:
   ```bash
   wrangler d1 execute <db> --env production --remote --command "SELECT slug FROM events WHERE slug IN ('make','try','reviews','our-story','story','invitation-guide','guide','ideas','celebrations','designs','compare','offer','offers','menu')"
   ```
   Expected: no rows. Any row is a decision for the owner (that page keeps working until the website uses the
   path).
4. After it: `linksmyevent.com/<name>` forwards to `<name>.linksmyevent.com` (production only), and signing in
   with Google comes back to `/account`.

## G. The first deploy with page features (build roadmap Part 5)

1. The Deploy workflow applies migration `0005_page_password` before deploying.
2. **Page stats (owner):** Cloudflare dashboard → My Profile → API Tokens → Create Custom Token, permission
   *Account → Account Analytics → Read*, this account only. Add it as the Secret `CF_ANALYTICS_TOKEN` on
   `lme-api-staging` and `lme-api`. Until then the stats screen shows the reply rate and says visit counts are off.
   The Analytics Engine datasets (`lme_visits_staging`, `lme_visits`) are created by the first visit.
3. **Designs:** Simple and Céleste are now version 1.1.0 (font choices). Publish both new versions with the usual
   design upload in admin (or the seed on a fresh database); pages keep working on 1.0.0 until then.
4. Nothing else changes by hand: the new rate limit (`PASS_LIMITER`) is in `workers/render/wrangler.toml`.

## H. The first deploy with own domains and helpers (build roadmap Part 6)

Helpers need nothing by hand. Own domains need Cloudflare for SaaS on the linksmyevent.com zone. Do steps 1–4
**before** merging, so the new zone-wide route finds everything ready:

1. **Turn on Cloudflare for SaaS:** dashboard → linksmyevent.com → SSL/TLS → Custom Hostnames → Enable (the first
   100 hostnames are free).
2. **The address couples point at:** DNS → Add record `AAAA pages 100::`, Proxied. Then Custom Hostnames → Fallback
   Origin → `pages.linksmyevent.com` → Add, and wait until it says Active.
3. **Keep the website on its own Worker:** Workers Routes → Add route `linksmyevent.com/*` with Worker **None**.
   (The page server's new route `*/*` also matches linksmyevent.com. Without this route the website still works,
   handed on by the page server, but every visit makes one extra hop.) After the deploy, open linksmyevent.com and
   check the home page and an event page `linksmyevent.com/<slug>` both load.
4. **The token:** My Profile → API Tokens → Create Custom Token, permission *Zone → SSL and Certificates → Edit*
   for the linksmyevent.com zone only. Add it as the Secret `CF_SAAS_TOKEN` on `lme-api-staging` and `lme-api`.
   `CF_ZONE_ID` and `DOMAIN_TARGET` are already in `workers/api/wrangler.toml`. The API stops at 100 own addresses
   (the free ones); to allow more, accept Cloudflare's price per extra hostname and set the var `DOMAIN_CAP`.
5. The Deploy workflow applies migration `0006_domains_invites` and adds the API's 10-minute check
   (`*/10 * * * *`).
6. **The staging check** (one real address you own, e.g. `www.<a test domain>`): staging and production share the
   zone, and `*/*` points at the production page server, so first add a Workers route `<the test address>/*` →
   `lme-render-staging`. Then, in the staging account (a Plus page, or with the beta switch on), add the address,
   add the CNAME at its shop, and watch it go "Live, with a secure lock" and the email arrive. Open it over HTTPS.
   Remove the address and the route afterwards.

## I. The first deploy with the new website pages (build roadmap Part 7a)

1. The Deploy workflow applies migration `0007_articles`. Nothing else is needed by hand.
2. **Owner, when ready:**
   - In admin → Blog, write and publish the first articles. Until one is published, /ideas says new ideas are on
     their way and stays out of Google.
   - In admin → Website → Home page → Reviews, give real reviews an occasion, city and month for the Reviews page
     filters.
   - In admin → Website → Other pages → Our story, write "How it started", "Today" and the line under the title.
     Parts without words stay hidden.
3. Read the ten city pages (`/wedding-website/<city>`) once: they are written to be accurate and hedged, but local
   knowledge beats ours. Change any line in `apps/site/src/content/landing.ts`.

## J. The first deploy with support and your data (build roadmap Part 7b)

1. The Deploy workflow applies migrations `0008_design_details` to `0011_deleted_accounts`, and the API's deploy
   creates its queue when it is missing (`lme-exports-staging`, `lme-exports`). The Cloudflare token the workflow
   uses needs **Queues: Edit** for that; otherwise create the queue once by hand:
   `pnpm --filter @linksmyevent/api exec wrangler queues create lme-exports-staging` (and `lme-exports`).
2. **Workers Paid before launch.** "Download everything" builds a ZIP of up to hundreds of photos in a queue job;
   the paid plan gives it the time it needs (and includes Queues).
3. The contact page posts to the API with the same public Turnstile key as the account (`TURNSTILE_SITE_KEY` in
   `apps/site/wrangler.toml`, already filled in for staging and production).
4. **Owner, when ready:**
   - Give support staff the `support` role in admin → Staff; they answer in admin → Support. Replies go out by
     email with hello@linksmyevent.com as the reply-to address, so answers land in that mailbox.
   - In admin → Designs, set "New until" on new designs (the website and the account follow it).
   - Try "Download everything" and "Delete my account" once on staging with a test account.

## K. The first deploy with the studio and the design team (build roadmap Part 8a)

1. The Deploy workflow applies migrations `0012_design_looks` and `0013_design_team`.
2. Simple and Céleste are now 1.2.0 (parts for the studio): upload both (`pnpm template:upload
   packages/template-kit/template --env …` and `templates/celeste`), then publish them in admin → Designs.
3. **Roles changed:** designers upload and edit looks but no longer publish; lead reviewers (and super admins)
   publish, set the New badge and Free or Premium. Change existing designers who should publish to Lead reviewer
   in admin → People → Design team.
4. **Cloudflare Access:** admin.linksmyevent.com is behind Access, so a new designer's email must be allowed in the
   Access policy (or allow every @linksmyevent.com address) before their invite link works.
5. **Animations in the studio stay off** (feature flag `studio_animations`) until GSAP gives written permission or
   the motion engine switches to Motion (`docs/05-decisions-and-risks.md`). Then: `pnpm flag set studio_animations
   on --env production`.

## L. The first deploy with the guest page extras (build roadmap Part 8b)

1. The Deploy workflow applies migration `0014_wishes`.
2. **Rate limit:** `WISH_LIMITER` (namespace `1005`, 5 a minute per connection and page) is in `wrangler.toml` for
   all three environments; nothing to create by hand.
3. **Library songs:** the music picker shows only "Your own song" until songs are added in admin → Media → Songs.
   Add only songs Linksmyevent has a written licence for (MP3, up to 10 MB each). A song a page has chosen can't be
   deleted.
4. Check on staging: a live page with a song shows "Play our song" and loads no audio until the tap; a wish waits
   in More → Wishes; "Switch to thank-you page" on Home shows the thank-you page and closes replies.

## Coming-soon page on production (since 2 Dec 2026)

`linksmyevent.com` and `www.linksmyevent.com` show only the logo and "Coming soon" (owner,
2 Dec 2026).
- **How:** the Worker `lme-coming-soon` (`workers/coming-soon/`) is attached by two Worker routes (a third, on `app.`, is still live until the next deploy of that Worker), which answer
  before the website's and the app's own Workers. Nothing else in production was changed.
- **Search engines:** every path answers with the page and `noindex`, so the old pages drop out of search.
- **Not covered:** admin (behind Cloudflare Access) and the API work as before. Staging is behind Access too.
- **At launch, first:** remove the three routes, in the Cloudflare dashboard under linksmyevent.com → Workers
  Routes, or with `wrangler delete` in `workers/coming-soon`. The real website answers again at once.
- **Then:** deploy the new website as usual.
- **To change the page:** run `node workers/coming-soon/build.mjs` and `node workers/coming-soon/check.mjs`, then
  `wrangler deploy` in `workers/coming-soon`.

## M. The first deploy with the account tools (build roadmap Part 8c)

1. The Deploy workflow applies migrations `0015_reply_emails`, `0016_page_versions` and `0017_photo_downloads`.
2. **New cron:** `30 14 * * *` (8 pm India) sends the summary of replies. It is in `wrangler.toml`, so every
   environment gets it with the deploy.
3. **Resend's daily limit:**
   - Every live page now gets one summary email on days with replies (the default), and "Every reply" can send
     up to 20 a day per page.
   - Check the Resend plan's daily and monthly limits before launch, so sign-in codes are never held back. The
     free plan is 100 a day.
4. **Photo downloads** use the same `lme-exports` queue as Your data; nothing new to create.
5. Check on staging:
   - set "Every reply" and reply as a guest: the email shows counts, no name;
   - publish a change, then "Go back to this" in Page history;
   - copy a page;
   - "Email me the link" on Photos.

## F. The first deploy with admin-controlled website (build roadmap Part 2)

1. The Deploy workflow applies migration `0004_site_settings` before deploying.
2. The site's Worker reads the API's KV namespace through its `SITE_KV` binding (ids in `apps/site/wrangler.toml`,
   the same as the API's `KV`); the API's `SITE_ORIGIN` points preview links at the website.
3. The site now builds with the Cloudflare adapter: `CLOUDFLARE_ENV=<env> astro build && wrangler deploy` (the
   deploy scripts do this). Nothing to change by hand.
4. Until someone publishes in admin → Website, the site shows the designed defaults. Publish once on staging and
   check the home page within a minute; then Go back to see it return.

## N. Turning payments on (build roadmap Part 9; plan `2026-12-03-payments`, Task 10)

Everything about paying is built and hidden behind the switch `payments_on`, which is **off**. With it off the
account and the website behave exactly as before. Do staging first, with **test** keys; production only after
every line of the plan's Task 10 has passed on staging and the owner says go.

1. **Read first:** the refund policy (`/refunds`), the "Plans and payments" part of the terms and the payments
   parts of the privacy policy are drafts. The owner and a lawyer read them before live keys go in. Razorpay
   asks for a refund policy page before it turns on live payments.
2. **Razorpay's pages** in `docs/00-verification.md` (the "not checked" rows): open them in a browser and compare.
3. **Keys, as secrets, never in a file or in chat.** In `workers/api`:
   `pnpm exec wrangler secret put RAZORPAY_KEY_ID --env staging`, then `RAZORPAY_KEY_SECRET`, then
   `RAZORPAY_WEBHOOK_SECRET` (a long random text you make up; the same text goes into Razorpay's webhook form).
   Paste each one with nothing after it (no space, no new line); the API ignores one, but it is cleaner without.
   Staging takes only test keys and production only live keys: the API refuses the wrong kind, and
   `scripts/preflight.mjs` stops a deploy that has it wrong.
4. **The two monthly plans at Razorpay.** With the same keys in your shell (`RAZORPAY_KEY_ID`,
   `RAZORPAY_KEY_SECRET`): `pnpm exec tsx scripts/razorpay-plans.mjs --dry-run`, read what it would send, then
   run it without `--dry-run`. It prints two plan ids; put them in `workers/api/wrangler.toml` for that
   environment as `RAZORPAY_PLAN_PLUS_MONTHLY` and `RAZORPAY_PLAN_PRO_MONTHLY` and deploy. Until both are set,
   only yearly plans are offered. Test mode and live mode have different plan ids.
5. **The seller on the receipt:** `BILLING_SELLER` in `workers/api/wrangler.toml` (JSON with `name` and
   `address`). Done (owner, 5 Dec 2026): the name is "LINKSMYEVENT" and no address is shown.
6. **The webhook in Razorpay's dashboard** (in the same mode as the keys):
   staging `https://api.staging.linksmyevent.com/v1/webhooks/razorpay`, production
   `https://api.linksmyevent.com/v1/webhooks/razorpay`. The secret from step 3. Tick these events only:
   `payment.captured`, `order.paid`, `subscription.authenticated`, `subscription.activated`,
   `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`,
   `subscription.completed`. (`subscription.authenticated` was added on 5 Dec 2026: a monthly plan picked again
   after auto-renew was stopped starts when the paid month ends, and this event turns auto-renew back on even
   if the couple's window closed early.)
7. **The switches:** `pnpm flag set payments_on on --env staging`. On staging `beta_unlimited` stays **on**
   (owner, 4 Dec 2026: everything open while we test); paying still works with it on. In production turn
   `beta_unlimited` off at launch, or nobody has a reason to pay.
8. **Browser tests with a pretend Razorpay:** `pnpm e2e:plan` and `pnpm e2e:admin-billing` use the local
   stack and need the lines listed at the top of `e2e/lib/razorpay.mjs` in `workers/api/.dev.vars`. Both
   passed on 4 Dec 2026 (yearly, monthly with auto-renew stopped, receipt, helper view, coupon, refund).
9. **Pay for real once**, the plan's Task 10 list, and write what happened in `docs/00-verification.md`.
10. A finance person in admin: add them to the team with the role Finance (they refund, give a plan and make
    codes; support can read payments with emails half hidden).

To turn payments off again: `pnpm flag set payments_on off --env <env>`. Paid plans keep running and end by
themselves; nobody can start a new payment; Razorpay's webhooks are still taken.


## O. Launch day: Google, Bing and AI search (roadmap Part 10; `docs/06-seo-performance.md`)

Do these on the day production goes live (the website must be the real one, not the coming-soon page).

1. **Google Search Console** (search.google.com/search-console): Add property → **Domain** (left box) → type
   `linksmyevent.com` → Continue. It shows one TXT record. In Cloudflare: linksmyevent.com → DNS → Add record →
   Type TXT, Name `@`, Content the text Google showed → Save. Back in Search Console → Verify (it can take a few
   minutes). A Domain property also covers every couple's page (`<name>.linksmyevent.com`).
2. **Sitemaps:** Search Console → Sitemaps → add `https://linksmyevent.com/sitemap-index.xml`, then
   `https://linksmyevent.com/sitemap-ideas.xml`.
3. **Bing Webmaster Tools** (bing.com/webmasters): sign in → **Import from Google Search Console** (it copies the
   site and the sitemaps in one step). Bing's index also feeds Copilot and other AI assistants.
4. **Cloudflare AI settings:** linksmyevent.com → Security → Bots (on some screens: Security → Settings): "Block
   AI bots" **off**, and "Manage robots.txt" (AI crawl rules) **off**. Our own `robots.txt` already says who may
   read the site; with those on, AI search tools cannot read the website.
5. **IndexNow (built 5 Dec 2026, nothing to set up):** when staff publish an article, the website settings or a
   design in admin, the API tells Bing at once. The public key is in `workers/api/wrangler.toml`
   (`INDEXNOW_KEY`, production only) and the website serves it at `https://linksmyevent.com/<key>.txt`. After
   the first article is published, Bing Webmaster Tools → IndexNow lists the links it received.
