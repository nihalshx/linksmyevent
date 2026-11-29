# Plus designs are locked on the Free plan, and "Use it" picks the design (short design)

Approved by the owner on 29 Nov 2026 ("Ok that's good"), after they stopped templates and asked to build the
rest of the project. First item of the remaining Phase C (`docs/status.md`).

## Why

The launch plan's premium rule: Free gets the free designs; Plus, Pro and Business get every design. Payments
come later (Phase D), so today every couple is on Free. The owner chose: build the lock now, and while the
existing `beta_unlimited` switch is on, Plus designs are open to everyone (as the other Free limits are).
Phase D turns the switch off when Razorpay goes live.

## Goals

- **Server (golden rule 3):** publishing a page whose design is Plus (`tier = 'premium'`) is refused on the
  Free plan unless `beta_unlimited` is on: 403 `premium_design`, "<Name> is a Plus design. Pick a free design
  to go live now, or upgrade to Plus to use it." A **live page keeps its design**: republishing with the
  design the live page already uses is allowed, so a couple can still fix a typo after the switch goes off.
  Only moving to a Plus design is refused.
- **New pages** start on a free design while Plus is locked.
- **The app** learns, per page, whether Plus is open (`plusOpen`) and which design is live
  (`liveTemplateId`). Design cards say "Plus" (the website's word) with a lock when locked. A locked design
  can be picked and seen full size; a card then says "<Name> is a Plus design" with "See plans" (the
  website's pricing page) and "Use a free design". "Make my page live" waits for a free design (setup);
  "Publish" explains instead of trying (My page).
- **"Use it" on the website:** the design travels through sign-in (email code or Google) and setup's design
  step starts on it.

## Non-goals

Payments, the plan and billing screen, what happens when a plan ends (memory page): Phase D.

## Approaches considered

1. **Lock at publish, show locks in the app (chosen).** Couples can try a Plus design on their own names.
2. Refuse even saving a draft with a Plus design. Stricter, but couples could not try it.
3. Hide Plus designs from Free couples. Simplest, but nobody would know they exist.

## Builder's calls

- `plusOpen` = plan is not Free, or `beta_unlimited` is on. Computed on the server for the page's workspace.
- The remembered design lives in `sessionStorage` (it survives the Google sign-in round trip in the same
  tab) and is used once.
- "See plans" goes to `<site>/pricing`; the site address comes from `VITE_SITE_URL` (staging and production
  deploy scripts set it), defaulting to https://linksmyevent.com.
