/**
 * One account, one page, one link (owner, 26 Dec 2026), end to end:
 *   pnpm e2e:one-page   (node e2e/with-stack.mjs node e2e/one-page.mjs)
 *
 * A couple with a page is never offered another: "Make my page" is their page, and a design picked on the
 * website opens on it to try. A page made before signing in doesn't become a second one. Arranging the page
 * never opens anything. A helper opens the page they help with from More, and can make their own.
 */
import { chromium } from 'playwright'
import { checkLook } from './lib/look.mjs'
import { makePage, signIn, latestCode } from './lib/couple.mjs'
import { toPublish } from './lib/make.mjs'
import { APP } from './lib/urls.mjs'
import { readFileSync } from 'node:fs'

const LOG = process.env.API_LOG
const API = process.env.API_URL ?? 'http://localhost:8787'
const root = new URL('..', import.meta.url).pathname
const stamp = Date.now()
const email = `onepage-${stamp}@example.com`
const PHONE = { viewport: { width: 390, height: 844 } }
if (!LOG) throw new Error('Set API_LOG to the API dev server log (node e2e/with-stack.mjs runs it)')

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const browser = await chromium.launch()
const page = await (await browser.newContext(PHONE)).newPage()
const heading = (p, name) => p.getByRole('heading', { name, level: 1 }).waitFor({ timeout: 10_000 })
const headers = { origin: new URL(APP).origin }
const events = async (p) => (await (await p.request.get(`${API}/v1/events`, { headers })).json()).events
const trying = (p) => p.locator('dialog[open]').getByRole('button', { name: 'Use this design' })

