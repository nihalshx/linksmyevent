/**
 * Guest groups, "Add many" and "Download" (plan 2026-11-30-guest-groups-import-export), end to end:
 *   node e2e/with-stack.mjs node e2e/guest-import.mjs
 *
 * A couple makes a page live, adds two guests in two groups, filters and reminds by group, adds the
 * messy 300-row Excel file, and downloads the guest list and the caterer's headcount.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { checkLook } from './lib/look.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const email = `import-${Date.now()}@example.com`
const fixture = `${root}packages/sheets/test/fixtures/messy-300.xlsx`
const expected = JSON.parse(
  readFileSync(`${root}packages/sheets/test/fixtures/messy-300.expected.json`, 'utf8'),
)
if (!LOG) throw new Error('Set API_LOG to the API dev server log (node e2e/with-stack.mjs runs it)')

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
async function latestCode(after) {
  for (let i = 0; i < 40; i++) {
    const m = [
      ...readFileSync(LOG, 'utf8')
        .slice(after)
        .matchAll(/sign-in code is (\d{3}) (\d{3})/g),
    ].at(-1)
    if (m) return m[1] + m[2]
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('no sign-in code in the API log')
}

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
const page = await context.newPage()

async function addFunction(name, time) {
  await page.click(`.chip-add:has-text("${name}")`)
  await page.fill('label:has-text("Starts") input', time)
  await page.fill('label:has-text("Venue name") input', 'Temple Hall')
  await page.click('button:has-text("Add function")')
  await page.waitForSelector(`.fn-card:has-text("${name}")`)
}

try {
  // ---- sign up and make a page live with two functions ----
  await page.goto(APP)
  await page.waitForURL(/\/signin/)
  const logStart = readFileSync(LOG, 'utf8').length
  await page.click('text=Continue with email')
  await page.fill('input[type=email]', email)
  await page.click('text=Send me a code')
  await page.waitForURL(/\/signin\/code/)
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(logStart))
  await page.waitForURL(/\/make/)
  // New people now start at the designs (owner, 4 Dec 2026). This script still walks the older step-by-step
  // screens at /setup to make its page; moving it to the new steps is on the list in docs/status.md.
  await page.goto(`${APP}/setup`)
  await page.waitForURL(/\/setup/)
  await page.click('button:has-text("Wedding")')
  await page.click('button:has-text("Next")')
  await page.fill('label:has-text("Bride’s name") input', 'Meera')
  await page.fill('label:has-text("Groom’s name") input', 'Arjun')
  await page.fill('label:has-text("The main day") input', '2027-03-10')
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/functions/)
  await addFunction('Haldi', '09:00')
  await addFunction('Wedding', '10:30')
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/link/)
  await page.click('text=Use this link')
  await page.waitForURL(/\/setup\/design/)
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/setup\/ready/)
  const pageUrl = await page.locator('.link-url').getAttribute('href')
  step('signed up and made a page live with two functions')

  // ---- groups ----
  for (const [name, phone, group] of [
    ['Lakshmi Aunty', '98765 00001', 'Bride’s side'],
    ['Ravi', '98765 00003', 'Groom’s side'],
  ]) {
    await page.goto(`${APP}/guests`)
    await page.getByRole('button', { name: 'Add guest', exact: true }).click()
    await page.getByLabel('Name', { exact: true }).fill(name)
    await page.getByLabel('WhatsApp number (optional)').fill(phone)
    await page.getByLabel('Group (optional)').fill(group)
    await page.click('dialog[open] button:has-text("Save guest")')
    await page.getByText(`${name} added`).waitFor()
  }
  await page.goto(`${APP}/guests`)
  const groups = page.getByRole('group', { name: 'Group' })
  await groups.getByRole('button', { name: /Bride’s side\s*1/ }).waitFor({ timeout: 5000 })
  if (!(await groups.getByRole('button', { name: /Groom’s side\s*1/ }).count())) fail('no Groom’s side chip')
  await groups.getByRole('button', { name: /Bride’s side/ }).click()
  const list = page.getByRole('region', { name: 'Guest list' })
  if ((await list.getByText('Lakshmi Aunty').count()) !== 1 || (await list.getByText('Ravi').count()) !== 0)
    fail('the Bride’s side filter does not show only Lakshmi')
  await page
    .getByRole('button', { name: 'Remind 1 waiting on WhatsApp' })
    .waitFor({ timeout: 3000 })
    .catch(() => fail('the remind button does not follow the group'))
  await page.getByRole('button', { name: 'Add guest', exact: true }).click()
  const options = await page
    .locator('dialog[open] datalist option')
    .evaluateAll((os) => os.map((o) => o.value))
  if (options.join('|') !== 'Bride’s side|Groom’s side')
    fail(`the group field suggests ${options.join(', ')}`)
  await page.keyboard.press('Escape')
  step('groups: chips with counts, the list and reminders follow the group, the field suggests groups')

  // ---- add many: from the messy Excel file ----
  const counts = expected.counts
  // Lakshmi and Ravi above share the file's first and third numbers.
  const adds = counts.uniqueAdds - 2
  const onList = counts.inFileRepeats + 2
  await page.goto(`${APP}/guests`)
  await page.getByRole('link', { name: 'Add many' }).click()
  await page.waitForURL(/\/guests\/add/)
  if (await page.getByRole('button', { name: 'From my phone’s contacts' }).count())
    fail('the contacts choice shows where the browser cannot pick contacts')
  const dir = mkdtempSync(join(tmpdir(), 'lme-import-'))
  writeFileSync(
    join(dir, 'old.xls'),
    Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]),
  )
  await page.getByLabel('Excel or CSV file').setInputFiles(join(dir, 'old.xls'))
  await page
    .getByText('This is an old Excel file. Save it as .xlsx or CSV and try again.')
    .waitFor({ timeout: 5000 })
    .catch(() => fail('an .xls file is not explained'))
  await page.getByLabel('Excel or CSV file').setInputFiles(fixture)
  await page.getByRole('heading', { name: 'Which column is which?' }).waitFor()
  const picked = async (label) =>
    page.getByLabel(label, { exact: true }).evaluate((s) => s.options[s.selectedIndex].text)
  for (const [label, column] of [
    ['Name', 'Guest Name'],
    ['Phone', 'Mobile No.'],
    ['How many people', 'No. of guests'],
    ['Group', 'Side'],
  ])
    if ((await picked(label)) !== column) fail(`${label} is set to "${await picked(label)}", not "${column}"`)
  for (const p of await checkLook(page, 'add many: columns')) fail(p)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByText(`${adds} guests to add`).waitFor({ timeout: 15000 })
  for (const words of [
    `${onList} already on your list`,
    `${counts.unreadablePhones} numbers we couldn’t read`,
  ])
    if (!(await page.getByText(words, { exact: false }).count()))
      fail(`the check screen does not say "${words}"`)
  for (const p of await checkLook(page, 'add many: check')) fail(p)
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/add-many-check.png`, fullPage: true })
  await page.getByRole('button', { name: `Add ${adds} guests` }).click()
  await page.waitForURL(/\/guests$/)
  await page.getByText(`${adds} guests added`).waitFor({ timeout: 15000 })
  await page
    .getByText(`in ${adds + 2} families`)
    .waitFor({ timeout: 5000 })
    .catch(() => fail('the guest count is wrong after adding many'))
  step(`added ${adds} guests from the messy Excel file; ${onList} already on the list skipped`)

  // ---- a guest replies on the page: 3 people, vegetarian, both functions ----
  const guest = await context.newPage()
  await guest.goto(pageUrl)
  await guest.fill('input[name=name]', 'Meera Guest')
  await guest.fill('input[name=phone]', '98950 77777')
  await guest.selectOption('select[name=guestCount]', '3')
  await guest.click('button:has-text("Send my reply")')
  await guest.waitForSelector('text=can’t wait to see you')
  await guest.close()

  // ---- download: the Excel guest list ----
  await page.goto(`${APP}/guests`)
  await page.getByRole('button', { name: 'Download' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Guest list (Excel)' }).click(),
  ])
  if (!/^[a-z0-9-]+-guests\.xlsx$/.test(download.suggestedFilename()))
    fail(`the download is called ${download.suggestedFilename()}`)
  const saved = join(dir, 'guests.xlsx')
  await download.saveAs(saved)
  const firstRow = execFileSync(
    'python3',
    [
      '-I',
      '-c',
      'import sys, openpyxl; ws = openpyxl.load_workbook(sys.argv[1]).worksheets[0]; print(ws.max_row, ws["A1"].value)',
      saved,
    ],
    { encoding: 'utf8' },
  ).trim()
  if (firstRow !== `${adds + 2 + 2} Name`) fail(`the Excel file reads "${firstRow}"`)
  step('downloaded the guest list as an Excel file')

  // ---- the caterer's headcount ----
  await page.getByRole('link', { name: 'Headcount for the caterer' }).click()
  await page.waitForURL(/\/guests\/headcount/)
  // The app keeps the last screen up while the next one loads.
  await page.getByRole('heading', { name: 'Headcount for the caterer', level: 1 }).waitFor()
  for (const fn of ['Haldi', 'Wedding']) {
    const card = page.locator('.headcount-fn', { hasText: fn })
    if (!(await card.getByText('3 coming').count())) fail(`${fn} does not say 3 coming`)
    if (!(await card.getByText('Vegetarian 3').count())) fail(`${fn} does not split the food`)
  }
  const text = await page.locator('main').innerText()
  for (const secret of ['Meera Guest', 'Lakshmi', '98950', '98765'])
    if (text.includes(secret)) fail(`the headcount shows "${secret}"`)
  const wa = (await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href')) ?? ''
  const message = decodeURIComponent(wa.replace('https://wa.me/?text=', ''))
  if (!wa.startsWith('https://wa.me/?text=') || !message.includes('Haldi') || !message.includes('3 coming'))
    fail(`the WhatsApp message is "${message}"`)
  if (message.includes('Meera Guest')) fail('the WhatsApp message carries a name')
  for (const p of await checkLook(page, 'headcount')) fail(p)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/headcount.png`, fullPage: true })
  await page.emulateMedia({ media: 'print' })
  const shown = async (sel) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => getComputedStyle(el).display !== 'none')
  if ((await shown('.site-header')) || (await shown('.account-bar'))) fail('the header or tabs print')
  if (await shown('.headcount-actions')) fail('the buttons print')
  if ((await page.locator('.toasts').count()) && (await shown('.toasts'))) fail('messages print')
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/headcount-print.png`, fullPage: true })
  await page.emulateMedia({ media: 'screen' })
  step('headcount: per function and food, no names, WhatsApp text, prints clean')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page.screenshot({ path: `${root}.wrangler/guest-import-failure.png`, fullPage: true }).catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Guest import flow passed')
