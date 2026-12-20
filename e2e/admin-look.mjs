/**
 * The admin's new look (owner, 15 Dec 2026), with the local stack:
 *   node e2e/with-stack.mjs node e2e/admin-look.mjs
 * The menu is in groups, every screen has the search and the health chip on top, Overview opens with what
 * needs the team, and Designs, Payments and People start with a summary.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { ADMIN, signInStaff } from './lib/staff.mjs'

const LOG = process.env.API_LOG
const out = join(new URL('..', import.meta.url).pathname, 'e2e/shots')
mkdirSync(out, { recursive: true })
const t0 = Date.now()
const step = (words) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  ${words}`)
const fail = (words) => {
  console.log(`FAIL: ${words}`)
  process.exitCode = 1
}
const shot = (page, name) => page.screenshot({ path: join(out, `${name}.png`), fullPage: true })
const noSideScroll = async (page, name) => {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  if (wide > 1) fail(`${name}: the screen scrolls sideways by ${wide}px`)
}

const browser = await chromium.launch()
try {
  // A couple with a live page, so the numbers are not all zero.
  const couple = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
  await signIn(couple, `look-${Date.now()}@example.com`, LOG)
  await makePage(couple, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')

  const staff = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  await signInStaff(staff, LOG)
  await staff.goto(`${ADMIN}/`)
  await staff.getByRole('heading', { name: 'Needs you today' }).waitFor()
  for (const group of ['Needs you', 'Couples', 'Money', 'Website', 'Team'])
    if (!(await staff.getByRole('group', { name: group }).count())) fail(`the menu has no group "${group}"`)
  for (const part of ['Plans right now', 'From joining to paying', 'Is everything working?'])
    await staff.getByRole('heading', { name: part }).waitFor()
  await noSideScroll(staff, 'overview')
  await shot(staff, 'admin-look-overview')
  step('Overview: groups in the menu, what needs you, plans, joining to paying')

  // The search on top goes to the right screen.
  const find = staff.getByRole('search').getByRole('searchbox')
  await find.fill('look-')
  await find.press('Enter')
  await staff.waitForURL(/\/people\?q=look-/)
  await staff.getByRole('region', { name: 'People at a glance' }).waitFor()
  await staff.getByRole('cell', { name: 'Free' }).first().waitFor()
  await noSideScroll(staff, 'people')
  await shot(staff, 'admin-look-people')
  // No Pro plan (owner, 20 Dec 2026): the filter has Free and Plus only.
  if (await staff.getByRole('button', { name: /^Pro/ }).count()) fail('People still filters by Pro')
  if (await staff.getByText('Pro', { exact: true }).count()) fail('admin still says Pro')
  await staff.getByRole('button', { name: /^Plus/ }).click()
  await staff.getByText('Nobody matches').waitFor()
  await find.fill('LME/2026/0001')
  await find.press('Enter')
  await staff.waitForURL(/\/payments\?q=LME/)
  await staff.getByRole('region', { name: 'This month' }).waitFor()
  await noSideScroll(staff, 'payments')
  await shot(staff, 'admin-look-payments')
  step('the search opens People and Payments; both start with a summary; People filters by plan')

  await staff.goto(`${ADMIN}/designs`)
  await staff.getByRole('region', { name: 'Designs at a glance' }).waitFor()
  await staff
    .getByText(/live pages? uses? it/)
    .first()
    .waitFor()
  await noSideScroll(staff, 'designs')
  await shot(staff, 'admin-look-designs')
  step('Designs: the summary and how many live pages use each design')

  // Every other list screen starts with a summary too.
  for (const [path, label] of [
    ['/reports', 'Reports at a glance'],
    ['/support', 'Messages at a glance'],
    ['/builds', 'Requests at a glance'],
    ['/pages', 'Pages at a glance'],
    ['/offers', 'Offers at a glance'],
    ['/coupons', 'Codes at a glance'],
    ['/blog', 'Articles at a glance'],
    ['/media', 'Files at a glance'],
    ['/team', 'Team at a glance'],
  ]) {
    await staff.goto(`${ADMIN}${path}`)
    await staff.getByRole('region', { name: label }).waitFor()
    await noSideScroll(staff, path)
    await shot(staff, `admin-look${path.replace('/', '-')}`)
  }
  step('Reports, Support, Built for you, Pages, Offers, Coupons, Blog, Media and Team start with a summary')

  // On a phone: the same screens, one column, no sideways scroll.
  await staff.setViewportSize({ width: 390, height: 844 })
  for (const [path, name] of [
    ['/', 'overview'],
    ['/people', 'people'],
    ['/payments', 'payments'],
    ['/designs', 'designs'],
    ['/pages', 'pages'],
    ['/offers', 'offers'],
    ['/team', 'team'],
  ]) {
    await staff.goto(`${ADMIN}${path}`)
    await staff.getByRole('search').waitFor()
    await staff.waitForTimeout(600)
    await noSideScroll(staff, `${name} on a phone`)
    await shot(staff, `admin-look-${name}-phone`)
  }
  step('on a phone: no sideways scroll on these screens')
} catch (e) {
  fail(e.message.split('\n')[0])
} finally {
  await browser.close()
}
console.log(process.exitCode ? 'admin look: FAILED' : '✓ admin look')
