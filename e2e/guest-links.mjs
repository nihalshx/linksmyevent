/**
 * Personal guest links (plan 2026-11-30-personal-guest-links), end to end with the local stack:
 *   node e2e/with-stack.mjs node e2e/guest-links.mjs
 *
 * A couple makes a page live and adds two guests. Each guest opens their own link: it greets them by
 * name, their reply lands on them and changing it never makes a second reply. A new link stops the old
 * one; a link opened on many phones is marked; reminders carry the guest's own link.
 */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { checkLook } from './lib/look.mjs'

const APP = process.env.APP_URL ?? 'http://localhost:5173'
const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const email = `links-${Date.now()}@example.com`
if (!LOG) throw new Error('Set API_LOG to the API dev server log (node e2e/with-stack.mjs runs it)')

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
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })

/** A guest's phone: a fresh browser, so a fresh device id. */
async function guestPhone(link) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const phone = await context.newPage()
  const lookup = phone.waitForResponse((r) => r.url().endsWith('/_guest'), { timeout: 15_000 })
  await phone.goto(link)
  const answer = await lookup.catch(() => null)
  await phone.waitForTimeout(100)
  return { phone, answer }
}
const greeting = (phone) => phone.locator('[data-lme-guest]').first()

async function openGuest(name) {
  await page.goto(`${APP}/guests`)
  await page.getByRole('button', { name: new RegExp(name) }).first().click()
  await page.locator('dialog[open]').waitFor()
  return page.locator('dialog[open]')
}
async function linkOf(name) {
  const sheet = await openGuest(name)
  const link = (await sheet.locator('.guest-link-url').textContent())?.trim() ?? ''
  await page.keyboard.press('Escape')
  return link
}

