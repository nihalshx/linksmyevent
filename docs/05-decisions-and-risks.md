# 05 · Decisions, licences and risks

## Removed on purpose (do not build)

UPI / shagun payments on event pages · guest photo uploads · video uploads · buying domains in the app · outside designers, marketplace, earnings and payouts · bulk WhatsApp sending · phone/SMS OTP login.

## Important licence note: GSAP

GSAP is free for commercial use since April 2025, including all plugins (https://gsap.com/standard-license/). **But** its licence does not allow, without written permission from Webflow, using GSAP in a tool that lets users create or edit animations through a visual interface in a way that competes with Webflow's visual animation building.

What this means for us:

| Where | GSAP OK? |
| --- | --- |
| Marketing site animations | Yes (a normal website) |
| Templates our team writes in code with Claude Code | Yes (AI tools writing GSAP code is allowed by the licence FAQ) |
| Couples picking an opening animation in the app (phase 2) | Unclear: ask Webflow first |
| Studio visual editor animation picker (phase 3) | Unclear: ask Webflow first. Built 2 Dec 2026 behind the feature flag `studio_animations`, off until permission arrives or the engine switches to Motion |

Plan:
1. Build `packages/motion` with an engine adapter (one file that calls the animation library).
2. Before phase 2's "opening animation" picker ships, email Webflow/GSAP for written permission, describing Linksmyevent.
3. If they say no or don't reply, switch the adapter to **Motion** (motion.dev, MIT licence) for template presets. Templates don't change because they only use preset ids.

## Other services to double-check before launch

- **Google Maps Embed API:** currently free for embeds; confirm on Google's pricing page and restrict the key to your domains.
- **Cloudflare for SaaS:** not used. Own domains were removed (owner, 20 Dec 2026). It was 100 custom hostnames free, then $0.10 each per month (checked Nov 2026).
- **Workers Paid:** $5/month minimum per account.
- **Razorpay:** about 2% + 18% GST on the fee per payment; KYC needed.
- **Resend:** free tier limits on emails per day; upgrade when needed.

## Legal (not code, but blocks launch)

- Privacy policy and terms reviewed by a lawyer, including India's DPDP Act: consent text on the RSVP form, data deletion on request, data stored only as long as needed.
- Refund policy (needed by Razorpay).
- GST registration when you start charging (ask a CA).
- Trademark "Linksmyevent".

## Top build risks and how we handle them

| Risk | Handling |
| --- | --- |
| Content schema wrong → switching templates loses data | Phase 1 task 1.2: write and review the schema before any screen. Every template must render every section. Checker enforces it. |
| Payments bugs | Phase 2: yearly plans with one-time checkout first; webhooks verified by signature; idempotent handlers; daily reconciliation job. |
| Slow pages on cheap phones | Edge cache, WebP, lazy images, presets only, Lighthouse gate in the checker. |
| Scam pages on free links get the domain flagged | Report link on every page, keyword auto-flags, quick take-down in admin, Turnstile on sign-up. |
| Custom domain support load | Step-by-step guide with screenshots, live status, email when active. |
| Visual editor step 2 takes months | Built last (phase 4), only after templates sell. |
