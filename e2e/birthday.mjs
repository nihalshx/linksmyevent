/**
 * A birthday page (birthdays opened with their first design, Balloon Post, 29 Dec 2026). Needs the local stack:
 *   node e2e/with-stack.mjs node e2e/birthday.mjs
 *
 * A wedding is offered no birthday design and a birthday no wedding design; choosing "Birthday" picks Balloon
 * Post; a birthday asks for one name; "Use it" on the website for Balloon Post makes the page a birthday.
 */
import { chromium } from 'playwright'
import { APP } from './lib/urls.mjs'

const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const browser = await chromium.launch()
const open = async (path) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  await page.goto(`${APP}${path}`)
  return page
}
const designs = (page) => page.getByRole('group', { name: 'Design' })
const chip = (page, name) => page.getByRole('button', { name, exact: true })

// From the start: a wedding first, then a birthday.
let page = await open('/make')
await designs(page).waitFor()
if ((await designs(page).innerText()).includes('Balloon Post'))
  fail('a wedding is offered the birthday design')
await chip(page, 'Birthday').click()
await page.waitForFunction(() =>
  document
    .querySelector('[aria-label="Design"] [aria-pressed="true"]')
    ?.textContent?.includes('Balloon Post'),
)
const offered = await designs(page).innerText()
if (/Midnight Lace|Rosé Swan/.test(offered)) fail('a birthday is offered wedding designs')
await page.locator('.make-nav').getByRole('button', { name: /^Next/ }).click()
await page.getByLabel('Name', { exact: true }).fill('Aarav')
if (await page.getByLabel('Groom’s name').count()) fail('a birthday asks for a second name')
// Back to a wedding: the birthday design gives way.
await page.locator('.make-nav').getByRole('button', { name: 'Back' }).click()
await chip(page, 'Wedding').click()
await page.waitForFunction(
  () => !document.querySelector('[aria-label="Design"]')?.textContent?.includes('Balloon Post'),
)
await page.context().close()

// "Use it" on the website's Balloon Post page.
page = await open('/make?design=balloon-post')
await page.getByLabel('Name', { exact: true }).waitFor({ timeout: 15_000 })
if (await page.getByLabel('Groom’s name').count()) fail('Balloon Post from the website asks for two names')
await page.context().close()

await browser.close()
if (!process.exitCode) console.log('Birthday passed')