try {
  await signIn(page, email, LOG)
  await page.waitForURL(/\/make/)
  await makePage(page, 'Wedding', ['Meera', 'Arjun'], '2027-03-10', 'Wedding')
  await page.goto(`${APP}/more`)
  await heading(page, 'More')
  for (const words of [/another page/i, /copy of a page/i, /Pages you can open/, /Make your own page/])
    if (await page.getByText(words).count()) fail(`More offers "${words}" to a couple with their page`)
  for (const p of await checkLook(page, 'more')) fail(p)
  step('a couple with a page is offered no other')

  // ---- "Make my page" and "Use it" on the website ----
  await page.goto(`${APP}/make`)
  await page.waitForURL((u) => /^\/account\/?$/.test(u.pathname))
  await page.goto(`${APP}/make?design=celeste`)
  await trying(page).waitFor({ timeout: 15_000 })
  if (!(await page.locator('dialog[open]').innerText()).includes('Céleste'))
    fail('the design picked on the website is not the one being tried')
  await page.keyboard.press('Escape')
  await page.goto(`${APP}/more/pages`)
  await page.waitForURL(/\/more$/)
  step('"Make my page" opens their page; a design from the website opens on it to try')

  // ---- the server says the same ----
  const second = await page.request.post(`${API}/v1/events`, {
    headers,
    data: { occasion: 'wedding', primary: 'A', secondary: 'B', mainDate: '2027-05-01' },
  })
  if (second.status() < 400) fail(`the server made a second page (${second.status()})`)
  if ((await events(page)).length !== 1) fail('there is more than one page')

  // ---- the order of the page: moving a part moves it, and nothing else ----
  await page.goto(`${APP}/page`)
  await page.getByRole('link', { name: 'Change the order' }).click()
  await heading(page, 'Order of your page')
  const order = () => page.locator('.arrange-row[data-part]').evaluateAll((l) => l.map((e) => e.dataset.part))
  const before = await order()
  const moved = page.getByRole('button', { name: 'Move Functions up' })
  await moved.click()
  const wanted = [...before]
  const at = wanted.indexOf('functions')
  wanted.splice(at - 1, 2, 'functions', before[at - 1])
  if ((await order()).join() !== wanted.join()) fail(`the order is ${await order()}, not ${wanted}`)
  await page.getByRole('switch', { name: 'Show Countdown on my page' }).click()
  if (!page.url().endsWith('/page/arrange')) fail(`arranging went to ${page.url()}`)
  for (const p of await checkLook(page, 'order')) fail(p)
  await page.waitForTimeout(1500)
  await page.reload()
  await heading(page, 'Order of your page')
  if ((await order()).join() !== wanted.join()) fail('the new order was not saved')
  if (await page.getByRole('switch', { name: 'Show Countdown on my page' }).isChecked())
    fail('the hidden countdown came back')
  await page
    .getByRole('link', { name: 'Done' })
    .or(page.getByRole('button', { name: 'Done' }))
    .click()
  await heading(page, 'My page')
  await page.getByRole('button', { name: 'Publish changes' }).waitFor()
  step('a part moved and one hidden; both saved, nothing else opened')

  // ---- leaving a part with unsaved words asks first ----
  await page.locator('.part-row[data-part="story"]').click()
  await heading(page, 'Our story')
  await page.getByLabel('A few lines about you').fill('We met in Kochi.')
  let asked = ''
  page.once('dialog', (d) => {
    asked = d.message()
    void d.dismiss()
  })
  await page.locator('.edit-back').click()
  await page.waitForTimeout(300)
  if (!asked) fail('unsaved words were left without asking')
  if (!page.url().endsWith('/page/story')) fail('"stay" did not stay')
  await page.getByRole('button', { name: /^Save/ }).first().click()
  await page.waitForURL(/\/page$/)
  await page.locator('.part-row[data-part="story"]', { hasText: 'On your page' }).waitFor()
  step('unsaved words are not lost by going back')

  // ---- an engagement page becomes a wedding page: the same page, the same link ----
  await page.locator('.part-row[data-part="cover"]').click()
  await heading(page, 'Names and date')
  await page.getByRole('button', { name: 'Engagement' }).click()
  // A name wiped and typed again, as people do on a phone: the title still follows.
  const first = page.getByLabel(/name/i).first()
  const was = await first.inputValue()
  await first.press('End')
  for (let i = 0; i < was.length; i++) await first.press('Backspace')
  await first.pressSequentially(was)
  if (!(await page.getByLabel('Page title').inputValue()).startsWith(was))
    fail('the page title lost the name')
  if (!/engagement$/.test(await page.getByLabel('Page title').inputValue()))
    fail('the page title does not follow the occasion')
  await page.getByRole('button', { name: /^Save/ }).first().click()
  await page.waitForURL(/\/page$/)
  if ((await events(page))[0].occasion !== 'engagement') fail('the occasion was not saved')
  await page.locator('.part-row[data-part="cover"]').click()
  await page.getByRole('button', { name: 'Wedding' }).click()
  await page.getByRole('button', { name: /^Save/ }).first().click()
  await page.waitForURL(/\/page$/)
  step('the occasion changes on the same page')

  // ---- a slow phone: several quick taps, then a form is opened and saved before they are all stored ----
  await page.getByRole('link', { name: 'Change the order' }).click()
  await heading(page, 'Order of your page')
  await page.route(/\/content$/, async (route) => {
    await new Promise((r) => setTimeout(r, 1200))
    await route.continue()
  })
  const up = page.getByRole('button', { name: 'Move Guest replies up' })
  await up.click()
  await up.click()
  const quick = await order()
  await page.getByRole('link', { name: 'Done' }).click()
  await page.locator('.part-row[data-part="rsvp"]').click()
  await heading(page, 'Guest replies')
  const food = page.getByRole('switch', { name: /food/i })
  if (!(await food.isChecked())) await food.click()
  await page.getByRole('button', { name: 'Add a food choice' }).click()
  await page.getByLabel('Food choice').last().fill('Jain')
  await page.getByRole('button', { name: /^Save/ }).first().click()
  await page.waitForURL(/\/page$/, { timeout: 20_000 })
  await page.unroute(/\/content$/)
  const kept = (
    await (await page.request.get(`${API}/v1/events/${(await events(page))[0].id}`, { headers })).json()
  ).event.content
  if (!kept.rsvp.foodOptions?.includes('Jain')) fail(`the food choices are ${kept.rsvp.foodOptions}`)
  await page.getByRole('link', { name: 'Change the order' }).click()
  await heading(page, 'Order of your page')
  if ((await order()).join() !== quick.join()) fail(`the order is ${await order()}, not ${quick}`)
  await page.getByRole('link', { name: 'Done' }).click()
  await heading(page, 'My page')
  step('quick taps on a slow phone are all kept, and a food choice is added')

  // ---- a page made signed out, by someone who has one ----
  const other = await (await browser.newContext(PHONE)).newPage()
  await other.goto(`${APP}/make?design=celeste`)
  await heading(other, 'The couple')
  await other.fill('label:has-text("First partner’s name") input', 'Somebody')
  await other.fill('label:has-text("Second partner’s name") input', 'Else')
  await other.click('.make-nav button:has-text("Next")')
  await other.fill('label:has-text("Date") input', '2027-06-01')
  await other.fill('label:has-text("Time") input', '18:00')
  await other.fill('label:has-text("Place") input', 'Hall')
  await toPublish(other)
  await other.click('.make-nav button:has-text("Make my page live")')
  await other.waitForURL(/\/signin/)
  const mark = readFileSync(LOG, 'utf8').length
  await other.click('text=Continue with email')
  await other.fill('input[type=email]', email)
  await other.click('text=Send me a code')
  await other.fill('input[autocomplete="one-time-code"]', await latestCode(LOG, mark))
  await heading(other, 'You already have your page')
  await other.getByText('Each account has one page and one link.').waitFor()
  await other.getByText('The names, date and functions you just typed are not added to it.').waitFor()
  for (const p of await checkLook(other, 'have page')) fail(p)
  if (process.env.SHOTS) await other.screenshot({ path: `${process.env.SHOTS}/have-page.png` })
  await other.getByRole('button', { name: 'See my page in Céleste' }).click()
  await trying(other).waitFor({ timeout: 15_000 })
  const list = await events(other)
  if (list.length !== 1 || !list[0].title.startsWith('Meera')) fail(`the pages are ${JSON.stringify(list)}`)
  step('a page made before signing in keeps the page they have')

  // ---- a helper: the page they help with, and their own ----
  const helperMail = `onehelper-${stamp}@example.com`
  const invited = readFileSync(LOG, 'utf8').length
  await page.goto(`${APP}/more/helpers`)
  await page.getByRole('textbox', { name: 'Their email' }).fill(helperMail)
  await page.getByRole('button', { name: 'Send invite' }).click()
  await page.getByText(`Invite sent to ${helperMail}`).first().waitFor()
  const join = readFileSync(LOG, 'utf8')
    .slice(invited)
    .match(/\/join\?t=[\w-]+/)?.[0]
  if (!join) throw new Error('no invite link in the API log')
  const helper = await (await browser.newContext(PHONE)).newPage()
  await signIn(helper, helperMail, LOG, `${APP}${join}`)
  await helper.getByRole('link', { name: 'Open the page' }).click()
  await helper.getByRole('navigation', { name: 'Your account' }).waitFor({ timeout: 15_000 })
  await helper.goto(`${APP}/more`)
  await helper.getByRole('link', { name: /Make your own page/ }).click()
  await makePage(helper, 'Wedding', ['Sara', 'Imran'], '2027-08-01', 'Wedding')
  await helper.goto(`${APP}/more`)
  await helper.getByRole('button', { name: /Pages you can open/ }).click()
  const sheet = helper.locator('dialog[open]')
  if ((await sheet.locator('.page-row').count()) !== 2) fail('the helper does not see both pages')
  await sheet.getByRole('button', { name: /Meera/ }).click()
  await helper.getByText(/^Now on Meera/).waitFor()
  await helper.locator('[data-helping]', { hasText: 'You are helping with Meera' }).waitFor()
  for (const p of await checkLook(helper, 'helping')) fail(p)
  if (process.env.SHOTS) await helper.screenshot({ path: `${process.env.SHOTS}/helping.png` })
  await helper.getByRole('button', { name: 'Go to my page' }).click()
  await helper.locator('[data-helping]').waitFor({ state: 'detached' })
  step('a helper makes their own page, and opens the one they help with from More')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page.screenshot({ path: `${root}.wrangler/one-page-failure.png`, fullPage: true }).catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('One page flow passed')
