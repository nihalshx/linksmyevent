/**
 * Page settings, the password, Bigger text, the photo viewer, the save-the-date and fonts
 * (plan 2026-12-02-page-features, Task 8). Needs the local stack:
 *   pnpm e2e:page-settings   (node e2e/with-stack.mjs node e2e/page-settings.mjs)
 */
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const PHOTO = new URL('../packages/template-kit/sample-photos/med_sample0003/1600.webp', import.meta.url)
  .pathname
const PHONE = { viewport: { width: 390, height: 844 } }

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null
const robots = (page) => page.locator('meta[name="robots"]').getAttribute('content')

const browser = await chromium.launch()
try {
  // ---- the couple makes a page with a photo ----
  const couple = await browser.newPage(PHONE)
  await signIn(couple, `settings-${Date.now()}@example.com`, LOG)
  await couple.waitForURL(/\/make/)
  await makePage(couple, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')
  const pageUrl = await couple.locator('.link-url').getAttribute('href')
  await couple.goto(`${APP}/photos`)
  await couple.setInputFiles('.spot[data-spot="gallery-1"] input[type=file]', PHOTO)
  await couple.waitForSelector('.spot[data-spot="gallery-1"] img')
  await couple.goto(`${APP}/page`)
  await couple.getByRole('button', { name: 'Publish changes' }).click()
  await couple
    .getByText('Your page is live with the changes')
    .waitFor({ timeout: 10_000 })
    .catch(() => {})
  step('a live page with one photo')

  // ---- 1. page settings and the password ----
  await couple.goto(`${APP}/page`)
  await couple.getByRole('link', { name: /Page settings/ }).click()
  await couple.getByRole('heading', { name: 'Page settings', level: 1 }).waitFor()
  for (const name of [
    'Guests can download photos',
    'Add your names on each photo',
    'Ask guests for a password',
    'Show the “Bigger text” button',
    'Let Google show my page',
  ])
    await couple.getByRole('switch', { name }).check()
  await couple.getByRole('textbox', { name: /^The password/ }).fill('marigold')
  await shot(couple, 'settings')
  await couple.getByRole('button', { name: 'Save changes' }).click()
  await couple.getByText('Saved. Your page has the new settings.').waitFor({ timeout: 10_000 })
  step('settings and password saved')

  // ---- 2. a guest ----
  const guestContext = await browser.newContext(PHONE)
  const guest = await guestContext.newPage()
  await guest.goto(pageUrl)
  await guest.getByText('This page has a password').waitFor()
  await guest.getByLabel('Password', { exact: true }).fill('wrong')
  await guest.getByRole('button', { name: 'Open the page' }).click()
  await guest.getByText('That’s not the password.', { exact: false }).waitFor()
  await shot(guest, 'guest-password')
  await guest.getByLabel('Password', { exact: true }).fill('Marigold')
  await guest.getByRole('button', { name: 'Open the page' }).click()
  await guest.locator('#functions').waitFor()
  await guest.reload()
  if (await guest.getByText('This page has a password').count())
    fail('the phone did not remember the password')
  if ((await robots(guest)) !== 'noindex, nofollow') fail('a password page is open to search engines')
  step('password: wrong is refused, right opens, the phone remembers')

  const easy = guest.getByRole('button', { name: 'Bigger text' })
  await easy.click()
  if ((await guest.locator('html').getAttribute('data-easy')) !== 'true') fail('Bigger text did nothing')
  await guest.reload()
  if ((await guest.locator('html').getAttribute('data-easy')) !== 'true') fail('Bigger text was forgotten')
  await guest.getByRole('button', { name: 'Bigger text' }).click()
  step('Bigger text: on, remembered, off')

  // ---- 3. the photo viewer ----
  await guest.locator('#album img').first().click()
  const viewer = guest.getByRole('dialog', { name: 'Photos' })
  await viewer.waitFor()
  if (!(await viewer.getByText('1 of 1').count())) fail('the viewer does not count the photos')
  await shot(guest, 'guest-viewer')
  if (!(await viewer.getByRole('button', { name: 'Download' }).count())) fail('no Download in the viewer')
  if (!(await viewer.getByText('Anu & Rahul · 14 Feb 2027').count())) fail('no names on the photo')
  await viewer.getByRole('button', { name: 'Close' }).click()
  step('photo viewer: count, names and Download')

  // ---- 4. the save-the-date ----
  await couple.goto(`${APP}/more`)
  await couple.getByRole('link', { name: /Save-the-date/ }).click()
  await couple.getByRole('button', { name: 'Start as a save-the-date' }).click()
  await couple.getByRole('button', { name: 'Turn it into the full invitation' }).waitFor()
  await guest.reload()
  await guest.getByText('Save the date', { exact: true }).waitFor()
  if (await guest.locator('form').count()) fail('the save-the-date shows a reply form')
  await guest.waitForTimeout(500)
  await shot(guest, 'guest-save-the-date')
  await shot(couple, 'save-the-date')
  await couple.getByRole('button', { name: 'Turn it into the full invitation' }).click()
  await couple.getByText('Your full invitation is live').waitFor()
  await guest.reload()
  await guest.locator('#functions').waitFor()
  if (!(await guest.locator('#rsvp form, form').count())) fail('the full invitation has no reply form')
  step('save-the-date on, then the full invitation on the same link')

  // ---- 5. fonts ----
  await couple.goto(`${APP}/page`)
  await couple.getByRole('link', { name: /Colours and fonts/ }).click()
  await couple.getByRole('radio', { name: /Easy for elders to read/ }).click()
  await shot(couple, 'look')
  await couple.getByRole('button', { name: 'Save and publish' }).click()
  await couple.getByText('Your page has the new look.').waitFor({ timeout: 10_000 })
  await guest.reload()
  const rootStyle = await guest.evaluate(() => document.querySelector('style')?.textContent ?? '')
  if (!rootStyle.includes('Atkinson Hyperlegible')) fail('the font choice did not reach the page')
  step('fonts: "Easy for elders to read" is on the page')

  // ---- 6. no password: open to everyone, and to Google ----
  await couple.goto(`${APP}/page/settings`)
  await couple.getByRole('switch', { name: 'Ask guests for a password' }).uncheck()
  await couple.getByRole('button', { name: 'Save changes' }).click()
  await couple.getByText('Saved. Your page has the new settings.').waitFor({ timeout: 10_000 })
  const fresh = await (await browser.newContext(PHONE)).newPage()
  await fresh.goto(pageUrl)
  await fresh.locator('#functions').waitFor()
  if ((await robots(fresh)) !== 'index, follow') fail('Google is on, but the page says noindex')
  step('password off: the page opens; Google may show it')

  // ---- page stats (Task 9): no Analytics token locally, so the counts say they are off ----
  await couple.goto(`${APP}/guests`)
  await couple.getByRole('link', { name: /Page stats/ }).click()
  await couple.getByRole('heading', { name: 'Page stats', level: 1 }).waitFor()
  await couple.getByText('Visit counts will show here soon. Your replies already show above.').waitFor()
  // With nobody on the guest list the tile counts replies from the page; with a list it is the reply rate.
  if (!(await couple.getByText(/^(Replied|Replies)$/).count())) fail('no reply tile')
  await shot(couple, 'stats')
  step('page stats: the reply rate shows; visit counts wait for the token')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  for (const ctx of browser.contexts())
    for (const p of ctx.pages())
      await p.screenshot({ path: `${root}.wrangler/page-settings-failure.png` }).catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Page settings passed')
