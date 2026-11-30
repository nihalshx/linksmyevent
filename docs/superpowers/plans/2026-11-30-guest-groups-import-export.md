# Guest Groups, Import and Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests get one optional group; couples add many guests from an Excel/CSV file or their phone's contacts, and download the guest list (Excel) and a caterer's headcount (WhatsApp text or a printable page).

**Architecture:** A new pure package `@linksmyevent/sheets` reads CSV/xlsx and writes xlsx on top of `fflate`, and guesses which column is which. The app reads the file on the phone and sends cleaned rows; the API normalises phones, skips duplicates, finds or makes groups and saves (or only counts, for the check screen). The API builds the Excel export; the app builds the headcount page and text.

**Tech Stack:** TypeScript, fflate 0.8.2, Zod, Drizzle + D1, Hono, React, Vitest, Playwright, openpyxl (test fixture and read-back only).

**Spec:** `docs/superpowers/specs/2026-11-30-guest-groups-import-export-design.md`

## Global Constraints

- One group per guest; no tags. Group names: trimmed, at most 40 characters, matched case-insensitively per event.
- Import: 1–2000 rows a call; phones through `normalizePhone` (+91 default); unreadable phone → saved with no phone; duplicates = same phone already on the list or earlier in the file, or (no phone) the same name case-insensitively.
- The caterer's headcount (text and page) never contains a guest's name or phone number.
- No new outside dependency except moving `fflate` (already used, MIT, 0.8.2) into `@linksmyevent/sheets`; the app loads the package only on the Add many screen (dynamic `import()`).
- Never log guest names or phones. API errors `{ error: { code, message } }` in plain words.
- UI words as in the spec ("Add many", "Download", "Guest list (Excel)", "Headcount for the caterer", "Send on WhatsApp", "Save as PDF"); pills, 44 px targets, phone first.
- Commits end with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and
  `Claude-Session: https://claude.ai/code/session_013mpb7FD2Y1w3tHhw2VjaNN`

## Review Focus

1. A CSV saved by Excel as "Unicode text" (UTF-16 LE with BOM, tab-separated) must read with names intact. Test in Task 1.
2. A phone stored by Excel as a float (`<v>9.87654321E9</v>`, or `9876543210.0`) must come out as `9876543210`. Test in Task 1.
3. More than 2000 rows must be refused in plain words with nothing saved. Tests in Tasks 3 and 5.
4. The same person twice in one file with different number formatting (`98765 43210`, `+91 98765 43210`) must be added once. Test in Task 3.
5. Group names differing only in case or spaces (`bride's side`, `Bride's Side `) must be one group. Test in Task 3.

---

### Task 1: `@linksmyevent/sheets`: read CSV and xlsx, write xlsx

