# Marketing site rebuild (new look, step 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `apps/site` (linksmyevent.com) to the approved canvas design: templates in the owner's real phone photos as the hero, light premium look, smooth GSAP motion, no "beta" wording, every speed/SEO budget still green.

**Architecture:** Keep Astro static pages and the content-in-`site.ts` pattern (golden rule 10). Replace the old section components with new ones that match the canvas board by board. Interactions work with plain HTML/CSS first (radio tabs, `<details>`, buttons); a tiny vanilla script adds state; GSAP (+ ScrollTrigger) is loaded after the page is visible, animates transform/opacity only, and is skipped under reduced motion.

**Tech Stack:** Astro 7, TypeScript strict, GSAP 3 (+ ScrollTrigger from the same package), `@fontsource-variable/inter-tight`, `@fontsource/cormorant-garamond`, Vitest (content tests), Playwright node scripts (UI checks), size-limit, Lighthouse CI.

**Spec:** `docs/superpowers/specs/2026-11-27-new-look-design.md` (read it first). Visual source of truth: the canvas https://claude.ai/artifact/2tLsBzg7rcX4juNqbLnheP, page **Website** (boards: Landing page desktop/phone, Designs gallery desktop/phone, Pricing page, Page not found). Canvas files are also in the session scratchpad `newlook/project/*.dc.html` for exact spacing.

## Global Constraints

- Light theme only. Tokens exactly as the spec's design-system table (ink `#231815`, muted `#5F534D`, primary `#C2410C` / hover `#A93A0A`, accent `#FF8A3D`, pastels `#FCE6CC #D7ECF0 #DDF0E3 #EAE2FA`, section `#FFF1E6`, mint section `#F4F9F5`).
- Font: Inter Tight (variable) for everything on the site; Cormorant Garamond only inside template covers.
- No string containing "beta" (any case) in `site.ts`, pages or components.
- Every marketing word lives in `apps/site/src/content/site.ts`; components only read it.
- Motion: transform and opacity only; GSAP imported only from `src/scripts/home-motion.ts` (and `templates-motion.ts`), loaded via `requestIdleCallback` after load, never when `prefers-reduced-motion: reduce`. Without JS every element is in its final readable state.
- Budgets (unchanged, `docs/06-seo-performance.md`): Lighthouse mobile performance ≥ 0.95, SEO 1, accessibility ≥ 0.95, best practices 1, LCP ≤ 2500 ms, CLS ≤ 0.1, total byte weight ≤ 512000 on `/`, `/templates`, `/pricing`; `home-motion` JS ≤ 60 KB gzip; any other page JS ≤ 20 KB gzip; each image ≤ 200 KB.
- Touch targets ≥ 44 px; text contrast ≥ 4.5:1; real `<button>`, `<a>`, `<label>`; exactly one `<h1>` per page.
- Sample prices must never reach production: production deploy fails while `site.pricing.pricesFinal` is `false`.
- Reviews section renders only when `site.reviews.enabled` is `true` (default `false`); its label says the reviews are samples.

## Review Focus

1. **Reduced motion / GSAP blocked / JS off** → every section fully visible and readable; tabs, FAQ and the envelope still usable (radio inputs, `<details>`, a link fallback). Test: `check-ui.mjs` runs `/` three ways (reduced motion, `gsap` chunk blocked, JS disabled) and asserts no element under `main` has computed opacity < 1 after 3 s.
2. **320 px wide phones** → no sideways page scroll from the hero headline, phone mockups or the swipe rows. Test: `check-ui.mjs` at 320×700 asserts `document.documentElement.scrollWidth <= 320` on `/`, `/templates`, `/pricing`, `/404`.
3. **Animation smoothness on a slow phone** → no long tasks over 50 ms and no frame gaps over 50 ms while the hero and showcase animate. Test: `check-ui.mjs` with CPU throttling ×4 records `PerformanceObserver('longtask')` and rAF frame gaps for 4 s after load; fails above the limits.
4. **Sample prices leaking to production** → `pnpm --filter @linksmyevent/site deploy:production` exits non-zero while `pricesFinal` is `false`. Test: `src/content/site.test.ts` checks the guard function; Task 7 runs the guard.
5. **Keyboard users** → tabs (radios), billing switch, FAQ, envelope button and every card link reachable with Tab and operable with Enter/Space, with a visible focus ring. Test: `check-ui.mjs` tabs through `/` and asserts the focused element changes through each of those controls and `:focus-visible` outline is not `none`.

