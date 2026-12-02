/**
 * Own domain and helpers (plan 2026-12-02-sharing-and-team, Task 11). Needs the local stack:
 *   pnpm e2e:helpers   (node e2e/with-stack.mjs node e2e/helpers.mjs)
 * Locally there is no Cloudflare token, so adding an address ends with the "not switched on yet" message;
 * the API tests cover the rest with a pretend Cloudflare.
 */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const PHONE = { viewport: { width: 390, height: 844 } }

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null

/** The newest join link the API wrote to its log after `after` characters. */
async function joinLink(after) {
  for (let i = 0; i < 40; i++) {
    const m = [
      ...readFileSync(LOG, 'utf8')
        .slice(after)
        .matchAll(/(\S+\/account\/join\?t=[A-Za-z0-9_-]+)/g),
    ].at(-1)
    if (m) return m[1]
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('no join link in the API log')
}

const browser = await chromium.launch()
try {
  // ---- the owner makes a page ----
  const owner = await browser.newPage(PHONE)
  await signIn(owner, `owner-${Date.now()}@example.com`, LOG)
  await owner.waitForURL(/\/setup/)
  await makePage(owner, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')
  step('the owner has a live page')

  // ---- 1. own domain: the steps, then the calm "not switched on" message ----
  await owner.goto(`${APP}/more`)
  await owner.getByRole('link', { name: /Your own domain/ }).click()
  await owner.getByRole('heading', { name: 'Your own domain', level: 1 }).waitFor()
  await owner.getByRole('textbox', { name: /Your address/ }).fill('AnuAndRahul.in')
  await owner.getByText('We’ll use www.anuandrahul.in.').waitFor()
  await owner.getByRole('button', { name: 'Hostinger' }).click()
  if ((await owner.getByRole('button', { name: 'Hostinger' }).getAttribute('aria-pressed')) !== 'true')
    fail('the shop chip is not marked as picked')
  await owner.getByText('In Hostinger').waitFor()
  const record = await owner.locator('.record').innerText()
  for (const part of ['CNAME', 'www', 'pages.linksmyevent.com'])
    if (!record.includes(part)) fail(`the record does not show ${part}`)
  await shot(owner, 'own-domain')
  await owner.getByRole('button', { name: 'I’ve added it' }).click()
  await owner.getByText('Own domains aren’t switched on yet. Please try again later.').waitFor()
  step('own domain: address, shop, record, and the not-switched-on message')

  // ---- 2. the owner invites a viewer ----
  const helperEmail = `amma-${Date.now()}@example.com`
  await owner.goto(`${APP}/more`)
  await owner.getByRole('link', { name: /Helpers/ }).click()
  await owner.getByRole('heading', { name: 'Helpers', level: 1 }).waitFor()
  await owner.getByRole('textbox', { name: 'Their email' }).fill(helperEmail)
  await owner.getByRole('radio', { name: /See replies only/ }).check()
  const logStart = readFileSync(LOG, 'utf8').length
  await owner.getByRole('button', { name: 'Send invite' }).click()
  await owner.getByText(`Invite sent to ${helperEmail}`).first().waitFor()
  await owner.getByText('Can see replies only · Invite sent').waitFor()
  await shot(owner, 'helpers')
  const link = await joinLink(logStart)
  step('the owner invited a viewer')

  // ---- 3. the viewer signs in from the link and joins ----
  const amma = await browser.newContext(PHONE).then((c) => c.newPage())
  await amma.goto(link.replace(/^\S*\/account/, APP))
  await amma.waitForURL(/\/signin/)
  const codeStart = readFileSync(LOG, 'utf8').length
  await amma.click('text=Continue with email')
  await amma.fill('input[type=email]', helperEmail)
  await amma.click('text=Send me a code')
  await amma.waitForURL(/\/signin\/code/)
  const code = await (async () => {
    for (let i = 0; i < 40; i++) {
      const m = [
        ...readFileSync(LOG, 'utf8')
          .slice(codeStart)
          .matchAll(/sign-in code is (\d{3}) (\d{3})/g),
      ].at(-1)
      if (m) return m[1] + m[2]
      await new Promise((r) => setTimeout(r, 250))
    }
    throw new Error('no sign-in code')
  })()
  await amma.fill('input[autocomplete="one-time-code"]', code)
  await amma.waitForURL(/\/join\?t=/)
  await amma.getByRole('heading', { name: /You’re a helper on/ }).waitFor()
  await amma.getByRole('link', { name: 'Open the page' }).click()
  step('the viewer joined from the email link')

  // ---- 4. read-only for the viewer ----
  await amma.getByText('You can see replies. Ask the page owner if something needs to change.').waitFor()
  const tabs = await amma.locator('.account-tabs a').allInnerTexts()
  if (tabs.includes('My page') || tabs.includes('Photos'))
    fail(`a viewer sees editing tabs: ${tabs.join(', ')}`)
  if (await amma.getByRole('button', { name: /Make my page live|Publish changes/ }).count())
    fail('a viewer sees a publish button')
  await amma.goto(`${APP}/guests`)
  await amma.getByRole('heading', { name: 'Guests', level: 1 }).waitFor()
  if (await amma.getByRole('button', { name: 'Add guest' }).count()) fail('a viewer sees "Add guest"')
  if (await amma.getByRole('link', { name: /Add many/ }).count()) fail('a viewer sees "Add many"')
  await amma.goto(`${APP}/page`)
  await amma.waitForURL((u) => u.pathname.replace(/\/$/, '').endsWith('/account'))
  await shot(amma, 'viewer-home')
  step('the viewer sees replies and nothing that changes the page')

  // ---- 5. the owner removes the helper ----
  await owner.goto(`${APP}/more/helpers`)
  await owner.getByText('Can see replies only', { exact: true }).waitFor()
  await owner.getByRole('button', { name: `Remove ${helperEmail}` }).click()
  await owner.getByRole('button', { name: 'Remove', exact: true }).click()
  await owner.getByText(/can no longer open your page here/).waitFor()
  await amma.goto(`${APP}/`)
  await amma
    .waitForURL(/\/setup/, { timeout: 10_000 })
    .catch(() => fail('the removed helper still has the page'))
  step('the owner removed the helper; the page is gone from their account')

  if (!process.exitCode) console.log('helpers e2e passed')
} finally {
  await browser.close()
}
