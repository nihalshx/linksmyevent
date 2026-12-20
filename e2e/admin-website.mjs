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
  await page.getByText('Published. The website shows it within a minute.').first().waitFor()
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
  const numbers = sections().getByRole('switch', { name: 'Show Design team' })
  if (await numbers.isChecked()) {
    await numbers.click()
    await saved()
  }
  for (let i = 0; i < 20; i++) {
    const ids = await sections()
      .locator('li')
      .evaluateAll((li) => li.map((x) => x.dataset.id))
    if (ids.indexOf('faq') < ids.indexOf('team')) break
    await sections().getByRole('button', { name: 'Move Questions up' }).click()
    await saved()
  }
  step('headline changed, Design team hidden, Questions moved up')

  // ---- preview link (the draft, before publishing) ----
  // The website isn't part of the local stack, so only the address the new tab goes to is checked.
  // Listen before the click: the tab may ask for it at once.
  const [asked] = await Promise.all([
    page.context().waitForEvent('request', { predicate: (r) => /\?preview=/.test(r.url()), timeout: 10_000 }),
    page.getByRole('button', { name: 'Open a preview link' }).click(),
  ])
  if (!/\?preview=[A-Za-z0-9]{24}$/.test(asked.url())) fail(`preview link is ${asked.url()}`)
  await asked.frame().page().close()
  step('preview link made')

  // ---- publish ----
  await publish()
  let s = await publicSite()
  const ids = s.home.sections.map((x) => x.id)
  if (hero(s) !== FIRST) fail(`public headline is "${hero(s)}"`)
  if (s.home.sections.find((x) => x.id === 'team').shown) fail('Design team still shown')
  if (!(ids.indexOf('faq') < ids.indexOf('team'))) fail('Questions not above Design team')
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

  // ---- Photos and videos: a sticker, used in the hero, can't be deleted ----
  const stickerName = `Test sticker ${Date.now()}`
  await page.goto(`${ADMIN}/media`)
  await page.getByRole('heading', { name: 'Photos, videos and stickers' }).waitFor()
  await page.getByLabel('Name for the next upload').fill(stickerName)
  await page
    .locator('input[type=file][aria-label="Add a sticker"]')
    .setInputFiles(new URL('./fixtures/sticker.png', import.meta.url).pathname)
  await page.getByText(`${stickerName} added.`).waitFor()
  await page.goto(`${ADMIN}/website`)
  await sections()
    .getByRole('button', { name: /^Top of the page/ })
    .click()
  await page.getByRole('button', { name: stickerName }).click()
  await saved()
  await publish()
  await page.goto(`${ADMIN}/media`)
  await page.getByRole('button', { name: `Delete ${stickerName}` }).click()
  await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click()
  await page.getByText(/still used in: hero/).waitFor()
  step('sticker uploaded, used in the hero, delete refused')

  // ---- Offers: live with the right price, then ended ----
  const offerName = `Test offer ${Date.now()}`
  await page.goto(`${ADMIN}/offers`)
  await page.getByRole('heading', { name: 'Offers', level: 1 }).waitFor()
  await page.getByRole('button', { name: 'New offer' }).click()
  await page.getByLabel('Name', { exact: true }).fill(offerName)
  await page.getByLabel('Line in the top bar').fill('30% off Plus for a year')
  await page.getByLabel('Pop-up title').fill(offerName)
  await page.getByLabel('Plus, % off').fill('30')
  if (await page.getByLabel('Pro, % off').count()) fail('the offer still asks for a Pro percentage')
  if (!(await page.getByText('₹279').first().isVisible())) fail('the editor does not show ₹279 for Plus')
  await page.getByRole('button', { name: 'Publish changes' }).click()
  await page.getByText('Offer saved.').waitFor()
  let offers = await (await fetch(`${API}/v1/public/offers`)).json()
  if (offers.live?.name !== offerName) fail(`live offer is ${offers.live?.name}`)
  await page.getByRole('button', { name: 'End now' }).click()
  await page.locator('dialog[open]').getByRole('button', { name: 'End now' }).click()
  await page.getByText('Offer ended.').waitFor()
  offers = await (await fetch(`${API}/v1/public/offers`)).json()
  if (offers.live !== null) fail('the offer is still live after End now')
  step('offer live at ₹279 for Plus, then ended')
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