---

## File Structure

```
apps/site/
  package.json                      + "test": "vitest run", "check:ui", "check:prices"; + @fontsource-variable/inter-tight
  src/content/site.ts               rewritten content model (no beta; new sections; plans with prices; reviews switch)
  src/content/site.test.ts          content rules (no "beta", prices guard, reviews default off, ids unique)
  src/content/templates.ts          launch set as on the canvas (11 designs) with cover data
  src/content/phones.ts             phone frame data (size, crop offset, matrix3d) for 3 frames
  src/content/phones.test.ts        frame data sanity
  src/lib/prices.ts                 assertPricesFinal(env) guard + formatPrice(paise)
  src/styles/global.css             new tokens, base, utilities, reveal/initial states (final state by default)
  src/layouts/Base.astro            Inter Tight font face + preload; drop Jakarta
  src/components/Header.astro       floating pill nav, mark only
  src/components/Footer.astro       contact, columns, loop logo (lazy), wordmark
  src/components/Logo.astro         static mark (body + sparks paths)
  src/components/RealPhone.astro    real-photo frame + live screen slot (matrix3d)
  src/components/TemplateCover.astro  cover markup per template (393×852 screen)
  src/components/DesignCard.astro   card: phone + name + tag + Preview / Use it
  src/components/home/Hero.astro, Ticker.astro, Showcase.astro, Functions.astro, Numbers.astro,
                     Statement.astro, PhotoScenes.astro, Demo.astro, Reviews.astro, Celebrations.astro,
                     Plans.astro, Faq.astro
  src/scripts/home-ui.ts            tiny state: function picker, envelope, billing switch (no GSAP)
  src/scripts/home-motion.ts        GSAP + ScrollTrigger timelines
  src/pages/index.astro, templates.astro, pricing.astro, 404.astro, contact.astro (restyle), privacy/terms via Legal.astro
  public/phones/phone-front.webp, phone-tilt-left.webp, phone-tilt-right.webp
  public/brand/me-logo-toplight-loop.svg
  scripts/check-ui.mjs              Playwright checks (Review Focus 1, 2, 3, 5 + interactions)
  scripts/check-prices.mjs          runs assertPricesFinal for production deploys
Delete: Questions, Steps, Features, AppSection, CtaBand, EventPageMock, PhoneFrame, TemplatePreview, Marquee, Hero (old), Faq (old) once nothing imports them.
CLAUDE.md, docs/04-design-system.md  design-system sections rewritten to the new tokens
```

---

### Task 1: Content model, no beta, design-system docs

**Files:**
- Modify: `apps/site/src/content/site.ts`, `apps/site/src/content/templates.ts`, `apps/site/package.json`, `CLAUDE.md` (section "Design system"), `docs/04-design-system.md` (tokens + type scale + components list)
- Create: `apps/site/src/lib/prices.ts`, `apps/site/src/content/site.test.ts`

**Interfaces:**
- Produces: `site` (shape below), `templates: readonly TemplateCard[]`, `assertPricesFinal(env: string, pricing: { pricesFinal: boolean }): void` (throws `Error('Plan prices are samples...')` when `env === 'production' && !pricesFinal`), `formatPrice(paise: number): string` (`29900 → '₹299'`, `299000 → '₹2,990'`, `0 → '₹0'`).
- `site` keys added: `hero {tag, headline: string[], sub}`, `showcase {label, heading, sub, tabs: {id, label, templateIds: string[]}[] , allLink}`, `functions {intro, note, items: {name, when, where, dress, coming, pct, bg}[]}`, `numbers {...}`, `statement`, `photoScenes`, `demo`, `reviews {enabled: false, label, heading, sub, items: {quote, name, meta, initials, bg, line, avatar}[]}`, `celebrations {heading, items: string[]}`, `pricing {pricesFinal: false, plans: {id, name, who, monthlyPaise, yearlyPaise, perYearNote, cta, badge?, items: string[]}[] , compare: {row, values: [string,string,string,string]}[], faq}`, `footer {...}`. Copy is taken word-for-word from the canvas boards.
- `TemplateCard` gains `cover: 'ivory'|'marigold'|'mehendi'|'royal'|'chapel'|'kasavu'|'noel'|'balloons'|'ring'|'little-star'|'forever'`, `tag: string`, `previewHref?: string`; ids: `ivory, marigold, mehendi, royal, chapel, kasavu, noel, balloons, ring, little-star, forever` (Royal/Chapel keep `tier`; Plus badge when `tier === 'premium'`: mehendi, royal, ring, forever).

