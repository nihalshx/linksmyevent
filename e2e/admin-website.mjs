/**
 * Admin controls the website (plan 2026-11-30-website-settings, Tasks 7–8; boards AdminWebsite, AdminMedia,
 * AdminOffer), end to end on the local stack:
 *   node e2e/with-stack.mjs node e2e/admin-website.mjs
 */
import { chromium } from 'playwright'
import { ADMIN, API, signInStaff } from './lib/staff.mjs'

const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
if (!LOG) throw new Error('Set API_LOG to the API dev server log (node e2e/with-stack.mjs runs it)')
const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const publicSite = async () => (await (await fetch(`${API}/v1/public/site`)).json()).settings
const hero = (s) => s.home.sections.find((x) => x.id === 'hero').words.headline
// The local data keeps earlier runs' versions: use words this run hasn't used.
const FIRST = `Test headline ${Date.now()}`
const SECOND = `Second headline ${Date.now()}`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
const sections = () => page.getByRole('list', { name: 'Sections, in order' })
const saved = () => page.getByText('Saved', { exact: true }).waitFor({ timeout: 8000 })

async function publish() {
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await page.locator('dialog[open]').getByRole('button', { name: 'Publish' }).click()
  await page.getByText('Published. The website shows it within a minute.').waitFor()
}

try {
  await signInStaff(page, LOG)
  await page.goto(`${ADMIN}/website`)
  await page.getByRole('heading', { name: 'Website: home page' }).waitFor()
  step('Website opens')

  // ---- words, hide, order ----
  await sections()
    .getByRole('button', { name: /^Top of the page/ })
    .click()
  await page.getByRole('textbox', { name: 'Headline', exact: true }).fill(FIRST)
  await saved()
  const numbers = sections().getByRole('switch', { name: 'Show Numbers' })
  if (await numbers.isChecked()) {
    await numbers.click()
    await saved()
  }
  for (let i = 0; i < 20; i++) {
    const ids = await sections()
      .locator('li')
      .evaluateAll((li) => li.map((x) => x.dataset.id))
    if (ids.indexOf('faq') < ids.indexOf('numbers')) break
    await sections().getByRole('button', { name: 'Move Questions up' }).click()
    await saved()
  }
  step('headline changed, Numbers hidden, Questions moved up')

  // ---- preview link (the draft, before publishing) ----
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByRole('button', { name: 'Open a preview link' }).click(),
  ])
  // The website isn't part of the local stack, so only the address the tab goes to is checked.
  const asked = await popup.waitForRequest((r) => /\?preview=/.test(r.url()), { timeout: 8000 })
  if (!/\?preview=[A-Za-z0-9]{24}$/.test(asked.url())) fail(`preview link is ${asked.url()}`)
  await popup.close()
  step('preview link made')

  // ---- publish ----
  await publish()
  let s = await publicSite()
  const ids = s.home.sections.map((x) => x.id)
  if (hero(s) !== FIRST) fail(`public headline is "${hero(s)}"`)
  if (s.home.sections.find((x) => x.id === 'numbers').shown) fail('Numbers still shown')
  if (!(ids.indexOf('faq') < ids.indexOf('numbers'))) fail('Questions not above Numbers')
  const first = Number(await page.getByTestId('live-version').textContent())
  step(`published as version ${first}`)

  // ---- another version, then go back ----
  await sections()
    .getByRole('button', { name: /^Top of the page/ })
    .click()
  await page.getByRole('textbox', { name: 'Headline', exact: true }).fill(SECOND)
  await saved()
  await publish()
  if (hero(await publicSite()) !== SECOND) fail('second publish did not show')
  await page.getByRole('button', { name: `Go back to version ${first}` }).click()
  await page.locator('dialog[open]').getByRole('button', { name: 'Go back' }).click()
  await page.getByText(`Back to version ${first}.`).waitFor()
  s = await publicSite()
  if (hero(s) !== FIRST) fail(`after going back the headline is "${hero(s)}"`)
  step('went back to the earlier version')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page
    .screenshot({ path: `${root}.wrangler/admin-website-failure.png`, fullPage: true })
    .catch(() => {})
} finally {
  await browser.close()
}
if (process.exitCode) console.error('admin website: FAILED')
else console.log('✓ admin controls the website')
