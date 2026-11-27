# 07 · Launch checklist (phase 1, task 1.25)

Work through this in order: staging first, then production. Each step says where to do it. Steps marked **(owner)** need your accounts; the rest are commands in this repo. `pnpm preflight staging` (or `production`) tells you what is still missing.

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
- **Claude's cloud sessions** for this repository use a personal environment named `linksmyevent`: it can reach the four staging addresses (to check deploys) and installs dependencies when a session starts.

### Still to do (owner)

1. **DNS, before the first production deploy** (staging needs none of this). `linksmyevent.com` is on Cloudflare (active since 27 Nov 2026, moved from GoDaddy) and the Resend records came across. Two changes are still needed; Claude can make them through the Cloudflare connection when you say so:
   - Remove GoDaddy's parked-page records: `A linksmyevent.com → 15.197.148.33` and `→ 3.33.130.190`, and `CNAME www → linksmyevent.com`. The site Worker's Custom Domains take over `linksmyevent.com` and `www` (a Custom Domain can't be created where a CNAME exists). The domain shows nothing between removing them and the site's deploy, so do it right before.
   - Add a proxied `*` record (AAAA `100::`) so every `<names>.linksmyevent.com` reaches the event page Worker.
   - Optional: remove `_domainconnect` (a GoDaddy leftover).
2. **Replies to `hello@linksmyevent.com`** (couples reply to our emails) go through **Cloudflare Email Routing**, forwarded to the owner's own inbox. Receiving is turned off in Resend (27 Nov 2026), so Resend now shows the domain fully verified for sending. In Cloudflare: linksmyevent.com → Email → Email Routing → Get started → custom address `hello` → your inbox → click the link Cloudflare emails you → **Add records and enable** (it adds the MX and SPF records; Resend's records are on `send.`/`rsend.` and don't clash). Answers you write from that inbox come from its own address.
3. **Google sign-in** (optional for the beta; the email code works without it): Google Cloud → OAuth client (web), redirect URI `https://api.linksmyevent.com/v1/auth/callback/google` (and the staging one). Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as Secrets on the API workers.
4. **Cloudflare Access** for `admin.linksmyevent.com` (and `admin.staging.…`), team emails only. Its AUD tag and team domain go into `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN` in `workers/api/wrangler.toml` (Claude can do this once it exists).
5. **Outside uptime monitor**: once the domain is live, Claude can add a Sentry uptime monitor for `https://status.linksmyevent.com/__health?deep=1` (every 5 minutes, alerts by email). UptimeRobot or Better Stack (free) work too.
6. **Plan (decide)**: Workers Free fits the first couples. A busy wedding page can pass the free KV limit (100,000 reads a day); Workers Paid ($5 a month) removes that worry. Decide before the first big wedding.

Always pick type **Secret**, not Text, when adding values in the dashboard: our deploys reset Text values to what's in the config files. If you have Node.js on a computer, `pnpm secrets staging` / `pnpm secrets production` asks for the same values in a terminal instead.

## B. Staging

1. ✅ `pnpm preflight staging` until it says "Ready to deploy to staging".
2. ✅ Merge to `main`. The Deploy workflow checks again, applies database migrations, then deploys the API, event pages, couple app, admin and site.
3. ✅ Upload the designs (the checker runs first; Lighthouse needs a few minutes). Done 27 Nov 2026 through the Cloudflare connection, with the same checker, KV key and rows as:
   ```bash
   pnpm template:upload templates/royal --env staging
   ```
   ```bash
   pnpm template:upload packages/template-kit/template --env staging
   ```
4. Open `admin.staging.linksmyevent.com`, sign in once with your email code, then make yourself super admin and reload admin (it asks you to set up 2-step login):
   ```bash
   pnpm staff add you@example.com super_admin --env staging
   ```
5. Admin → Designs → publish Royal and Starter.
6. ✅ Everything free during the beta:
   ```bash
   pnpm flag set beta_unlimited on --env staging
   ```
7. **Try it like a couple, on a phone**: make a page at `app.staging.linksmyevent.com`, share it on WhatsApp, reply from a second phone, check the "Your page is live" email, add a photo, print the QR card. Then as staff: report the page from the footer, take it down, check the email, restore it. The next morning, admin Overview should say "Backed up … ago".

## C. Production

1. `pnpm preflight production` until ready.
2. Tag a release (`git tag v1.0.0 && git push --tags`): the Deploy workflow goes to production.
3. Repeat B3 to B6 with `--env production`.
4. Make one real page yourself and keep it live for a day before inviting anyone.

## D. Beta: 20 couples

- **Who**: about 15 weddings (Malayalam, Hindi and English, some with parents doing the setup) and 5 others (birthdays, a baby shower). Weddings 3–8 weeks away, so guests actually reply.
- **Invite** (WhatsApp, from a real person):
  > Hi! We're starting Linksmyevent, one beautiful link for your wedding: invitation, all your functions with maps, and RSVPs per function. It's free while we're in beta. Make yours in 5 minutes at app.linksmyevent.com. Tell me what's confusing; I read every message.
- **Every day**: admin Feedback (new notes), Reports, and Sentry.
- **Every week**: pick the top 3 issues: what most couples hit, and anything that stops a guest replying. Fix them, ship, mark the notes done, and email the couples who said "You can email me".
- **Phase 1 is done when** (docs/phase-1-mvp.md): a non-technical person makes and shares a page on their phone without help, and at least 3 real events used it end to end.