- [ ] **Step 1: Write the failing tests** in `src/content/site.test.ts`:
  - `no beta anywhere`: `expect(JSON.stringify(site).toLowerCase()).not.toContain('beta')`
  - `reviews off by default`: `expect(site.reviews.enabled).toBe(false)`
  - `prices guard`: `expect(() => assertPricesFinal('production', { pricesFinal: false })).toThrow()`; `expect(() => assertPricesFinal('staging', { pricesFinal: false })).not.toThrow()`; `expect(() => assertPricesFinal('production', { pricesFinal: true })).not.toThrow()`
  - `formatPrice`: `formatPrice(29900) === '₹299'`, `formatPrice(299000) === '₹2,990'`, `formatPrice(0) === '₹0'`
  - `plans`: four plans with ids `['free','plus','pro','business']`; free has `monthlyPaise === 0`; plus has `badge`
  - `templates`: 11 unique ids; every showcase tab id list only names existing template ids
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/site test` → FAIL (missing exports/keys).
- [ ] **Step 3: Implement** `prices.ts`, rewrite `site.ts` (remove `beta`, `announcement` beta text, `trust` beta item; sample prices Plus 29900/299000, Pro 69900/699000, Business 199900/1999000 paise; `pricesFinal: false`), update `templates.ts`; add `"test": "vitest run"`; rewrite the design-system sections of `CLAUDE.md` and `docs/04-design-system.md` from the spec table (keep every other section).
- [ ] **Step 4: Run** `pnpm --filter @linksmyevent/site test` → PASS.
- [ ] **Step 5: Commit** `feat(site): new content model without beta, plans with price guard, new design system docs`.

### Task 2: Base layout, fonts, tokens, header, footer, logo

**Files:**
- Modify: `src/layouts/Base.astro`, `src/styles/global.css`, `src/components/Header.astro`, `src/components/Footer.astro`, `src/components/Logo.astro`, `package.json` (+ `@fontsource-variable/inter-tight`, − `@fontsource-variable/plus-jakarta-sans`)
- Create: `public/brand/me-logo-toplight-loop.svg` (owner's file, unchanged)

**Interfaces:**
- Produces: CSS custom properties `--ink --muted --primary --primary-hover --accent --peach --sky --mint --lilac --section --mint-section --surface --line`; utility classes `.btn .btn-primary .btn-ghost .pill .section .wrap` (max-width 1240 px, padding 28 px desktop / 18 px phone); `<Logo size={number} />`; header/footer read `site.nav`, `site.footer`.

- [ ] **Step 1:** Fonts: `@font-face 'Inter Tight'` from `@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2?url`, weight 100–900, `font-display: swap`, preload it; size-adjusted Arial fallback (`'Inter Tight Fallback'`); keep the Cormorant italic preload only on pages with covers (`preloadAccent`), add Cormorant 600/700 normal faces.
- [ ] **Step 2:** `global.css`: tokens above, body `#FFFFFF`/ink, headings weight 500 letter-spacing −0.045 em, focus ring `2px solid var(--ink)` offset 3 px, `.btn` pill 46–58 px, `@media (prefers-reduced-motion: reduce)` disables CSS animations/transitions.
- [ ] **Step 3:** Header = sticky floating pill (canvas "Landing page" header): mark-only logo link, nav (Features, Designs, Pricing, Celebrations), Sign in, primary "Start free"; phone: logo, Start free, menu button that opens a `<dialog>` with the nav.
- [ ] **Step 4:** Footer = canvas footer: heading, round mail button + email, Product/Celebrations/Company columns, loop logo as `<img src="/brand/me-logo-toplight-loop.svg" loading="lazy" decoding="async" width="190" height="110" alt="">`, wordmark, ©.
- [ ] **Step 5: Verify** `pnpm --filter @linksmyevent/site build && node apps/site/scripts/check-site.mjs` → no errors; open `/` at 390 and 1440 px and compare header/footer with the canvas.
- [ ] **Step 6: Commit** `feat(site): Inter Tight, new tokens, floating header and footer`.

### Task 3: Real phones and template covers

