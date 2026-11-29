# Design uploads in admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The design team uploads, previews and publishes designs from admin, with the server re-running the seven checks that need no browser.

**Architecture:** The checker's static checks move onto in-memory files (one code path for `pnpm check` and the API). The API unzips uploads, checks them, merges the designer's browser results and stores the version in review. The page server's sample route renders any version through an API-signed link, framed by admin.

**Tech Stack:** template-kit (Vitest), Hono API + D1/KV (Vitest), render worker, React admin, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-11-29-studio-upload-design.md`

## Global Constraints

- Words: button "Upload a design"; missing report "Run pnpm check before zipping, so the report is inside."; browser checks labelled "from the designer's check".
- Upload limits: zip ≤ 10 MB, ≤ 300 files, ≤ 25 MB unzipped, no absolute or `..` paths.
- Permission: `templates.publish` (super_admin, designer); every upload audited (`template.upload`).
- Preview links expire after one hour; responses for signed previews are `Cache-Control: no-store`.

## Review Focus

1. **A zip with the design inside one folder (`celeste/template.json`)** → accepted (the folder is stripped). Test: Task 2 `accepts a zip with the design in one folder`.
2. **A designer report for another version, or with a browser check failed** → refused, nothing saved. Test: Task 2 `refuses a report for another version` and `refuses a failed browser check`.
3. **Uploading the version that is live** → refused with the existing words. Test: Task 2 `never replaces a live version`.
4. **A signed preview link that expired or was changed** → 404, design not shown. Test: Task 2 `checks the preview link`.
5. **The same design checked by `pnpm check` and by the server** → the same results for checks 1–6 and 8. Test: Task 1 `gives the same results as pnpm check`.

---

### Task 1: The checker works on files in memory

**Files:**
- Create: `packages/template-kit/src/check/core.ts` (`checkFiles(files: Record<string, Uint8Array>, env: CheckEnv): Promise<{ checks: CheckResult[]; bundle: TemplateBundle | null; weightKb?: number }>`, `CheckEnv = { samples: Record<string, EventContent>; photoBytes(id: string, width: number): number; runtimeGzip: number }`), `packages/template-kit/src/bundle-core.ts` (`bundleFromFiles(files): TemplateBundle`), `packages/template-kit/src/server.ts` (`checkUpload(files): Promise<{ checks; bundle; weightKb? }>` with bundled samples, photo sizes and runtime size), `packages/template-kit/sample-photos/sizes.json`
- Modify: `packages/template-kit/src/check/static.ts` (no `node:` imports; gzip via `CompressionStream`), `check/index.ts`, `bundle.ts` (reads the folder, then `bundleFromFiles`), `package.json` (export `./server`)
- Test: `packages/template-kit/test/check.test.ts`, `packages/template-kit/test/server-check.test.ts`

- [ ] **Step 1: Failing tests**: `gives the same results as pnpm check` (Céleste and Simple: `checkUpload(files)` statuses for 1–6, 8 equal `checkTemplate(dir, { browser: false })`, and the same `weightKb`); `knows the sample photos' sizes` (sizes.json equals the files); `counts at least the real page script` (`RUNTIME_GZIP` ≥ the built scripts' gzip size); `server checks import nothing from node`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; existing checker tests stay green.
- [ ] **Step 4:** template-kit tests + typecheck → PASS; `pnpm template:check templates/celeste` → all ten pass.
- [ ] **Step 5:** Commit `refactor(template-kit): one checker for pnpm check and the server`.

### Task 2: The API takes uploads and signs preview links

**Files:**
- Create: `workers/api/src/admin/designs.ts` (routes), `workers/api/src/admin/unzip.ts` (`unzipDesign(bytes): { files } | { problem }`), `workers/api/src/admin/designer-report.ts` (`mergeDesignerReport(server, raw, manifest)`)
- Modify: `packages/db/src/admin-queries.ts` (`saveDesignVersion(db, manifest, report, now)`; `updateTemplateDetails(db, slug, { name, occasions })`), `workers/api/src/routes/public-designs.ts` (signed `version`), `workers/api/src/signed.ts` (`signPreview`/`verifyPreview`), `workers/render/src/app.ts` (`/_demo/:id` passes `version`, `exp`, `sig`; `?sample=`; `no-store` when signed), `workers/render/src/demo.ts` (every sample by name), `packages/renderer/src/security.ts` (admin origins in `frame-ancestors`), `apps/admin/public/_headers` (site origins in `frame-src`)
- Test: `workers/api/test/designs.test.ts`, `workers/render/test/demo.test.ts`

**Interfaces:**
- Consumes: `checkUpload` (Task 1).
- Produces: `POST /v1/admin/designs/upload` (multipart `file`) → 200 `{ design: { id, version, status }, report }` | 400/409/422 `{ error, report? }`; `POST /v1/admin/designs/:slug/preview-link` `{ version }` → `{ url }`; `PATCH /v1/admin/templates/:slug` `{ name?, occasions? }`.

- [ ] **Step 1: Failing tests**: upload passes → version in review + KV bundle + audit; `accepts a zip with the design in one folder`; missing report → 422 with the exact words; `refuses a report for another version`; `refuses a failed browser check`; a failing static check → 422, nothing saved; `never replaces a live version`; moderator → 403; unsafe path → 400; `checks the preview link` (valid → the page server gets that version; expired or altered → 404); details update audited.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement (add `fflate` to the API).
- [ ] **Step 4:** API, render, renderer, db suites + typecheck → PASS.
- [ ] **Step 5:** Commit `feat(api): designers upload designs; signed previews of any version`.

### Task 3: Admin screens

**Files:**
- Create: `apps/admin/src/routes/DesignUpload.tsx`, `apps/admin/src/routes/DesignReview.tsx`, `e2e/studio-upload.mjs`
- Modify: `apps/admin/src/routes/Designs.tsx` (button, "Review" for in-review versions), router, `apps/admin/src/lib/words.ts` (audit words), styles; `package.json` (`e2e:studio`)
- Docs: `docs/03-template-spec.md` (publishing), `docs/status.md`, `docs/04-design-system.md`

- [ ] **Step 1: Failing e2e** `e2e/studio-upload.mjs` (with the stack): copy Simple as `e2e-garden` 0.0.1, run `pnpm template:check` on it, zip it; sign in to admin (2-step) as a designer; Upload a design → ten checks shown, three marked "from the designer's check", "Sent for review"; Review → the preview frame loads `/_demo/e2e-garden?version=0.0.1…`, change sample and width; correct the name; Publish → status Published; a zip without the report shows the exact words.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** e2e → PASS; admin typecheck, lint; admin-flow e2e still passes.
- [ ] **Step 5:** Docs; commit `feat(admin): upload, check, preview and publish designs`; push.
