# Linksmyevent

One beautiful link for every celebration. See `CLAUDE.md` for the rules and `docs/` for the plan.

## Start

```bash
pnpm install
pnpm test        # all unit tests
pnpm dev         # every app and worker in dev mode
```

| Folder             | What                                     | Dev URL                           |
| ------------------ | ---------------------------------------- | --------------------------------- |
| `apps/site`        | Marketing site (Astro + GSAP)            | http://localhost:4321             |
| `workers/api`      | JSON API (Hono)                          | http://localhost:8787/v1/health   |
| `workers/render`   | Event pages                              | http://priya-rahul.localhost:8788 |
| `packages/content` | The shared content schema (the contract) | –                                 |
| `packages/motion`  | Animation presets for templates          | –                                 |
| `packages/ui`      | Design tokens                            | –                                 |

Marketing site checks (after `pnpm --filter @linksmyevent/site build`): `check:seo`, `check:size`, `check:links` (needs `astro preview` running) and `check:lighthouse`.

Full local stack: copy `workers/api/.dev.vars.example` to `.dev.vars`, run `pnpm dev:data` once, then start
`workers/api`, `workers/render` and `apps/app` with `pnpm dev`. Sign-in codes are printed in the API terminal.
End-to-end couple flow, with the local servers started and stopped for you: `pnpm e2e:stack node e2e/couple-flow.mjs` (admin: `pnpm e2e:stack node e2e/admin-flow.mjs`; add `SHOTS=<folder>` for screenshots). With your own servers running: `API_LOG=<api log file> pnpm e2e`.

Start with `docs/00-verification.md`: it lists what was checked in the build docs and the open questions.