**Files:**
- Create: `public/phones/{phone-front,phone-tilt-left,phone-tilt-right}.webp` (from scratchpad `newlook/project/assets/`), `src/content/phones.ts`, `src/content/phones.test.ts`, `src/components/RealPhone.astro`, `src/components/TemplateCover.astro`, `src/components/DesignCard.astro`

**Interfaces:**
- `phones: Record<'front'|'tilt-left'|'tilt-right', { w: number; h: number; dx: number; dy: number; matrix3d: string; src: string }>` — values copied from scratchpad `mock/frames.json` (`phone-front` w 790 h 1624 dx 49 dy 63; `phone-tilt-left` w 1154 h 1884; `phone-tilt-right` w 1274 h 2084; dx/dy and matrix3d exactly as in that file).
- `<RealPhone kind width label? bg fg>` with a default slot = screen content laid out on a 393×852 px box; renders: outer box `width × h*width/w`, inner frame-size box scaled by `width/w`, screen box at `left:-dx; top:-dy` with `transform: matrix3d(...)` and a 61 px radius clip, Dynamic Island, then `<img src alt="" width height loading>` frame on top. `loading="eager"` only when `priority` prop is true.
- `<TemplateCover id={TemplateCard['cover']} names? />` renders the 393×852 cover exactly like the canvas covers (`scripts/mockkit.py` `covers()` + `scripts/guest/themes.py` in the scratchpad are the reference).
- `<DesignCard template={TemplateCard} size='lg'|'sm' />`: tinted backdrop, `RealPhone kind="front"`, name, tag, "Plus" pill for premium, Preview (`previewHref` or `/templates#<id>`), "Use it" (`${site.brand.appUrl}/?design=<id>`).

- [ ] **Step 1: Write failing tests** `phones.test.ts`: each matrix3d splits into 16 finite numbers; `w,h > 0`; each `src` file exists in `public/` and is ≤ 60 KB.
- [ ] **Step 2: Run** → FAIL. **Step 3:** implement data + components. **Step 4: Run** → PASS.
- [ ] **Step 5: Verify** a temporary page or the gallery shows all 11 covers in phones; compare with canvas board "Designs gallery" (no gap between screen and bezel at any corner at 1× and 2×).
- [ ] **Step 6: Commit** `feat(site): real phone mockups with live template covers`.

### Task 4: Home page sections and no-GSAP interactions

**Files:**
- Create: `src/components/home/*.astro` (list in File Structure), `src/scripts/home-ui.ts`, `scripts/check-ui.mjs`
- Modify: `src/pages/index.astro`, `package.json` (`"check:ui": "node scripts/check-ui.mjs"`)
- Delete: old section components no longer imported

**Interfaces:**
- Consumes: Tasks 1–3.
- Section order (canvas "Landing page (desktop)"): Hero (3 real phones: tilt-left Ivory, front Marigold, tilt-right Mehendi; no pop-up chips), Ticker, Showcase (radio tabs "Weddings" / "Every celebration", 4 DesignCards each, "See all 11 designs"), Functions (list of 5 + phone card; auto-advance every 2.8 s until the visitor picks; no pinned scroll), Numbers (orange block), Statement, PhotoScenes (arch + garlands, haldi, WhatsApp bubble), Demo (envelope opens to invitation), Reviews (only if enabled), Celebrations, Plans (monthly/yearly switch, 4 cards, payment note), FAQ (`<details>`), Ticker (reverse), Footer.
- `home-ui.ts` exports `init(): void`; uses `data-*` hooks: `[data-fn-list] button[data-fn]`, `[data-fn-card]`, `[data-envelope]`, `[data-billing] input[name=billing]`, `[data-price-monthly]/[data-price-yearly]`. Billing is radio inputs; CSS shows the matching price, the script only stops the functions auto-advance.

- [ ] **Step 1: Write the failing UI checks** in `scripts/check-ui.mjs` (Playwright, against `astro preview` on 4321): (a) Review Focus 1 three modes on `/`; (b) Review Focus 2 at 320 px; (c) showcase: clicking "Every celebration" shows Kasavu card and hides Ivory; (d) billing: clicking Monthly shows `₹299` in the Plus card, Yearly shows `₹2,990`; (e) envelope: clicking "Open the invitation" shows "Reply to the invitation" within 2 s; (f) Review Focus 5 keyboard walk.
- [ ] **Step 2: Run** `pnpm --filter @linksmyevent/site build && pnpm --filter @linksmyevent/site check:ui` → FAIL.
- [ ] **Step 3: Implement** the sections and `home-ui.ts`; wire `index.astro` (load `home-ui` immediately, `home-motion` on idle as today).
- [ ] **Step 4: Run** build + `check:ui` + `check-site.mjs` → PASS.
- [ ] **Step 5: Commit** `feat(site): new home page sections`.

