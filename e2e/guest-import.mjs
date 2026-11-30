/**
 * Guest groups, "Add many" and "Download" (plan 2026-11-30-guest-groups-import-export), end to end:
 *   node e2e/with-stack.mjs node e2e/guest-import.mjs
 *
 * A couple makes a page live, adds two guests in two groups, filters and reminds by group, adds the
 * messy 300-row Excel file, and downloads the guest list and the caterer's headcount.
 */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const APP = process.env.APP_URL ?? 'http://localhost:5173'
const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const email = `import-${Date.now()}@example.com`
const fixture = `${root}packages/sheets/test/fixtures/messy-300.xlsx`
const expected = JSON.parse(readFileSync(`${root}packages/sheets/test/fixtures/messy-300.expected.json`, 'utf8'))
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
  const options = await page.locator('dialog[open] datalist option').evaluateAll((os) => os.map((o) => o.value))
  if (options.join('|') !== 'Bride’s side|Groom’s side') fail(`the group field suggests ${options.join(', ')}`)
  await page.keyboard.press('Escape')
  step('groups: chips with counts, the list and reminders follow the group, the field suggests groups')

  // (Task 5 adds "Add many"; Task 6 adds "Download".)
  void fixture
  void expected
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page.screenshot({ path: `${root}.wrangler/guest-import-failure.png`, fullPage: true }).catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Guest import flow passed')
