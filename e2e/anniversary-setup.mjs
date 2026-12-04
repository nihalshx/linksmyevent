/**
 * Anniversary setup: "Which year did you marry?" (Forever's big number). Needs the dev servers running,
 * like couple-flow.mjs:  node e2e/with-stack.mjs node e2e/anniversary-setup.mjs
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { APP } from './lib/urls.mjs'

const API = process.env.API_URL ?? 'http://localhost:8787'
const LOG = process.env.API_LOG
const email = `anniversary-${Date.now()}@example.com`
const YEAR_LABEL = /Which year did you marry\?/
const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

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
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
})
const page = await context.newPage()
const getEvent = (id) =>
  page.evaluate(
    async (url) => (await fetch(url, { credentials: 'include' })).json(),
    `${API}/v1/events/${id}`,
  )

try {
  await page.goto(`${APP}/signin`)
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
  step('signed in')

  // Only anniversaries are asked the year.
  await page.goto(`${APP}/setup/names?o=wedding`)
  await page.getByLabel('The main day').waitFor()
  if (await page.getByLabel(YEAR_LABEL).count()) fail('a wedding was asked which year they married')

  await page.goto(`${APP}/setup`)
  await page.getByRole('button', { name: 'Anniversary' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByLabel('First name').fill('Joseph')
  await page.getByLabel('Second name').fill('Mary')
  await page.getByLabel('The main day').fill('2027-05-01')
  const year = page.getByLabel(YEAR_LABEL)
  await year.fill('2030')
  await page.getByRole('button', { name: 'Continue' }).click()
  if (
    !(await page
      .getByText('The year you married can’t be after the celebration.')
      .waitFor({ timeout: 5000 })
      .then(
        () => true,
        () => false,
      ))
  )
    fail('no message for a year after the celebration')
  if (!page.url().includes('/setup/names')) fail('setup moved on with a year after the celebration')
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'anniversary-names.png'), fullPage: true })
  step('a year after the celebration is explained')

  await year.fill('2002')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.waitForURL(/\/setup\/functions\?e=/)
  const id = new URL(page.url()).searchParams.get('e')
  const created = await getEvent(id)
  if (created.event?.content.people.marriedYear !== 2002)
    fail(`page saved without the year: ${JSON.stringify(created.event?.content.people)}`)
  step('page created with the year 2002')

  // The cover editor shows the year and keeps it when the names change.
  await page.goto(`${APP}/page/cover`)
  const editorYear = page.getByLabel(YEAR_LABEL)
  await editorYear.waitFor()
  if ((await editorYear.inputValue()) !== '2002')
    fail(`cover editor shows "${await editorYear.inputValue()}"`)
  await page.getByLabel('Name', { exact: true }).fill('Joseph K')
  await page.click('button:has-text("Save")')
  await page.waitForURL(/\/page$/)
  const edited = await getEvent(id)
  const people = edited.event?.content.people
  if (people?.primary !== 'Joseph K' || people?.marriedYear !== 2002)
    fail(`after editing the cover: ${JSON.stringify(people)}`)
  step('cover editor keeps the year')
} catch (e) {
  fail(e.message)
} finally {
  await browser.close()
  console.log(process.exitCode ? 'Anniversary setup FAILED' : 'Anniversary setup passed')
}
