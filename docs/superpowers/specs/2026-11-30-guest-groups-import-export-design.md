# Guest groups, import and export (phase 2, task 2.7)

Date: 30 Nov 2026. Owner approved the plan in chat ("Ok").

## Why

Couples arrive with their guest list already in Excel, a family WhatsApp list or their phone's contacts.
Typing 300 names one by one is where they give up. And on the day before each function the caterer
asks "how many, how many veg?", which today means counting by hand. Groups ("Bride's side", "Office
friends") let a family split the work and remind one side at a time.

## Owner's decisions

- **Groups:** one group per guest, picked or typed in the guest's sheet. No tags (two near-identical ideas
  confuse parents). The Guests screen filters by group; "Remind on WhatsApp" reminds the group shown.
- **Add many:** a new "Add many" button on Guests, three ways in:
  - an Excel (.xlsx) or CSV file: one screen asks which column is the name, phone, how many people and
    group (already guessed from the headings), then a check screen: "248 guests to add · 31 already on your
    list (skipped) · 6 numbers we couldn't read (added without a number)" and one button;
  - phone contacts (pick several at once), only where the browser allows it (Android Chrome);
  - phone numbers cleaned to +91 automatically; the same phone number is never added twice.
- **Download:**
  - Guest list (Excel): every guest with phone, group, people, reply, food and a column per function; a second
    sheet with the headcount.
  - Headcount for the caterer: per function, people coming and the food split, no names or phone numbers
    (safe to forward); sent as a ready WhatsApp message, or saved as PDF from a printable page.
- **How:** the file is read on the phone; the server checks and saves every row; guest pages do not change.
- **Done when:** a messy 300-row Excel file (blank rows, mixed phone formats, duplicates, extra columns)
  imports correctly.

## Non-goals