try {
  // ---- sign up, make a page live ----
  await page.goto(APP)
  await page.waitForURL(/\/signin/)
  const logStart = readFileSync(LOG, 'utf8').length
  await page.click('text=Continue with email')
  await page.fill('input[type=email]', email)
  await page.click('text=Send me a code')
  await page.waitForURL(/\/signin\/code/)
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(logStart))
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
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/setup\/ready/)
  step('signed up and made a page live')

  // ---- two guests, each with their own link ----
  for (const [name, phone] of [
    ['Anjali Nair', '98950 12345'],
    ['Ravi Kumar', ''],
  ]) {
    await page.goto(`${APP}/guests`)
    await page.getByRole('button', { name: 'Add guest', exact: true }).click()
    await page.getByLabel('Name', { exact: true }).fill(name)
    if (phone) await page.getByLabel('WhatsApp number (optional)').fill(phone)
    await page.click('dialog[open] button:has-text("Save guest")')
    await page.getByText(`${name} added`).waitFor()
  }
  const sheet = await openGuest('Anjali Nair')
  await sheet.getByText('Their own link').waitFor({ timeout: 5000 })
  const anjali = (await sheet.locator('.guest-link-url').textContent())?.trim() ?? ''
  if (!/\?g=[0-9a-z]{12}$/.test(anjali)) fail(`Anjali's link is "${anjali}"`)
  const invite = await sheet.getByRole('link', { name: 'Send invite on WhatsApp' }).getAttribute('href')
  if (!invite?.startsWith('https://wa.me/919895012345?text=') || !decodeURIComponent(invite).includes(anjali))
    fail(`"Send invite on WhatsApp" goes to ${invite}`)
  if (!(await sheet.getByRole('button', { name: 'Copy link' }).count())) fail('no "Copy link"')
  for (const p of await checkLook(page, 'guest link')) fail(p)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/guest-link.png` })
  await page.keyboard.press('Escape')
  step('each guest has their own link; the invite goes to their WhatsApp')

  // ---- Anjali replies from her link, then changes her reply ----
  let { phone } = await guestPhone(anjali)
  if (!(await greeting(phone).isVisible())) fail('Anjali’s link does not greet her')
  if (!(await greeting(phone).textContent())?.includes('Anjali Nair')) fail('the greeting has the wrong name')
  if ((await phone.inputValue('input[name=name]')) !== 'Anjali Nair') fail('her name is not filled in')
  await phone.click('button:has-text("Send my reply")')
  await phone.waitForSelector('text=can’t wait to see you')
  await phone.context().close()
  ;({ phone } = await guestPhone(anjali))
  const button = (await phone.locator('form[data-rsvp] button[type=submit]').textContent())?.trim()
  if (button !== 'Update my reply') fail(`after replying, the button says "${button}"`)
  await phone.getByText('Sorry, I can’t come').click()
  await phone.click('button:has-text("Update my reply")')
  await phone.waitForSelector('text=Your reply is updated')
  await phone.context().close()

  await page.goto(`${APP}/guests`)
  const row = page.getByRole('button', { name: /Anjali Nair/ })
  await row.getByText('Not coming').waitFor({ timeout: 5000 }).catch(() => fail('Anjali is not "Not coming"'))
  if (await page.getByText('New from the page').count()) fail('a reply from a guest link landed in "New from the page"')
  step('Anjali replied from her link and changed it: one reply, on her')

  // ---- Ravi: greeted; a new link stops the old one ----
  const ravi = await linkOf('Ravi Kumar')
  ;({ phone } = await guestPhone(ravi))
  if (!(await greeting(phone).textContent())?.includes('Ravi Kumar')) fail('Ravi’s link does not greet him')
  await phone.context().close()
  const raviSheet = await openGuest('Ravi Kumar')
  page.once('dialog', (d) => d.accept())
  await raviSheet.getByRole('button', { name: 'Make a new link' }).click()
  await page.getByText('New link ready').waitFor()
  const raviNew = (await raviSheet.locator('.guest-link-url').textContent())?.trim() ?? ''
  if (raviNew === ravi || !/\?g=[0-9a-z]{12}$/.test(raviNew)) fail(`the new link is "${raviNew}"`)
  await page.keyboard.press('Escape')
  ;({ phone } = await guestPhone(ravi))
  if (await greeting(phone).isVisible()) fail('the old link still greets Ravi')
  await phone.context().close()
  ;({ phone } = await guestPhone(raviNew))
  if (!(await greeting(phone).isVisible())) fail('the new link does not greet Ravi')
  await phone.context().close()
  step('a new link stops the old one')

  // ---- Anjali's link on more phones: "may have been forwarded" ----
  for (let i = 0; i < 3; i++) (await guestPhone(anjali)).phone.context().close()
  await page.goto(`${APP}/guests`)
  await page
    .getByText('Link may have been forwarded')
    .first()
    .waitFor({ timeout: 5000 })
    .catch(() => fail('Anjali’s row does not say the link may have been forwarded'))
  const forwarded = await openGuest('Anjali Nair')
  if (!(await forwarded.getByText(/This link was opened on \d+ phones/).count()))
    fail('the sheet does not say how many phones opened the link')
  await page.keyboard.press('Escape')
  step('a link opened on many phones is marked')

  // ---- reminders carry the guest's own link ----
  await page.goto(`${APP}/guests?remind=1`)
  // Only guests with a WhatsApp number are reminded; Anjali has replied. Give Ravi a number.
  const r = await openGuest('Ravi Kumar')
  await r.getByLabel('WhatsApp number (optional)').fill('98950 22222')
  await r.getByRole('button', { name: 'Save guest' }).click()
  await page.goto(`${APP}/guests?remind=1`)
  const msg = (await page.locator('.remind-msg').textContent()) ?? ''
  if (!msg.includes(raviNew)) fail(`the reminder does not carry Ravi’s link: ${msg}`)
  step('reminders carry the guest’s own link')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
  await page.screenshot({ path: `${root}.wrangler/guest-links-failure.png`, fullPage: true }).catch(() => {})
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Guest links flow passed')
