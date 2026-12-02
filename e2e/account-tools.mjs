/**
 * The account tools (plan 2026-12-02-account-tools, Task 8), with the local stack:
 *   pnpm e2e:account-tools   (node e2e/with-stack.mjs node e2e/account-tools.mjs)
 * Emails about replies (counts only), page history and going back, copying a page, and downloading all photos.
 */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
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
const logSince = (mark) => readFileSync(LOG, 'utf8').slice(mark)
const logLength = () => readFileSync(LOG, 'utf8').length
const tab = (page, name) =>
  page.getByRole('navigation', { name: 'Your account' }).getByRole('link', { name }).click()

const browser = await chromium.launch()
const couple = await browser.newPage(PHONE)
couple.on('dialog', (d) => void d.accept())

/** A guest replies on the live page (a new browser page, so nothing is cached). */
async function guestReplies(url, name) {
  const guest = await browser.newPage(PHONE)
  await guest.goto(url)
  await guest.fill('input[name=name]', name)
  await guest.click('button:has-text("Send my reply")')
  await guest.waitForSelector('text=can’t wait to see you')
  await guest.close()
}

try {
  await signIn(couple, `tools-${Date.now()}@example.com`, LOG)
  await couple.waitForURL(/\/setup/)
  await makePage(couple, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')
  const pageUrl = await couple.locator('.link-url').getAttribute('href')
  step('a live wedding page')

  // ---- emails about replies ----
  let mark = logLength()
  await guestReplies(pageUrl, 'Lakshmi Iyer')
  await new Promise((r) => setTimeout(r, 1000))
  if (logSince(mark).includes('[dev email] New reply'))
    fail('a reply was emailed while the choice was "Once a day"')
  await couple.goto(`${APP}/more`)
  await couple.getByRole('link', { name: /Emails about replies/ }).click()
  await couple.getByRole('heading', { name: 'Emails about replies', level: 1 }).waitFor()
  await couple.getByRole('radio', { name: /Every reply/ }).click()
  await shot(couple, 'reply-emails')
  await couple.getByRole('button', { name: 'Save' }).click()
  await couple.getByText('Saved.').waitFor({ timeout: 10_000 })
  mark = logLength()
  await guestReplies(pageUrl, 'Meera Menon')
  for (let i = 0; i < 20 && !logSince(mark).includes('[dev email] New reply'); i++)
    await new Promise((r) => setTimeout(r, 250))
  const mail = logSince(mark)
  if (!mail.includes('[dev email] New reply: Anu & Rahul’s wedding')) fail('"Every reply" sent no email')
  if (!mail.includes('Someone replied: coming')) fail('the reply email has no counts')
  if (/Meera|Lakshmi/.test(mail)) fail('the reply email has a guest’s name')
  step('"Every reply" emails counts, never names')

  // ---- page history: publish a change, then go back ----
  await tab(couple, 'My page')
  await couple.waitForSelector('.section-row')
  await couple.click('[aria-label="Show Questions on my page"]')
  await couple.click('.section-link:has-text("Questions")')
  await couple.click('text=Add a question')
  await couple.fill('label:has-text("Question") input', 'Is there parking?')
  await couple.fill('label:has-text("Answer") textarea', 'Yes, at the temple.')
  await couple.click('button:has-text("Save")')
  await couple.waitForURL(/\/page$/)
  await couple.click('button:has-text("Publish changes")')
  await couple.waitForSelector('text=Published. Everyone sees the changes within a minute.')
  await couple.getByRole('link', { name: 'Page history' }).click()
  await couple.getByRole('heading', { name: 'Page history', level: 1 }).waitFor()
  await couple.getByText('What guests see now').waitFor()
  await shot(couple, 'history')
  const first = couple.locator('.history-item', { hasText: 'Made the page live' })
  await first.getByRole('button', { name: 'Go back to this' }).click()
  await couple.getByText(/Your page is back to/).waitFor({ timeout: 15_000 })
  const visitor = await browser.newPage(PHONE)
  await visitor.goto(pageUrl)
  await visitor.waitForSelector('text=Send my reply')
  if (await visitor.getByText('Is there parking?').count())
    fail('going back left the new question on the page')
  await visitor.close()
  step('page history: going back published the first version')

  // ---- copy the page ----
  await couple.goto(`${APP}/more`)
  await couple.getByRole('link', { name: /Make a copy of a page/ }).click()
  await couple.getByRole('heading', { name: 'Your pages', level: 1 }).waitFor()
  await couple.getByRole('button', { name: 'Copy' }).click()
  const sheet = couple.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Anniversary' }).click()
  await shot(couple, 'copy-sheet')
  await sheet.getByRole('button', { name: 'Make the copy' }).click()
  await couple.getByText('Your copy is ready: Anu & Rahul’s anniversary').waitFor({ timeout: 15_000 })
  await couple.waitForURL(/\/page$/)
  step('copied the page as an anniversary; the account is on the copy')

  // ---- download all photos ----
  await tab(couple, 'Photos')
  await couple.setInputFiles('.spot[data-spot="cover"] input[type=file]', PHOTO)
  await couple.waitForSelector('.spot[data-spot="cover"] img')
  await couple.getByRole('button', { name: 'Email me the link' }).click()
  await couple
    .getByText(/On its way to .+@example\.com\. The link works for 7 days\./)
    .waitFor({ timeout: 10_000 })
  await couple.getByRole('link', { name: /^Download/ }).waitFor({ timeout: 30_000 })
  await shot(couple, 'photos-download')
  step('"Email me the link" prepares the photos; the ZIP is ready to download')
} catch (e) {
  fail(e instanceof Error ? e.message : String(e))
  await shot(couple, 'tools-failure').catch(() => {})
} finally {
  await browser.close()
}

if (!process.exitCode) console.log('Account tools passed')
