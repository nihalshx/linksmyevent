# Linksmyevent — build documents

These files tell Claude Code exactly what to build, in what order.

## Files

| File | What it is |
| --- | --- |
| `CLAUDE.md` | Rules Claude Code reads every session: stack, decisions, conventions, design tokens |
| `docs/status.md` | Where we are now, the owner's current rules, and the order of the next phases |
| `docs/01-architecture.md` | How the system fits together: domains, workers, caching, rendering |
| `docs/02-data-model.md` | Database tables and the shared content schema |
| `docs/03-template-spec.md` | How templates are made: format, starter kit, animation presets, the checker |
| `docs/04-design-system.md` | Design tokens, components, list of every screen |
| `docs/05-decisions-and-risks.md` | What we removed, licences, legal, risks |
| `docs/06-seo-performance.md` | Speed targets, technical SEO checklist, pages that can rank, automatic checks |
| `docs/phase-1-mvp.md` | Phase 1: free beta (8–10 weeks) |
| `docs/phase-2-launch.md` | Phase 2: paid launch (4–6 weeks) |
| `docs/phase-3-grow.md` | Phase 3: planners, visual editor step 1, extras (2–3 months) |
| `docs/phase-4-scale.md` | Phase 4: full visual editor, more languages |

Time estimates assume one developer working with Claude Code. They are rough.

## How to use with Claude Code

1. Create an empty GitHub repo `linksmyevent` and open it in Claude Code.
2. Copy `CLAUDE.md` to the repo root and the `docs/` folder into the repo.
3. Export the approved screens from the design canvas as PNGs into `docs/designs/` (name them like `home-phone.png`, `guests-desktop.png`). Claude Code can look at images.
4. Start each session with a prompt like:

   > Read CLAUDE.md and docs/phase-1-mvp.md. Do task 1.3 only. Show me what you changed and how to test it, then stop.

5. After each task: run it, check it on your phone, commit. Then the next task.
6. At the end of a phase, run the **Phase done when** checklist at the bottom of the phase file before moving on.

## Before you start (outside the code)

- Cloudflare account with your domain `linksmyevent.com` on it (Workers Paid plan, $5/month, when you go live).
- Google Cloud project for Google login (OAuth client).
- Resend account, domain verified for `hello@linksmyevent.com`.
- Pick one spelling everywhere: **linksmyevent** (your email was spelled `linkmyevents`).
- Phase 2 only: Razorpay account with KYC, GST registration (ask a CA), terms and privacy policy reviewed by a lawyer.
