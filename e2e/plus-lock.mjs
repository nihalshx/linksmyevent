/**
 * Premium designs and "Use it" (plan 2026-11-29-plus-lock). Needs the local stack:
 *   node e2e/with-stack.mjs node e2e/plus-lock.mjs
 * Turns the beta switch off with `pnpm flag` for part of the run and always turns it back on.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const email = `plus-${Date.now()}@example.com`
const LOCK_WORDS =
  'Céleste is a premium design. Pick a free design to go live now, or upgrade to Plus to use it.'

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
function betaSwitch(on) {
  const r = spawnSync('pnpm', ['flag', 'set', 'beta_unlimited', on ? 'on' : 'off'], {
    cwd: root,
    encoding: 'utf8',
  })
  if (r.status !== 0) throw new Error(`pnpm flag failed: ${r.stderr}`)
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
const pressed = (card) => card.getAttribute('aria-pressed')

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
const card = (name) => page.locator('.design-card', { hasText: name })
const notice = () => page.getByText('Céleste is a premium design', { exact: true })

try {
  // ---- "Use it" on the website: the design travels through sign-in ----
  await page.goto(`${APP}/signup?design=celeste`)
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
  await page.click('.chip-add:has-text("Wedding")')
  await page.fill('label:has-text("Starts") input', '10:30')
  await page.fill('label:has-text("Venue name") input', 'Temple Hall')
  await page.click('button:has-text("Add function")')
  await page.waitForSelector('.fn-card:has-text("Wedding")')
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/link/)
  await page.click('text=Use this link')
  await page.waitForURL(/\/setup\/design/)
  await card('Céleste').waitFor()
  await page.locator('.design-card[aria-pressed="true"]').waitFor()
  if ((await pressed(card('Céleste'))) !== 'true') fail('setup did not start on Céleste after "Use it"')
  if (await notice().count()) fail('the Plus notice shows while the beta switch is on')
  step('"Use it" picked Céleste in setup; open while the beta switch is on')

  // ---- the beta switch off: Céleste is locked ----
  betaSwitch(false)
  await page.reload()
  await card('Céleste').waitFor()
  await card('Céleste').click()
  if (!(await card('Céleste').locator('.lock').count())) fail('Céleste has no lock')
  await notice()
    .waitFor({ timeout: 5000 })
    .catch(() => fail('no "Céleste is a premium design" notice'))
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/plus-setup.png`, fullPage: true })
  const live = page.getByRole('button', { name: 'Make my page live' })
  if (!(await live.isDisabled())) fail('"Make my page live" works with a locked design')
  if (!(await page.getByRole('link', { name: 'See plans' }).getAttribute('href'))?.endsWith('/pricing'))
    fail('"See plans" does not go to the pricing page')
  await page.getByRole('button', { name: 'Use a free design' }).click()
  if ((await pressed(card('Simple'))) !== 'true') fail('"Use a free design" did not pick Simple')
  await live.click()
  await page.waitForURL(/\/setup\/ready/)
  step('locked: notice, button waits, a free design goes live')

  // ---- My page: changing to Céleste explains instead of publishing ----
  await page.goto(`${APP}/page?design=1`)
  await card('Céleste').click()
  await notice()
    .waitFor({ timeout: 5000 })
    .catch(() => fail('no notice in Change design'))
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/plus-mypage.png` })
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Publish changes' }).click()
  await page
    .getByText(LOCK_WORDS)
    .waitFor({ timeout: 5000 })
    .catch(() => fail('Publish did not explain the lock'))
  step('My page: Change design shows the notice; Publish explains')

  // ---- a design that does not exist is ignored ----
  betaSwitch(true)
  await page.goto(`${APP}/signup?design=nope`)
  await page.waitForURL(/\/(signin|setup|$)/).catch(() => {})
  if (await page.getByText('Something went wrong').count()) fail('?design=nope crashed')
  step('an unknown design is ignored')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page.screenshot({ path: `${root}.wrangler/plus-lock-failure.png` }).catch(() => {})
} finally {
  betaSwitch(true)
  await browser.close()
}
if (!process.exitCode) console.log('Plus lock flow passed')
