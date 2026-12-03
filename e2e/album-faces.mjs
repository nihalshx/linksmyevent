/**
 * Find yourself by face (plan 2026-12-03-pro-album-faces, Task 6), with the local stack:
 *   pnpm e2e:album-faces   (node e2e/with-stack.mjs node e2e/album-faces.mjs)
 * The real face model runs in the test browser, on the group photos that come with the face library. One
 * photo is in the album twice, so each of its people is in two photos; another photo has other people, in
 * one photo only. A guest then picks a face and sees those two photos.
 */
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const require = createRequire(new URL('../apps/app/package.json', import.meta.url))
const demo = join(dirname(require.resolve('@vladmandic/face-api/package.json')), 'demo')
const TWICE = join(demo, 'sample6.jpg')
const ONCE = join(demo, 'sample3.jpg')
const PHONE = { viewport: { width: 390, height: 844 } }

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null

const browser = await chromium.launch()
const couple = await browser.newPage(PHONE)
couple.on('dialog', (d) => void d.accept())

try {
  await signIn(couple, `faces-${Date.now()}@example.com`, LOG)
  await couple.waitForURL(/\/setup/)
  await makePage(couple, 'Wedding', ['Anu', 'Rahul'], '2026-02-14', 'Haldi')
  const pageUrl = await couple.locator('.link-url').getAttribute('href')

  // ---- one photo before the switch is on: it waits to be looked at ----
  await couple.goto(`${APP}/photos/album/none`)
  await couple.getByRole('heading', { name: 'More photos', level: 1 }).waitFor()
  await couple.setInputFiles('input[type=file]', [TWICE])
  await couple.getByText('1 photo added.').waitFor({ timeout: 60_000 })

  await couple.getByRole('link', { name: 'Photo album' }).click()
  await couple.getByRole('switch', { name: /Find yourself by face/ }).click()
  await couple.getByText('Faces are found as you add photos.').waitFor()
  await couple.getByText('0 people found').waitFor()
  step('face search is on; one photo is waiting to be looked at')

  // ---- photos added now are looked at while they upload ----
  await couple.getByRole('link', { name: /Haldi/ }).click()
  await couple.getByRole('heading', { name: 'Haldi', level: 1 }).waitFor()
  await couple.setInputFiles('input[type=file]', [TWICE, ONCE])
  await couple.getByText('2 photos added.').waitFor({ timeout: 180_000 })
  await couple.getByRole('link', { name: 'Photo album' }).click()
  await couple.getByText(/^[1-9]\d* (person|people) found$/).waitFor({ timeout: 15_000 })
  const before = Number((await couple.locator('.album-people').textContent()).match(/\d+/)[0])
  step(`the model ran in the browser: ${before} people found in two photos`)

  // ---- "Find faces in the photos already here" looks at the first photo ----
  await couple.getByRole('button', { name: 'Find faces in the photos already here' }).click()
  await couple.getByText('Done.').waitFor({ timeout: 120_000 })
  await couple
    .getByRole('button', { name: 'Find faces in the photos already here' })
    .waitFor({ state: 'hidden' })
  const after = Number((await couple.locator('.album-people').textContent()).match(/\d+/)[0])
  if (after !== before) fail(`the same people in a second photo made new people (${before} → ${after})`)
  await shot(couple, 'album-faces')
  step('the same people in a second photo joined the people already found')

  // ---- a guest picks a face and sees that person's two photos ----
  await couple.getByRole('button', { name: 'Publish album' }).click()
  await couple.getByRole('heading', { name: 'Your link now opens the album.' }).waitFor({ timeout: 15_000 })
  const guest = await browser.newPage(PHONE)
  await guest.goto(pageUrl)
  await guest.getByRole('heading', { name: 'Anu & Rahul', level: 1 }).waitFor()
  await guest.locator('[data-al="faces"]:visible').first().click()
  const faces = guest.locator('#al-faces .al-face[data-face]')
  await faces.first().waitFor()
  const offered = await faces.count()
  if (offered < 1 || offered >= before) fail(`guests are offered ${offered} of ${before} people`)
  const loaded = await faces
    .first()
    .locator('img')
    .evaluate((img) => img.decode().then(() => img.naturalWidth > 0))
  if (!loaded) fail('a face picture did not load for a guest')
  await faces.first().click()
  await guest.getByRole('button', { name: 'Show photos of 1 person' }).click()
  await guest.locator('[data-al-results]:not([hidden])').waitFor()
  await guest.getByRole('heading', { name: 'Photos of the person you picked' }).waitFor()
  if ((await guest.locator('[data-al-results] .al-tile').count()) !== 2)
    fail('picking a face does not show that person’s two photos')
  await shot(guest, 'album-faces-guest')
  await guest.getByRole('button', { name: 'Show everyone' }).click()
  if ((await guest.locator('[data-al-sections] .al-tile').count()) !== 3) fail('"Show everyone" does not')
  // Nothing of a face's numbers reaches a guest.
  const data = await guest.evaluate(async () => {
    const { base } = JSON.parse(document.getElementById('lme-album').textContent)
    return (await fetch(`${base}/data.json`)).text()
  })
  if (/centre|"d":/.test(data)) fail('guests were sent face numbers')
  await guest.close()
  step(`a guest is offered ${offered} people, picks one and sees their two photos`)

  // ---- hide a person; then turn it off: every face is deleted ----
  await couple.getByRole('button', { name: 'Hide a face' }).click()
  const sheet = couple.getByRole('dialog')
  await sheet.getByRole('button', { name: /^Person 1,/ }).click()
  await sheet.getByRole('button', { name: /^Person 1,.*hidden$/ }).waitFor()
  await couple.keyboard.press('Escape')
  await couple.getByRole('switch', { name: /Find yourself by face/ }).click()
  await couple.getByText('Face search is off. The faces were deleted.').waitFor()
  if (await couple.locator('.album-people').count()) fail('people are still listed with face search off')
  step('hiding a person works; turning face search off deletes the faces')
} catch (e) {
  fail(e instanceof Error ? e.message.slice(0, 600) : String(e))
  await shot(couple, 'album-faces-failure')?.catch(() => {})
} finally {
  await browser.close()
}

if (!process.exitCode) console.log('Face search passed')