- Tags, several groups per guest, renaming or merging groups (a guest's group is changed one by one).
- Old binary Excel files (.xls), Numbers files, Google Sheets links: "Save it as .xlsx or CSV" message.
- iPhone contact picking (Safari does not offer it).
- A PDF file made by us (the phone's print menu saves the page as PDF, in any language's script).
- Sending anything to guests or caterers ourselves (CLAUDE.md: no bulk WhatsApp).

## Anti-goals

- An import that silently loses or mangles names (Malayalam/Hindi names, "Mr. & Mrs.", long family names).
- A guest added twice because the file wrote their number differently.
- The caterer's sheet carrying anyone's name or phone number.
- Guest names or phones in our logs (golden rule 7).

## Approaches considered

1. **Our own small Excel/CSV reader and writer on `fflate` (chosen).** fflate (MIT, ~8 KB) is already in the
   project; an .xlsx file is a zip of XML. A focused module reads the first sheet and writes simple sheets.
   No new outside code; fully tested, including against files made by real Excel software (openpyxl).
2. **`read-excel-file` + `write-excel-file`.** Well known, but four more packages come with them and the
   latest reader release is 11 days old.
3. **SheetJS.** Complete but large, and current versions are only on their own server, not npm.

## Design

### A shared package: `packages/sheets` (`@linksmyevent/sheets`)

Pure TypeScript, no Node or DOM APIs (runs in the app and in the API Worker), tested with Vitest.

- `readCsv(text): string[][]`: commas, semicolons or tabs (whichever the first line has most of), quoted
  fields with commas and line breaks, `""` escapes, a leading BOM dropped, `\r\n` or `\n`.
- `readXlsx(bytes): string[][]`: the workbook's first sheet (via `xl/workbook.xml` and its rels): shared
  strings (plain and rich text), inline strings, numbers (as written, e.g. `9876543210`), booleans; cells
  placed by their reference (`C7`), so gaps stay gaps; XML entities decoded. Not an .xlsx → a clear error.
- `writeXlsx(sheets: { name, rows }[]): Uint8Array`: inline strings and numbers, a bold first row, minimal
  styles; opens in Excel, Google Sheets and WPS (checked by reading it back with openpyxl in a test).
- `guessColumns(rows)`: finds the heading row in the first 10 rows (the first row with a recognised heading
  word; none → no heading row, columns named "Column A…" with sample values) and guesses the name, phone,
  people, group and notes columns from heading words in English (and common Hindi/Malayalam words).
- `rowsToGuests(rows, mapping)`: one entry per data row: name (trimmed, spaces collapsed, at most 80
  characters; a separate surname column next to a first-name column is joined), raw phone text, people
  (first whole number, 1–20, blank → 1), group (at most 40 characters), notes. Rows with no name, and
  "Total" rows, are skipped and counted.

### Data and API

- Groups use the existing `guest_groups` table and `guests.group_id` (no migration). A group is found by
  name for the event (case-insensitive) or made; groups with no guests are simply not listed.
- `GET /v1/events/:id/guests`: each guest gains `group: string | null`; the answer gains `groups: string[]`
  (in use, A–Z) and `summary.foodPerFunction: Record<functionId, Record<food, people>>`.
- `POST /v1/events/:id/guests` and `PATCH …/:guestId` take `group` (text up to 40, or null to clear).
- `POST /v1/events/:id/guests/import` (editor): `{ guests: [{ name, phone?, partySize?, group?, notes? }]
  (1–2000), dryRun?: boolean }` → `{ added, alreadyOnList, unreadablePhones, guests? }`. Phones go through
  `normalizePhone` (+91 default); unreadable ones are kept as no phone. Duplicates: the same phone already on
  the list or earlier in the file; with no phone, the same name (case-insensitive). With `dryRun` nothing is
  saved. Rows are written in batches that fit D1's limits.
- `GET /v1/events/:id/guests/export.xlsx` (viewer): sheet "Guests" — Name, Phone, Group, People invited,
  Reply (Coming / Not coming / Maybe / Waiting), People coming, Food, one column per function (Coming /
  Can't come / blank), Notes, Message; replies from people not on the list follow, marked "Replied on the
  page". Sheet "Headcount" — Function, Date, People coming, then one column per food option. File name
  `<link-name>-guests.xlsx`; `Cache-Control: no-store`.

### Couple app

- **Guest sheet:** a "Group (optional)" field with the event's groups suggested as you type.
- **Guests screen:** a second row of chips when groups exist: "All groups", then each group with its count.
  The list, counts and "Remind … waiting on WhatsApp" follow the chosen group.
- **Add many** (`/guests/add`), one question per screen:
  1. "How do you want to add them?" — From a file (Excel or CSV) · From my phone's contacts (only where
     `navigator.contacts` exists).
  2. File: pick it; "Which column is…?" with a select per field (Name required) and two sample values under
     each, pre-filled with the guesses.
  3. Check: the dry-run counts and the first five names; "Add <n> guests"; then back to Guests with
     "<n> guests added".
  Contacts: the phone's picker (several at once), then the same check screen.
  Errors in plain words: not an Excel/CSV file, an .xls file ("Save it as .xlsx or CSV"), no name column,
  more than 2000 rows ("Split the file").
- **Download** (a button on Guests opening a sheet): "Guest list (Excel)" downloads the file;
  "Headcount for the caterer" opens `/guests/headcount`: per function its name, date and time, venue,
  people coming and the food split, then the total; "Updated <date, time>". Buttons: "Send on WhatsApp"
  (the same words as text, through the share picker) and "Save as PDF" (the print menu; print styles hide
  the app's bars and buttons).

### Checks (done when)

- The messy fixture (made with openpyxl: a title row above the headings, blank rows, phones as numbers and as
  text with spaces, dashes, +91, 0 and two numbers in one cell, duplicates in the file and against the list,
  extra columns, Malayalam and Hindi names, a "Total" row, 300 data rows) imports with the right counts and
  every name and number exactly as expected.
- CSV and xlsx readers agree on the same data; `writeXlsx` output reads back with openpyxl.
- Import dry run saves nothing; a viewer cannot import; another account's event is refused.
- The export opens and its Headcount sheet matches the Guests screen; the caterer text has no names or phones.
- End to end (`e2e/guest-import.mjs`): add the fixture through the app, filter by a group, remind a group,
  download the Excel, open the headcount page.

## Left to the builder

Exact heading words, the CSV separator rule's tie-break, the sample values shown, chip styling, the print
layout, test names.
