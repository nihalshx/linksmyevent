/**
 * Many pages in one account (plan 2026-11-30-page-switcher), end to end:
 *   node e2e/with-stack.mjs node e2e/page-switcher.mjs
 *
 * A couple with one page sees no switcher. They make an engagement page too, add a guest to it, switch to
 * the wedding (the guest is not there) and back (it is), on a phone and from the computer's sidebar.
 */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { checkLook } from './lib/look.mjs'

const APP = process.env.APP_URL ?? 'http://localhost:5173'
const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const email = `pages-${Date.now()}@example.com`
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
const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await context.newPage()

/** Setup from "What are you celebrating?" to "Your page is ready". */
async function makePage(occasion, [first, second], date, fn) {
  await page.click(`button:has-text("${occasion}")`)
  await page.click('button:has-text("Next")')
  const [a, b] = occasion === 'Wedding' ? ['Bride’s name', 'Groom’s name'] : ['First name', 'Second name']
  await page.fill(`label:has-text("${a}") input`, first)
  await page.fill(`label:has-text("${b}") input`, second)
  await page.fill('label:has-text("The main day") input', date)
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/functions/)
  await page.click(`.chip-add:has-text("${fn}")`)
  await page.fill('label:has-text("Starts") input', '18:00')
  await page.fill('label:has-text("Venue name") input', 'Temple Hall')
  await page.click('button:has-text("Add function")')
  await page.waitForSelector(`.fn-card:has-text("${fn}")`)
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/link/)
  await page.click('text=Use this link')
  await page.waitForURL(/\/setup\/design/)
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/setup\/ready/)
}

const pill = () => page.locator('.page-pill')
async function switchTo(title) {
  await pill().click()
  const sheet = page.locator('dialog[open]')
  await sheet.getByRole('heading', { name: 'Your pages' }).waitFor()
  await sheet.getByRole('button', { name: new RegExp(title) }).click()
  await page.getByText(`Now on ${title}`).waitFor({ timeout: 5000 })
}

try {
  await page.goto(APP)
  await page.waitForURL(/\/signin/)
  const logStart = readFileSync(LOG, 'utf8').length
  await page.click('text=Continue with email')
  await page.fill('input[type=email]', email)
  await page.click('text=Send me a code')
  await page.waitForURL(/\/signin\/code/)
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(logStart))
  await page.waitForURL(/\/setup/)
  await makePage('Wedding', ['Meera', 'Arjun'], '2027-03-10', 'Wedding')
  await page.goto(APP)
  await page.getByRole('heading', { name: 'Your wedding page' }).waitFor()
  if (await pill().count()) fail('a one-page account shows the page switcher')
  step('one page: no switcher')

  // ---- a second page ----
  await page.goto(`${APP}/more`)
  await page.getByRole('link', { name: /Make another page/ }).click()
  await page.waitForURL(/\/setup/)
  await makePage('Engagement', ['Meera', 'Arjun'], '2027-01-12', 'Engagement')
  await page.goto(APP)
  await pill().waitFor({ timeout: 5000 })
  if (!(await pill().textContent())?.includes('engagement')) fail(`the pill reads "${await pill().textContent()}"`)
  await page.goto(`${APP}/guests`)
  await page.getByRole('button', { name: 'Add guest', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Ravi')
  await page.click('dialog[open] button:has-text("Save guest")')
  await page.getByText('Ravi added').waitFor()
  step('a second page, with a guest, and the pill names it')

  // ---- switch to the wedding and back ----
  await pill().click()
  const sheet = page.locator('dialog[open]')
  await sheet.getByRole('heading', { name: 'Your pages' }).waitFor()
  const rows = sheet.locator('.page-row')
  if ((await rows.count()) !== 2) fail(`"Your pages" lists ${await rows.count()} pages`)
  const current = await sheet.locator('[aria-current="true"]').textContent()
  if (!current?.includes('engagement')) fail(`the current page is marked as "${current}"`)
  if (!(await sheet.getByRole('link', { name: /Make another page/ }).count())) fail('no "Make another page" in the list')
  for (const p of await checkLook(page, 'your pages')) fail(p)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/your-pages.png` })
  await page.keyboard.press('Escape')
  await switchTo('Meera & Arjun’s wedding')
  await page.waitForURL(new RegExp(`^${APP}/?$`))
  await page.goto(`${APP}/guests`)
  await page.getByRole('heading', { name: 'Guests' }).waitFor()
  if (await page.getByRole('region', { name: 'Guest list' }).getByText('Ravi').count())
    fail('the wedding shows the engagement’s guest')
  await switchTo('Meera & Arjun’s engagement')
  await page.goto(`${APP}/guests`)
  await page
    .getByRole('region', { name: 'Guest list' })
    .getByText('Ravi')
    .waitFor({ timeout: 5000 })
    .catch(() => fail('Ravi is missing after switching back'))
  step('switched to the wedding (no Ravi) and back (Ravi)')

  // ---- a remembered page that no longer exists opens the newest ----
  await page.evaluate(() => localStorage.setItem('lme:event', 'evt_doesnotexist0'))
  await page.goto(APP)
  await pill()
    .waitFor({ timeout: 5000 })
    .catch(() => fail('a stale remembered page left the app blank'))
  step('a stale remembered page falls back to the newest')

  // ---- the computer's sidebar ----
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(APP)
  if (await pill().isVisible()) fail('the pill shows on a computer')
  await page.getByRole('button', { name: /Switch page/ }).click()
  await page.locator('dialog[open]').getByRole('heading', { name: 'Your pages' }).waitFor()
  await page.keyboard.press('Escape')
  step('on a computer the sidebar badge opens "Your pages"')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page.screenshot({ path: `${root}.wrangler/page-switcher-failure.png`, fullPage: true }).catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Page switcher flow passed')
