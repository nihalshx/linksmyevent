/**
 * Premium designs and "Use it" (plan 2026-11-29-plus-lock), on the design-first steps. Needs the local stack:
 *   node e2e/with-stack.mjs node e2e/plus-lock.mjs
 * Turns the beta switch off with `pnpm flag` for part of the run and always turns it back on.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { latestCode } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const API = (process.env.API_URL ?? 'http://localhost:8787').replace(/\/$/, '')
const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const email = `plus-${Date.now()}@example.com`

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
const pressed = (card) => card.getAttribute('aria-pressed')

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
const card = (name) => page.locator('.design-card', { hasText: name })
const notice = () => page.getByText('Céleste is a premium design', { exact: true })
const heading = (text) => page.getByRole('heading', { name: text, level: 1 }).waitFor({ timeout: 10_000 })
const next = () => page.locator('.make-nav').getByRole('button', { name: /^Next/ }).click()
const back = () => page.locator('.make-nav').getByRole('button', { name: 'Back', exact: true }).click()
/** The signed-in person's page, as the API has it. */
async function ourPage() {
  const get = (path) =>
    page.evaluate(async (url) => (await fetch(url, { credentials: 'include' })).json(), API + path)
  const { events } = await get('/v1/events')
  return events[0] ? (await get(`/v1/events/${events[0].id}`)).event : null
}

try {
  // ---- an older "Use it" link (/signup?design=): the design travels through sign-in into the steps ----
  await page.goto(`${APP}/signup?design=celeste`)
  await page.waitForURL(/\/signin/)
  const logStart = readFileSync(LOG, 'utf8').length
  await page.click('text=Continue with email')
  await page.fill('input[type=email]', email)
  await page.click('text=Send me a code')
  await page.waitForURL(/\/signin\/code/)
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(LOG, logStart))
  // They already chose, so the steps start at the names; the designs are one step back.
  await page.waitForURL(/\/make\/names/)
  await heading('Whose wedding is it?')
  await back()
  await heading('Pick a design')
  await card('Céleste').waitFor()
  await page.locator('.design-card[aria-pressed="true"]').waitFor()
  if ((await pressed(card('Céleste'))) !== 'true') fail('the steps did not start on Céleste after "Use it"')
  await next()
  await page.getByLabel('First name', { exact: true }).fill('Meera')
  await page.getByLabel('Second name', { exact: true }).fill('Arjun')
  await next()
  await page.getByLabel('Date', { exact: true }).fill('2027-03-10')
  await page.getByLabel('Time', { exact: true }).fill('10:30')
  await page.getByLabel('Place', { exact: true }).fill('Temple Hall')
  await page.locator('.make-nav').getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/make\/link/)
  await page.getByRole('button', { name: 'Use this link' }).click()
  await page.waitForURL(/\/make\/go-live/)
  await heading('Ready to go live')
  await page.locator('.make-card p.muted', { hasText: 'in Céleste' }).waitFor({ timeout: 10_000 })
  if (await page.getByText('Céleste is a premium design. Choose how to go live:').count())
    fail('the plan choice shows while the beta switch is on')
  if (!(await page.getByRole('button', { name: 'Make my page live' }).count()))
    fail('no "Make my page live" while the beta switch is on')
  step('"Use it" picked Céleste through sign-in; open while the beta switch is on')

  // ---- the beta switch off: Céleste is locked at go-live ----
  betaSwitch(false)
  await page.reload()
  await page.getByText('Céleste is a premium design. Choose how to go live:').waitFor({ timeout: 10_000 })
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/plus-golive.png`, fullPage: true })
  if (await page.getByRole('button', { name: 'Make my page live' }).count())
    fail('"Make my page live" offered with a locked design')
  if (!(await page.getByRole('link', { name: 'See Plus plans' }).getAttribute('href'))?.endsWith('/pricing'))
    fail('"See Plus plans" does not go to the pricing page')
  await page.getByRole('radio', { name: /Go live free with Midnight Lace/ }).click()
  await page.getByRole('button', { name: 'Go live free' }).click()
  await page.waitForURL(/\/make\/ready/)
  const live = await ourPage()
  if (live?.content.look.templateId !== 'midnight-lace' || live?.status !== 'live')
    fail(`the free choice went ${live?.status} on ${live?.content.look.templateId}`)
  step('locked: the plan choice, then "Go live free" went live on Midnight Lace')

  // ---- My page: Céleste can be previewed, but explains instead of offering "Use this design" ----
  await page.goto(`${APP}/page?design=1`)
  await card('Céleste').click()
  await notice()
    .waitFor({ timeout: 5000 })
    .catch(() => fail('no notice in the Céleste preview'))
  await page.locator('.tryon iframe').waitFor({ timeout: 10_000 })
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/plus-mypage.png` })
  if (await page.getByRole('button', { name: 'Use this design' }).count())
    fail('"Use this design" offered for a locked design')
  // "Use a free design" shows the free one: Midnight Lace, which this page already wears, so it offers to keep it.
  await page.getByRole('button', { name: 'Use a free design' }).click()
  await page.getByRole('heading', { name: 'Midnight Lace' }).waitFor({ timeout: 5000 })
  await page.getByRole('button', { name: 'Keep this design' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  const after = await ourPage()
  if (after?.content.look.templateId !== 'midnight-lace')
    fail(`trying designs changed the page to ${after?.content.look.templateId}`)
  step('My page: Céleste previews with the notice, no "Use this design"; trying changes nothing')

  // ---- a design that does not exist is ignored ----
  betaSwitch(true)
  await page.goto(`${APP}/signup?design=nope`)
  await page.waitForURL((u) => !/\/sign(up|in)/.test(u.pathname)).catch(() => {})
  if (await page.getByText('Something went wrong').count()) fail('/signup?design=nope crashed')
  await page.goto(`${APP}/make?design=nope`)
  // They have their page, so the website's "Use it" opens My page; with no such design, the list of designs.
  await page.waitForURL(/\/page\?design=1$/)
  await page.locator('dialog[open] .design-card[aria-pressed="true"]').waitFor({ timeout: 10_000 })
  if (await page.getByText('Something went wrong').count()) fail('/make?design=nope crashed')
  step('an unknown design is ignored')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page.screenshot({ path: `${root}.wrangler/plus-lock-failure.png` }).catch(() => {})
} finally {
  betaSwitch(true)
  await browser.close()
}
if (!process.exitCode) console.log('Plus lock flow passed')
