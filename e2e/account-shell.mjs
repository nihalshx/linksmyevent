/**
 * The account on the website (plan 2026-11-30-one-website, Task 6; boards AppHome, AppHomeDesk,
 * AccountMenu): the website's header, the six account tabs and the footer, on a phone and a computer.
 *   node e2e/with-stack.mjs node e2e/account-shell.mjs
 */
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const email = `shell-${Date.now()}@example.com`
if (!LOG) throw new Error('Set API_LOG to the API dev server log (node e2e/with-stack.mjs runs it)')

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const TABS = ['Home', 'Guests', 'My page', 'Photos', 'Share', 'More']

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await context.newPage()
const tabs = () => page.getByRole('navigation', { name: 'Your account' })
const pageWidth = () => page.evaluate(() => document.documentElement.scrollWidth)

try {
  await signIn(page, email, LOG)
  await page.waitForURL(/\/make/)
  await makePage(page, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')

  // ---- a phone ----
  await page.goto(APP)
  await page.getByRole('heading', { name: /days to your wedding|Your wedding/, level: 1 }).waitFor()
  if (!(await page.locator('header.site-header').isVisible())) fail('phone: no website header')
  if (!(await page.getByRole('link', { name: 'Linksmyevent home' }).locator('svg').count()))
    fail('phone: the home link has no logo')
  const names = (await tabs().getByRole('link').allTextContents()).map((t) => t.trim())
  if (names.join('|') !== TABS.join('|')) fail(`phone: tabs are ${JSON.stringify(names)}`)
  if ((await tabs().getByRole('link', { name: 'Home' }).getAttribute('aria-current')) !== 'page')
    fail('phone: Home is not the current tab')
  if (await page.locator('nav.tabbar, aside.sidebar').count())
    fail('phone: the old tab bar or sidebar is still there')
  if ((await pageWidth()) > 390) fail(`phone: the page scrolls sideways (${await pageWidth()} px)`)
  // The small phone on Home shows the page itself, drawn by the renderer (owner, 28 Dec 2026), and no scroll bar.
  const small = page.locator('.home-link .mini-phone iframe[data-drawn]')
  await small.waitFor({ timeout: 15000 }).catch(() => fail('phone: the small phone does not show the page'))
  const drawnPage = page.frameLocator('.home-link .mini-phone iframe')
  if (
    !(
      await drawnPage
        .locator('body')
        .innerText()
        .catch(() => '')
    ).includes('Anu')
  )
    fail('phone: the small phone’s page does not carry the names')
  step('phone: header, six tabs, no old bars, no sideways scroll; the small phone shows the page')

  await tabs().getByRole('link', { name: 'Guests' }).click()
  await page.waitForURL(/\/account\/guests$/)
  await page.getByRole('heading', { name: 'Guests', level: 1 }).waitFor()
  step('phone: the Guests tab opens /account/guests')

  await page.getByRole('button', { name: 'Open menu' }).click()
  const menu = page.locator('dialog[open]')
  await menu.getByRole('button', { name: 'Sign out' }).waitFor()
  const designs = await menu.getByRole('link', { name: 'Designs' }).getAttribute('href')
  if (!designs?.endsWith('/templates')) fail(`menu: Designs goes to ${designs}`)
  await page.keyboard.press('Escape')
  await menu.waitFor({ state: 'detached', timeout: 3000 }).catch(() => fail('menu: Escape does not close it'))
  if (!(await page.locator('footer').getByRole('link', { name: 'Privacy' }).count())) fail('phone: no footer')
  if (!(await page.locator('footer').getByRole('link', { name: 'Ideas' }).count()))
    fail('phone: the footer has no Ideas')
  const footBg = await page.locator('footer').evaluate((f) => getComputedStyle(f).backgroundColor)
  if (footBg !== 'rgb(255, 241, 230)') fail(`phone: the footer is ${footBg}, not light peach`)
  step('phone: the menu has the website links and Sign out; the footer is there')

  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(APP)
  await page.getByRole('heading', { name: /days to your wedding|Your wedding/, level: 1 }).waitFor()
  if ((await pageWidth()) > 375) fail(`375 px: the page scrolls sideways (${await pageWidth()} px)`)
  step('375 px: no sideways scroll')

  // The photo album is gone (owner, 20 Dec 2026): a saved or emailed link to it opens Photos, not an error.
  for (const old of ['/photos/album', '/photos/album/more']) {
    await page.goto(`${APP}${old}`)
    await page.waitForURL(/\/account\/photos$/, { timeout: 15_000 }).catch(() => {})
    if (!/\/account\/photos$/.test(page.url())) fail(`${old} stays at ${page.url()}`)
  }
  await page.getByRole('heading', { name: 'Photos', level: 1 }).waitFor()
  step('old photo album links open Photos')

  // ---- a computer ----
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(APP)
  await page.getByRole('heading', { name: /days to your wedding|Your wedding/, level: 1 }).waitFor()
  const site = page.getByRole('navigation', { name: 'Website' })
  for (const name of ['Designs', 'Pricing', 'Help'])
    if (!(await site.getByRole('link', { name }).isVisible())) fail(`computer: no website link "${name}"`)
  const view = page.getByRole('link', { name: 'View my page' })
  if ((await view.getAttribute('target')) !== '_blank')
    fail('computer: "View my page" does not open a new tab')
  if (!(await view.getAttribute('href'))?.includes('anu'))
    fail(`computer: "View my page" goes to ${await view.getAttribute('href')}`)
  if (!(await tabs().isVisible())) fail('computer: no account tabs')
  if (await page.locator('aside.sidebar').count()) fail('computer: the sidebar is still there')
  step('computer: website links, "View my page", tabs, no sidebar')

  // ---- coming back after signing in ----
  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const again = await fresh.newPage()
  await signIn(again, email, LOG, `${APP}/guests`)
  await again
    .waitForURL(/\/account\/guests$/, { timeout: 10_000 })
    .catch(() => fail(`after sign-in: ${again.url()}`))
  await fresh.close()
  step('signing in from /account/guests comes back to /account/guests')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page
    .screenshot({ path: `${root}.wrangler/account-shell-failure.png`, fullPage: true })
    .catch(() => {})
} finally {
  await browser.close()
}
if (process.exitCode) console.error('account shell: FAILED')
else console.log('✓ the account wears the website')