### Task 5: GSAP motion (smooth)

**Files:**
- Modify: `src/scripts/home-motion.ts`, `scripts/check-ui.mjs` (+ smoothness check), `.size-limit.cjs` (unchanged limits)

**Interfaces:**
- `run(): void` in `home-motion.ts`. Timelines (all `gsap.from`, so the HTML final state is the default): hero words rise (stagger 0.06, 0.9 s, `power3.out`), pill and icon stack pop (`back.out(1.6)`), three phones rise and settle (1.2 s, stagger 0.12) then a gentle float (`yoyo`, 6 s, `sine.inOut`); showcase cards and every section heading reveal with `ScrollTrigger` (`start: 'top 85%'`, once); numbers count up once on enter; card hover lift stays CSS. Use `gsap.matchMedia()` so desktop-only motion never runs on phones; `will-change` set by GSAP only while tweening; pause float tweens when `document.hidden`.

- [ ] **Step 1: Add the failing check** (Review Focus 3) to `check-ui.mjs`: CPU throttle rate 4 via CDP `Emulation.setCPUThrottlingRate`, collect long tasks and rAF gaps for 4 s after `load` on `/` at 390×844 and 1440×900; fail if any long task > 50 ms or any frame gap > 50 ms after the first 500 ms.
- [ ] **Step 2: Run** → note results (old script may already pass; the check must exist before the new motion).
- [ ] **Step 3: Implement** `home-motion.ts` as above.
- [ ] **Step 4: Run** build, `check:ui`, `check:size` → PASS (home-motion ≤ 60 KB gzip).
- [ ] **Step 5: Commit** `feat(site): smooth GSAP motion for the new home`.

### Task 6: Designs gallery, pricing, 404, contact and legal

**Files:**
- Modify: `src/pages/templates.astro`, `src/scripts/templates.ts`, `src/pages/pricing.astro`, `src/pages/404.astro`, `src/pages/contact.astro`, `src/layouts/Legal.astro`, `scripts/check-ui.mjs`

**Interfaces:**
- Gallery: filter chips = radio inputs (All, Weddings, Engagement, Birthdays, Festivals, Baby showers, Anniversaries) with counts; `DesignCard` grid 3 columns desktop / 2 columns phone; live count text `aria-live="polite"`.
- Pricing: `Plans` component reused (h1 variant), compare table rows from `site.pricing.compare`, payment FAQ.
- 404: logo, "This page isn’t here", two buttons (canvas board "Page not found").

- [ ] **Step 1: Add failing checks:** gallery filter "Festivals" leaves exactly 2 cards; pricing has one `<table>` with 4 plan columns; 404 has one `<h1>`; 320 px no sideways scroll on all three.
- [ ] **Step 2: Run** → FAIL. **Step 3:** implement. **Step 4: Run** build, `check:ui`, `check-site.mjs`, `check:links` → PASS.
- [ ] **Step 5: Commit** `feat(site): designs gallery, pricing, 404 and legal in the new look`.

### Task 7: Full verification, price guard, push

**Files:**
- Create: `scripts/check-prices.mjs`; Modify: `package.json` (`"check:prices"`, and `deploy:production` runs it first)

- [ ] **Step 1:** `deploy:production` = `node scripts/check-prices.mjs production && astro build && wrangler deploy --env production`; run `node apps/site/scripts/check-prices.mjs production` → exits 1 with the sample-prices message.
- [ ] **Step 2: Run everything:** `pnpm --filter @linksmyevent/site test`, `typecheck`, `build`, `check:seo`, `check:size`, `check:ui`, `check:links`, `check:lighthouse` → all pass; `pnpm -r test` and `pnpm lint` stay green.
- [ ] **Step 3: Visual check:** screenshots of `/`, `/templates`, `/pricing`, `/404` at 390 and 1440 px side by side with the canvas boards; fix any mismatch.
- [ ] **Step 4: Commit and push** to `claude/hopeful-maxwell-5yiqh4`; report results to the owner (staging deploy only after their OK; production waits for real prices).
