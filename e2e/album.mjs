/**
 * The Pro photo album (plan 2026-12-03-pro-album-faces, Task 4), with the local stack:
 *   pnpm e2e:album   (node e2e/with-stack.mjs node e2e/album.mjs)
 * A page whose day has passed: photos go into two sections, the album is published, the page link shows it
 * to guests with both sections, and switching back brings the invitation back. On a phone and a computer.
 */
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const photo = (n) =>
  new URL(`../packages/template-kit/sample-photos/med_sample000${n}/1600.webp`, import.meta.url).pathname
const SIZES = {
  phone: { viewport: { width: 390, height: 844 } },
  computer: { viewport: { width: 1280, height: 800 } },
}

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null

const browser = await chromium.launch()

for (const [size, options] of Object.entries(SIZES)) {
  const couple = await browser.newPage(options)
  couple.on('dialog', (d) => void d.accept())
  try {
    await signIn(couple, `album-${size}-${Date.now()}@example.com`, LOG)
    await couple.waitForURL(/\/setup/)
    await makePage(couple, 'Wedding', ['Anu', 'Rahul'], '2026-02-14', 'Haldi')
    const pageUrl = await couple.locator('.link-url').getAttribute('href')
    step(`${size}: a live page whose day has passed`)

    // ---- from Photos into the album ----
    await couple.goto(`${APP}/photos`)
    await couple.getByRole('link', { name: /Photo album/ }).click()
    await couple.getByRole('heading', { name: /Photo album/, level: 1 }).waitFor()
    await couple.getByText('0 photos').first().waitFor()
    if (!(await couple.getByRole('button', { name: 'Publish album' }).isDisabled()))
      fail(`${size}: an empty album can be published`)

    // ---- two photos into the function, one into "More photos" ----
    await couple.getByRole('link', { name: /Haldi/ }).click()
    await couple.getByRole('heading', { name: 'Haldi', level: 1 }).waitFor()
    await couple.setInputFiles('input[type=file]', [photo(1), photo(2)])
    await couple.getByText('2 photos added.').waitFor({ timeout: 60_000 })
    await couple.getByRole('button', { name: 'OK' }).click()
    if ((await couple.locator('.album-grid li').count()) !== 2) fail(`${size}: Haldi does not show 2 photos`)
    // The second photo becomes the cover.
    await couple.getByRole('button', { name: 'Select' }).click()
    await couple.getByRole('button', { name: 'Choose photo 2' }).click()
    await shot(couple, `album-section-${size}`)
    await couple.getByRole('button', { name: 'Use as the album cover' }).click()
    await couple.getByText('This photo is now the album’s cover.').waitFor()
    await couple.locator('.album-cover-tag').waitFor()

    await couple.getByRole('link', { name: 'Photo album' }).click()
    await couple.getByRole('link', { name: /More photos/ }).click()
    await couple.getByRole('heading', { name: 'More photos', level: 1 }).waitFor()
    await couple.setInputFiles('input[type=file]', [photo(3)])
    await couple.getByText('1 photo added.').waitFor({ timeout: 60_000 })
    step(`${size}: three photos in two sections, and a cover`)

    // ---- publish ----
    await couple.getByRole('link', { name: 'Photo album' }).click()
    await couple.getByText('3 photos').first().waitFor()
    await shot(couple, `album-${size}`)
    // Guests may download; the couple asks for the whole album as ZIP files.
    await couple.getByRole('switch', { name: /Guests can download photos/ }).click()
    await couple.getByText('Guests can download photos.').waitFor()
    await couple.getByRole('button', { name: 'Email me the link' }).click()
    const zipLink = couple.locator('.album-zips a')
    await zipLink.waitFor({ timeout: 40_000 })
    const mine = await couple.request.get(await zipLink.getAttribute('href'))
    if (mine.status() !== 200 || (await mine.body()).subarray(0, 2).toString() !== 'PK')
      fail(`${size}: the couple's album ZIP did not download`)
    step(`${size}: the whole album is ready as a ZIP file`)

    await couple.getByRole('button', { name: 'Publish album' }).click()
    await couple.getByRole('heading', { name: 'Your link now opens the album.' }).waitFor({ timeout: 15_000 })

    const guest = await browser.newPage(options)
    await guest.goto(pageUrl)
    await guest.getByRole('heading', { name: 'Anu & Rahul', level: 1 }).waitFor()
    await guest.getByRole('heading', { name: 'Haldi', level: 2 }).waitFor()
    await guest.getByRole('heading', { name: 'More photos', level: 2 }).waitFor()
    if ((await guest.locator('.al-tile').count()) !== 3) fail(`${size}: guests do not see 3 photos`)
    if (await guest.getByText('Send my reply').count()) fail(`${size}: the album still shows the invitation`)
    const loaded = await guest
      .locator('.al-tile img')
      .first()
      .evaluate((img) => img.decode().then(() => img.naturalWidth > 0))
    if (!loaded) fail(`${size}: an album photo did not load for a guest`)
    // "Download all photos": one ZIP for each function.
    if (!(await guest.locator('[data-al="zips"]:visible').count()))
      await guest.locator('[data-al="menu"]:visible').first().click()
    await guest.locator('[data-al="zips"]:visible').first().click()
    const zips = guest.locator('[data-al-zips] a')
    await zips.first().waitFor()
    if ((await zips.count()) !== 2) fail(`${size}: guests are not offered a ZIP for each function`)
    const theirs = await guest.evaluate(
      async (href) => {
        const res = await fetch(href)
        const bytes = new Uint8Array(await res.arrayBuffer())
        return `${res.status} ${String.fromCharCode(bytes[0], bytes[1])}`
      },
      await zips.first().getAttribute('href'),
    )
    if (theirs !== '200 PK') fail(`${size}: a guest's ZIP did not download`)
    await guest.locator('#al-zips [data-al="close"]').first().click()
    // A photo opens large.
    await guest.locator('.al-tile a').first().click()
    await guest.locator('#al-view[open]').waitFor()
    await shot(guest, `album-guest-${size}`)
    await guest.close()
    step(`${size}: the page link shows guests the album, with both sections`)

    // ---- Home says so, and switching back brings the invitation ----
    await couple.goto(`${APP}/photos/album`)
    await couple.getByRole('button', { name: 'Show the invitation again' }).click()
    await couple.getByRole('heading', { name: 'Publish the album' }).waitFor({ timeout: 15_000 })
    const again = await browser.newPage(options)
    await again.goto(pageUrl)
    await again.waitForSelector('text=Send my reply')
    if (await again.locator('.al-tile').count()) fail(`${size}: the album is still at the page link`)
    await again.close()
    step(`${size}: "Show the invitation again" brings the invitation back`)

    // ---- delete: the count follows ----
    await couple.getByRole('link', { name: /Haldi/ }).click()
    await couple.getByRole('button', { name: 'Select' }).click()
    await couple.getByRole('button', { name: 'Choose photo 1' }).click()
    await couple.getByRole('button', { name: 'Delete' }).click()
    await couple.getByText('Photo deleted.').waitFor()
    await couple.getByText('1 photo', { exact: true }).waitFor()
    step(`${size}: a chosen photo is deleted`)
  } catch (e) {
    fail(`${size}: ${e instanceof Error ? e.message : String(e)}`)
    await shot(couple, `album-failure-${size}`)?.catch(() => {})
  } finally {
    await couple.close()
  }
}
await browser.close()

if (!process.exitCode) console.log('Photo album passed')