**Files:**
- Create: `packages/sheets/package.json` (name `@linksmyevent/sheets`, `"type":"module"`, exports `"."` → `./src/index.ts`, dependency `fflate: 0.8.2`, scripts `test`/`typecheck` like `packages/content`), `tsconfig.json` (as content's), `src/index.ts`, `src/csv.ts`, `src/xlsx-read.ts`, `src/xlsx-write.ts`, `src/read-sheet.ts`
- Create: `packages/sheets/test/fixtures/make-messy.py` (openpyxl; writes `messy-300.xlsx` and `messy-300.expected.json`), the two generated files (committed), `packages/sheets/test/read.test.ts`, `packages/sheets/test/write.test.ts`
- Modify: root `pnpm-lock.yaml` via `pnpm install`

**Interfaces:**
- Produces:
  - `type Table = string[][]` (rows of cells; missing cells `''`; trailing empty rows dropped)
  - `readCsv(text: string): Table`
  - `readXlsx(bytes: Uint8Array, sheet = 0): Table` (the nth sheet in workbook order; the first by default)
  - `class SheetError extends Error { code: 'old_xls' | 'not_a_sheet' | 'empty' }`
  - `readSheet(fileName: string, bytes: Uint8Array): Table` — xlsx by the zip magic `PK\x03\x04`; `.xls` magic `D0 CF 11 E0` → `old_xls`; otherwise text decoded by BOM (UTF-8 / UTF-16 LE / UTF-16 BE, default UTF-8) → `readCsv`; nothing in it → `empty`
  - `writeXlsx(sheets: { name: string; rows: (string | number)[][] }[]): Uint8Array`

- [ ] **Step 1: The fixture.** `make-messy.py` (run with `python3 -I`; deterministic, no randomness) builds one sheet: A1 a title "Meera & Arjun — guest list" merged over A1:G1, row 2 blank, row 3 headings `Sl. No`, `Guest Name`, `Mobile No.`, `No. of guests`, `Side`, `Remarks`, `Email`; then 300 guest rows with a blank row after every 50, then a row `Total` with a count. Names mix English, Malayalam (`അനുപമ`) and Hindi (`अनीता`), some with doubled and edge spaces. Phones cycle: an integer cell `9876500001`, a float cell `9876500002.0`, `"98765 00003"`, `"098765-00004"`, `"+91 98765 00005"`, `"91 9876500006"`, `"+971 50 123 4567"`, `"12345"` (bad), empty, `"98765 00010 / 91234 50010"` (two numbers). Rows 291–300 reuse the phones of rows 1–10 written in another format. People cells: `2`, `"3 people"`, empty, `"2+1"`, `0`. Side: `Bride`, `Groom`, `bride's friends`, `Bride's Friends `, empty. The expected JSON lists, per data row in order, `{ name, phone (raw text as a reader should return it), partySize, group, notes }` plus `"normalised"` phones (E.164 or null) and `"counts": { rows, skippedRows, uniqueAdds }`, computed in Python independently of our code.

- [ ] **Step 2: Write the failing tests** (`read.test.ts`):
  - `reads every cell of the messy Excel file by position` — `readXlsx(messy)`: row 0 `['Meera & Arjun — guest list', '', …]`, row 2 the seven headings, the data rows equal the expected JSON's raw values; the float phone reads `9876500002`; Malayalam and Hindi names exact.
  - `reads Excel's float notation for big numbers` — a hand-built workbook (via `writeXlsx` is not allowed here: build the XML zip inline with fflate) whose cell is `<v>9.87654321E9</v>` reads `9876543210`.
  - `reads CSV: quotes, commas, line breaks, semicolons, tabs, BOM` — `'﻿Name;Phone\n"Rao, Ravi";"98765 43210"\n"A ""B"" C";\r\n'` → `[['Name','Phone'],['Rao, Ravi','98765 43210'],['A "B" C','']]`; a tab file splits on tabs.
  - `reads a UTF-16 CSV saved by Excel` — `readSheet('list.txt', utf16le-with-BOM bytes of "Name\tPhone\nഅനു\t98765 43210")` → `[['Name','Phone'],['അനു','98765 43210']]`.
  - `explains old .xls files and non-sheets` — `D0 CF 11 E0 …` → `SheetError` code `old_xls`; a PNG header → `not_a_sheet`; empty → `empty`.
  `write.test.ts`:
  - `writes sheets that read back the same` — `readXlsx(writeXlsx([{ name: 'Guests', rows: [['Name', 'People'], ['അനു & Ravi <3', 2]] }]))` equals `[['Name','People'],['അനു & Ravi <3','2']]`.
  - `writes files real spreadsheet software opens` (skipped when `python3 -I -c "import openpyxl"` fails) — openpyxl loads the file, sees sheets `Guests` and `Headcount`, cell B2 `2` as a number, A1 bold.

- [ ] **Step 3: Run to verify they fail**

Run: `pnpm install && pnpm --filter @linksmyevent/sheets test`
Expected: FAIL (modules missing).

- [ ] **Step 4: Implement.** xlsx read: unzip with `unzipSync`, decode XML as UTF-8, read `xl/workbook.xml` first `<sheet r:id>` → `xl/_rels/workbook.xml.rels` target; shared strings from `xl/sharedStrings.xml` (`<si>` → all its `<t>` joined); cells by `r` (column letters → index); `t="s"`, `t="inlineStr"`, `t="b"`, `t="str"`, numbers (`Number(v)`, printed without exponent or trailing `.0` when it is a whole number); entities `&amp; &lt; &gt; &quot; &apos; &#n; &#xh;`. Regex over the XML is fine (machine-written). Write: `[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml` (fonts: normal + bold), one `xl/worksheets/sheetN.xml` per sheet with inline strings (escaped) and numbers; sheet names cut to 31 characters without `[]:*?/\`.

- [ ] **Step 5: Run to verify they pass**

Run: `pnpm --filter @linksmyevent/sheets test && pnpm --filter @linksmyevent/sheets typecheck`
Expected: all pass (openpyxl test runs, not skipped, in this container).

- [ ] **Step 6: Commit**

```bash
git add packages/sheets pnpm-lock.yaml
git commit -m "feat(sheets): read CSV and Excel files, write Excel files"
```

---

### Task 2: Which column is which, and rows to guests

**Files:**
- Create: `packages/sheets/src/guests.ts` (exported from `src/index.ts`)
- Test: `packages/sheets/test/guests.test.ts`

**Interfaces:**
- Consumes: `Table`, `readXlsx`, the fixture from Task 1.
- Produces:
  - `type Field = 'name' | 'surname' | 'phone' | 'people' | 'group' | 'notes'`
  - `interface Mapping { headerRow: number | null; columns: Partial<Record<Field, number>> }`
  - `interface ColumnInfo { index: number; label: string; samples: string[] }` (label = the heading, or `Column A`…; up to 2 non-empty samples from data rows)
  - `guessColumns(table: Table): { mapping: Mapping; columns: ColumnInfo[] }`
  - `interface ImportGuest { name: string; phone?: string; partySize: number; group?: string; notes?: string }`
  - `rowsToGuests(table: Table, mapping: Mapping): { guests: ImportGuest[]; skipped: number }`
  - `MAX_IMPORT = 2000`

- [ ] **Step 1: Write the failing tests**
  - `finds the heading row under a title and guesses the columns` — on the fixture: `headerRow: 2`, columns `{ name: 1, phone: 2, people: 3, group: 4, notes: 5 }`; `Sl. No` and `Email` unmapped.
  - `turns the messy rows into guests` — `rowsToGuests(fixture, guessed)` equals the expected JSON entries (names trimmed and spaces collapsed, raw phones, people `"3 people"`→3, `""`→1, `"2+1"`→2, `0`→1, groups trimmed), `skipped` = blank-name rows + the Total row = expected `skippedRows`.
  - `works without a heading row` — `[['Ravi', '98765 43210'], ['Anu', '']]`: `headerRow: null`, labels `Column A`, `Column B`, both rows are guests.
  - `joins a separate surname` — headings `First Name, Last Name, Phone` → names `Ravi Kumar`.
  - `knows Hindi and Malayalam headings` — `नाम`, `मोबाइल` / `പേര്`, `ഫോൺ` map to name and phone.
  - `cuts names to 80 and groups to 40 characters`.

- [ ] **Step 2: Run to verify they fail** — `pnpm --filter @linksmyevent/sheets test -- guests` → FAIL (module missing).

- [ ] **Step 3: Implement.** Heading row = first of the first 10 rows with a cell matching a heading word; check in this order per cell so "No. of guests" is people, not name: ignore (`^(s\.?|sl\.?|sr\.?)\s*no\.?$`, `^#$`, `serial`, `email`), people (`no\.? of`, `number of`, `count`, `pax`, `persons`, `people`, `members`, `adults`), surname (`last name`, `surname`, `family name`), phone (`phone`, `mobile`, `mob`, `contact`, `whatsapp`, `cell`, `फोन`, `मोबाइल`, `ഫോൺ`, `മൊബൈൽ`), name (`name`, `guest`, `naam`, `नाम`, `പേര്`), group (`group`, `side`, `relation`, `category`), notes (`note`, `remark`, `comment`). No heading row → name = the column with the most non-numeric text, phone = the column whose cells mostly hold 10+ digits. Skip rows whose name is empty or matches `^(grand\s*)?(sub\s*)?total$`.

- [ ] **Step 4: Run to verify they pass** — `pnpm --filter @linksmyevent/sheets test && pnpm --filter @linksmyevent/sheets typecheck` → PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat(sheets): guess guest columns and read guests from a sheet"`

---

### Task 3: Groups, import and export in the API

**Files:**
- Modify: `packages/db/src/app-queries.ts` (groups, `GuestView.group`, `importGuests`), `packages/db/src/queries.ts` (`RsvpSummary.foodPerFunction`)
- Modify: `workers/api/src/routes/guests.ts`, `workers/api/package.json` (depend on `@linksmyevent/sheets`)
- Create: `workers/api/src/guest-export.ts`
- Test: `packages/db/test/queries.test.ts`, create `workers/api/test/guest-import.test.ts`

**Interfaces:**
- Consumes: `readXlsx`, `rowsToGuests`, `guessColumns`, `writeXlsx` (tests and export), `normalizePhone`.
- Produces (db):
  - `GuestView.group: string | null`
  - `groupIdFor(db: DB, eventId: string, name: string | null | undefined): Promise<string | null>` (trim, empty → null, case-insensitive find, else create `grp_`)
  - `addGuest` / `updateGuest` input gains `group?: string | null`
  - `interface CleanGuest { name: string; phone: string | null; partySize: number; group: string | null; notes: string | null }`
  - `importGuests(db: DB, eventId: string, rows: CleanGuest[], opts: { dryRun: boolean }): Promise<{ added: number; alreadyOnList: number; names: string[] }>` (`names` = first five to be added)
  - `RsvpSummary.foodPerFunction: Record<string, Record<string, number>>` (people coming per function per food)
- Produces (HTTP):
  - `GET /v1/events/:id/guests` → also `groups: string[]` (in use, A–Z), each guest `group`, `summary.foodPerFunction`
  - `POST /v1/events/:id/guests/import` (editor) body `{ guests: ImportGuest[] (1..2000), dryRun?: boolean }` → `200 { added, alreadyOnList, unreadablePhones, names }`; over 2000 → `400 too_many` "That's more than 2000 guests. Split the file and add it in parts."
  - `GET /v1/events/:id/guests/export.xlsx` (viewer) → the workbook, `Content-Disposition: attachment; filename="<slug>-guests.xlsx"`, `Cache-Control: no-store`
  - `guestWorkbook(content: EventContent, data: { guests: GuestView[]; fromPage: ReplyView[]; summary: RsvpSummary }): { name: string; rows: (string | number)[][] }[]` in `guest-export.ts`

- [ ] **Step 1: Write the failing tests**
  db: `foodPerFunction counts people per function and food`; `groupIdFor matches groups whatever the case and spaces` (`bride's side` and `Bride's Side ` → one id); `importGuests skips phones already on the list and repeats in the rows, and saves nothing on a dry run`.
  API (`guest-import.test.ts`, `testApi` helper, a published event):
  - `adds the messy Excel file with the right counts` — read the fixture with `readXlsx` + `guessColumns` + `rowsToGuests`, 5 guests already on the list share fixture phones; dry run returns `added` = expected `uniqueAdds - 5`, `alreadyOnList` = repeats + 5, `unreadablePhones` = the expected count, and the list is unchanged; the real import adds the same number; every saved phone equals the expected `normalised` value.
  - `adds the same person once when the file writes their number two ways`.
  - `refuses more than 2000 rows and saves nothing` — 2001 rows → 400 `too_many`.
  - `keeps a group per guest and lists the groups in use` — create with `group: "bride's side"`, another with `"Bride's Side "` → one group in `groups`; PATCH `group: null` clears it.
  - `lets only editors import, and only on their own events` — a stranger gets 404.
  - `downloads an Excel file with the guests and a headcount` — 200, `content-disposition` with `-guests.xlsx`; `readXlsx` of the body: sheet 1 headings start `Name, Phone, Group, People invited, Reply, People coming, Food`, then one column per function, `Notes`, `Message`; `readXlsx(body, 1)` (the Headcount sheet) has one row per function whose People coming equals `summary.perFunction[fn].coming`, and food columns matching `foodPerFunction`.

- [ ] **Step 2: Run to verify they fail** — `pnpm --filter @linksmyevent/db test && pnpm --filter @linksmyevent/api exec vitest run test/guest-import.test.ts` → FAIL.

- [ ] **Step 3: Implement.** Import route: Zod-parse, normalise phones (count unreadable), map to `CleanGuest`, call `importGuests`; inserts in chunks of 10 rows per statement inside `db.batch` (D1 allows 100 bound parameters per statement). Export: `guestWorkbook` → `writeXlsx`; reply words `Coming`, `Not coming`, `Maybe`, `Waiting`; per-function cells `Coming` / `Can't come` / blank; page replies not on the list follow with Group `Replied on the page`.

- [ ] **Step 4: Run to verify they pass** — `pnpm --filter @linksmyevent/db test && pnpm --filter @linksmyevent/api test && pnpm --filter @linksmyevent/api typecheck` → all pass.

- [ ] **Step 5: Commit** — `git commit -m "feat(api): guest groups, import many guests, download the guest list"`

---

### Task 4: Groups in the couple app

**Files:**
- Modify: `apps/app/src/lib/types.ts`, `apps/app/src/routes/Guests.tsx`, `apps/app/src/styles/app.css`
- Create: `e2e/guest-import.mjs`; Modify: root `package.json` (`"e2e:import": "node e2e/with-stack.mjs node e2e/guest-import.mjs"`)

**Interfaces:**
- Consumes: Task 3's `group`, `groups`, `summary.foodPerFunction`.
- Produces: `Guest.group: string | null`; `GuestsResponse.groups: string[]`; `GuestsResponse.summary.foodPerFunction: Record<string, Record<string, number>>`; Guests screen state `group` (`'all'` or a name) from `?group=`.

- [ ] **Step 1: Write the failing end-to-end test** `e2e/guest-import.mjs` (sign up and make a page live as `e2e/plus-lock.mjs` does, with two functions, Haldi and Wedding, at 390 × 844): add "Lakshmi Aunty" with group "Bride's side" and phone `98765 00001`, "Ravi" with group "Groom's side" and phone `98765 00003` (the fixture's rows 1 and 3, so Task 5's import finds them already on the list); the group chips show `Bride's side 1` and `Groom's side 1`; picking `Bride's side` lists only Lakshmi and the remind button reads `Remind 1 waiting on WhatsApp`; the guest sheet suggests existing groups (`datalist` holds both names). Run: `node e2e/with-stack.mjs node e2e/guest-import.mjs` → FAIL at the group field.

- [ ] **Step 2: Implement.** Guest sheet: `TextField` "Group (optional)" with `list` pointing at a `<datalist>` of `groups`, `maxLength={40}`, sent as `group` (empty → null). Guests screen: when `groups.length > 0`, a second `.chips` row with `aria-label="Group"`: "All groups" and one chip per group with its count; the shown list, the status chip counts and `waitingWithPhone` (the remind run) follow the chosen group; the row's small line shows the group.

- [ ] **Step 3: Run until it passes** — the e2e prints "Guest import flow passed" for this part; `pnpm --filter @linksmyevent/app typecheck` clean.

- [ ] **Step 4: Commit** — `git commit -m "feat(app): a group per guest; filter and remind by group"`

---

### Task 5: Add many: from a file or the phone's contacts

**Files:**
- Create: `apps/app/src/routes/AddGuests.tsx`; Modify: `apps/app/src/main.tsx` (route `/guests/add`), `apps/app/package.json` (depend on `@linksmyevent/sheets`), `apps/app/src/routes/Guests.tsx` (an "Add many" button beside "Add guest"), `apps/app/src/styles/app.css`
- Test: extend `e2e/guest-import.mjs`

**Interfaces:**
- Consumes: Task 2's `readSheet`, `guessColumns`, `rowsToGuests`, `MAX_IMPORT` (dynamic import); Task 3's import route.

- [ ] **Step 1: Extend the e2e (failing):** "Add many" → "From a file" → set the file input to `packages/sheets/test/fixtures/messy-300.xlsx` → the column screen shows `Guest Name`, `Mobile No.`, `No. of guests`, `Side` pre-selected with two samples each → Continue → the check screen shows `<expected adds> guests to add`, `<n> already on your list` (Lakshmi and Ravi from Task 4 share the fixture's first and third numbers), `<n> numbers we couldn't read` → "Add <n> guests" → Guests shows the toast "<n> guests added" and the count. Also: a `.xls` header file shows "This is an old Excel file. Save it as .xlsx or CSV and try again."; the contacts choice is absent in Chromium desktop (no `navigator.contacts`).

- [ ] **Step 2: Implement** `AddGuests` as three steps in one route (state, back button returns a step): choose (two big buttons; contacts only when `'contacts' in navigator && 'ContactsManager' in window`), columns (a `select` per field: Name (required), Phone, How many people, Group, and Surname only when guessed; samples under each), check (dry run, then the real import). Contacts: `navigator.contacts.select(['name', 'tel'], { multiple: true })` → `ImportGuest`s → check screen. Errors: `old_xls` → the words above; `not_a_sheet` → "This isn't an Excel or CSV file."; `empty` → "This file is empty."; no name column chosen → "Choose the column with the names."; over 2000 → "That's more than 2000 guests. Split the file and add it in parts."

- [ ] **Step 3: Run until it passes** — e2e passes; `pnpm --filter @linksmyevent/app typecheck && pnpm --filter @linksmyevent/app build` clean; the main bundle has no `fflate` (the build's chunk list shows sheets in its own chunk).

- [ ] **Step 4: Commit** — `git commit -m "feat(app): add many guests from an Excel or CSV file, or the phone's contacts"`

---

### Task 6: Download: the Excel list and the caterer's headcount

**Files:**
- Create: `apps/app/src/routes/Headcount.tsx`, `apps/app/src/lib/download.ts`; Modify: `apps/app/src/main.tsx` (route `/guests/headcount`), `apps/app/src/lib/words.ts` (`headcountText`), `apps/app/src/routes/Guests.tsx` (Download button + sheet), `apps/app/src/styles/app.css` (print styles)
- Modify: `docs/status.md`, `docs/04-design-system.md`, `docs/phase-2-launch.md` (2.7 done)
- Test: extend `e2e/guest-import.mjs`

**Interfaces:**
- Consumes: Task 3's export route and `foodPerFunction`.
- Produces: `downloadFile(url: string, fileName: string): Promise<void>` (fetch with credentials → blob → a temporary `<a download>`); `headcountText(c: EventContent, summary: GuestsResponse['summary']): string` — e.g. `Meera & Arjun — headcount (updated 30 Nov, 4:10 pm)\n\nHaldi, Sat 6 Mar\n12 coming: Vegetarian 8, Non-vegetarian 4\n\nWedding, Sun 7 Mar\n…`; a function with no replies says `No replies yet`.

- [ ] **Step 1: Extend the e2e (failing):** Download → "Guest list (Excel)" saves a file named `<slug>-guests.xlsx` (Playwright `waitForEvent('download')`) whose first row starts `Name`; "Headcount for the caterer" opens `/guests/headcount` with one card per function and the total; the page's text contains no guest name or phone from the list; "Send on WhatsApp" `href` starts `https://wa.me/?text=` and decodes to the same counts; print media (`page.emulateMedia({ media: 'print' })`) hides the tab bar and the buttons; `checkLook` passes on the headcount page.

- [ ] **Step 2: Implement** the Download sheet (two rows), `downloadFile`, `Headcount` (event names, then per function: name, day and time in the event's time zone, venue, people coming and the food split from `foodPerFunction`, then the total; "Updated <date, time>"; buttons "Send on WhatsApp" and "Save as PDF" → `window.print()`), `headcountText`, print CSS (`@media print`: hide `.tabbar`, `.sidebar`, buttons; plain white page).

- [ ] **Step 3: Run until it passes, then the whole flow** — `node e2e/with-stack.mjs node e2e/guest-import.mjs` → "Guest import flow passed"; then `node e2e/with-stack.mjs node e2e/couple-flow.mjs` → "Couple flow passed".

- [ ] **Step 4: Docs** — status: Phase E step 2.7 done with the spec path and `pnpm e2e:import`; design system: Guests row mentions groups, Add many and Download; phase-2: 2.7 marked done.

- [ ] **Step 5: Commit and push**

```bash
git commit -m "feat(app): download the guest list and the caterer's headcount"
git push -u origin claude/hopeful-maxwell-5yiqh4
```
