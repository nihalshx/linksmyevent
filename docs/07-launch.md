# 07 · Launch checklist (phase 1, task 1.25)

Work through this in order: staging first, then production. Each step says where to do it. Steps marked **(owner)** need your accounts; the rest are commands in this repo. `pnpm preflight staging` (or `production`) tells you what is still missing.

## A. Accounts and keys (owner, once)

1. **Cloudflare**: add `linksmyevent.com` (point the domain's nameservers to Cloudflare). Add a proxied DNS record `*` (AAAA `100::`) so every `<names>.linksmyevent.com` reaches the event page worker.
2. **Plan (decide):** everything fits Workers Free for the first couples. A busy wedding page can pass the free KV limits (100,000 reads a day); Workers Paid ($5 a month) removes that worry. Decide before the first big wedding.
3. **Storage.** Done on 27 Nov 2026: databases `lme-staging` and `lme-production` (Asia-Pacific) and KV namespaces `lme-staging` and `lme-production`, with their IDs in `workers/api/wrangler.toml` and `workers/render/wrangler.toml`. **Still to do:** turn on R2 in the Cloudflare dashboard (R2 → its free tier asks for a card), then create the four buckets (or ask Claude to):
   ```bash
   npx wrangler r2 bucket create lme-media-staging --location apac
   ```
   ```bash
   npx wrangler r2 bucket create lme-backups-staging --location apac
   ```
   ```bash
   npx wrangler r2 bucket create lme-media --location apac
   ```
   ```bash
   npx wrangler r2 bucket create lme-backups --location apac
   ```
   Keep all four private.
4. **Turnstile** (Cloudflare dashboard → Turnstile): one widget for `linksmyevent.com` and its subdomains. Site key → `TURNSTILE_SITE_KEY` in both wrangler files and the GitHub variable `TURNSTILE_SITE_KEY`. Secret key: step 8.
5. **Resend** (email): add the domain, add the DNS records it shows (SPF, DKIM), wait for "Verified". Make one API key per environment with "Sending access" only (step 8). Emails come from `hello@linksmyevent.com`; make sure that inbox exists, because couples reply to it.
6. **Google sign-in** (optional for the beta; the email code works without it): Google Cloud → OAuth client (web). Redirect URI `https://api.linksmyevent.com/v1/auth/callback/google` (and the staging one). Client ID and secret: step 8.
7. **Sentry**: one project. Turn on email alerts for new issues. Add its DSN in GitHub as the **variable** `SENTRY_DSN` (Settings → Secrets and variables → Actions → Variables; a variable, not a secret: the apps' builds read `vars.SENTRY_DSN`, and the DSN is public anyway).
8. **Worker secrets**, once per environment. This works before the first deploy: if a Worker doesn't exist yet, it's created empty and the first deploy keeps its secrets.
   ```bash
   npx wrangler login
   ```
   ```bash
   pnpm secrets staging
   ```
   ```bash
   pnpm secrets production
   ```
   It generates our own keys (`BETTER_AUTH_SECRET`, `IP_HASH_SALT`, `STAFF_SECRET_KEY`) and sends them straight to Cloudflare, then asks for the Resend API key, Turnstile secret key, Sentry DSN and Google client ID and secret, with hidden typing. Press Enter to skip one and run it again later. A secret that's already set is never replaced (a new `BETTER_AUTH_SECRET` would sign everyone out; a new `STAFF_SECRET_KEY` would lock the team out of 2-step login). To change one on purpose: `npx wrangler secret put <NAME> --env <env>` in `workers/api` or `workers/render`. These go to Cloudflare, not GitHub: the Workers read them there.
9. **Cloudflare Access** for `admin.linksmyevent.com` (and `admin.staging.…`): team emails only. Its AUD tag and team domain go into `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN` in `workers/api/wrangler.toml`.
10. **GitHub** (repository settings): secrets `CLOUDFLARE_API_TOKEN` (create it from Cloudflare's "Edit Cloudflare Workers" template and add D1: Edit) and `CLOUDFLARE_ACCOUNT_ID`; environments `staging` and `production`.
11. **Outside uptime monitor** (UptimeRobot or Better Stack, free): `https://status.linksmyevent.com/__health?deep=1` every 5 minutes, email alerts.

## B. Staging

1. `pnpm preflight staging` until it says "Ready to deploy to staging".
2. Merge to `main`. The Deploy workflow checks again, applies database migrations, then deploys the API, event pages, couple app, admin and site.
3. Upload the designs (the checker runs first; Lighthouse needs a few minutes):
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
5. Admin → Designs → publish Royal and Simple.
6. Everything free during the beta:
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
