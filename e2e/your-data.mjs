/**
 * Your data (plan 2026-12-02-admin-support-and-data, Task 8). Needs the local stack, whose API runs the
 * download queue itself:
 *   pnpm e2e:your-data   (node e2e/with-stack.mjs node e2e/your-data.mjs)
 * Sign in, make a page, prepare a download, follow the email's link, download the ZIP, then delete the
 * account and check that signing in again starts fresh.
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

/** The "Open Your data" link from the newest "download is ready" email in the API log. */
async function readyLink(after) {
  for (let i = 0; i < 120; i++) {
    const m = [
      ...readFileSync(LOG, 'utf8')
        .slice(after)
        .matchAll(/Your download is ready[\s\S]*?Open Your data: (\S+)/g),
    ].at(-1)
    if (m) return m[1]
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('no "download is ready" email in the API log')
}

/** File names in a stored ZIP's central directory. */
function zipNames(zip) {
  const end = zip.length - 22
  if (zip.readUInt32LE(end) !== 0x06054b50) throw new Error('not a ZIP')
  let at = zip.readUInt32LE(end + 16)
  const names = []
  for (let i = 0; i < zip.readUInt16LE(end + 10); i++) {
    const len = zip.readUInt16LE(at + 28)
    names.push(zip.subarray(at + 46, at + 46 + len).toString('utf8'))
    at += 46 + len + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
  }
  return names
}

const browser = await chromium.launch()
const email = `data-${Date.now()}@example.com`
try {
  const ctx = await browser.newContext({ ...PHONE, acceptDownloads: true })
  const page = await ctx.newPage()
  await signIn(page, email, LOG)
  await page.waitForURL(/\/make/)
  await makePage(page, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')
  step('a live page')

  // ---- 1. More → Your data ----
  await page.goto(`${APP}/more`)
  await page.getByRole('link', { name: /Your data/ }).click()
  await page.getByRole('heading', { name: 'Your data', level: 1 }).waitFor()
  for (const what of ['Your pages', 'Guests and replies', 'Photos'])
    if (!(await page.locator('.data-what').getByText(what, { exact: true }).isVisible()))
      fail(`"${what}" is not listed`)
  await shot(page, 'your-data')

  // ---- 2. prepare the download; the local queue builds it ----
  const logStart = readFileSync(LOG, 'utf8').length
  await page.getByRole('button', { name: 'Prepare my download' }).click()
  await page.getByText(`We’re preparing it. We’ll email ${email} a link within an hour.`).waitFor()
  step('preparing')
  const link = await readyLink(logStart)
  if (!link.endsWith('/account/more/data')) fail(`the email links to ${link}`)
  step('the email came')

  // ---- 3. the email's link opens Your data, with the download ----
  await page.goto(link.replace(/^https?:\/\/[^/]+\/account/, APP))
  const download = page.getByRole('link', { name: /Download \(ready until/ })
  await download.waitFor({ timeout: 15_000 })
  await shot(page, 'your-data-ready')
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()])
  if (file.suggestedFilename() !== 'linksmyevent-data.zip') fail(`the file is ${file.suggestedFilename()}`)
  const zip = readFileSync(await file.path())
  const names = zipNames(zip)
  if (!names.includes('README.txt')) fail('no README.txt in the ZIP')
  if (!names.some((n) => /^pages\/[^/]+\/page\.json$/.test(n))) fail(`no page.json in the ZIP: ${names}`)
  if (!names.some((n) => n.endsWith('/guests.csv'))) fail('no guests.csv in the ZIP')
  step(`downloaded a ZIP with ${names.length} files`)

  // ---- 4. delete the account ----
  // The account goes to the website's home afterwards; stand in for it here.
  await ctx.route('https://linksmyevent.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<p>home</p>' }),
  )
  await page.getByRole('button', { name: 'Delete my account' }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete everything?' })
  await dialog.waitFor()
  const confirm = dialog.getByRole('button', { name: 'Delete my account' })
  if (await confirm.isEnabled()) fail('the delete button works before typing "delete"')
  await dialog.getByLabel('Type “delete” to confirm').fill('delete')
  await shot(page, 'your-data-delete')
  await Promise.all([page.waitForURL(/\?account=deleted/), confirm.click()])
  step('deleted')

  // ---- 5. signing in again starts fresh ----
  const again = await browser.newPage(PHONE)
  await signIn(again, email, LOG)
  await again.waitForURL(/\/make/)
  step('signing in again starts at the steps to make a page')
} catch (e) {
  fail(e instanceof Error ? e.message : String(e))
} finally {
  await browser.close()
}

if (!process.exitCode) console.log('Your data passed')
