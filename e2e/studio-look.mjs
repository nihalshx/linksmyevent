/**
 * The studio's visual editor (plan 2026-12-02-studio-editor-and-team, Task 7), with the local stack:
 *   pnpm e2e:studio-look   (node e2e/with-stack.mjs node e2e/studio-look.mjs)
 * The seeded super admin opens Céleste in the studio, changes the names' colour and size, saves and checks
 * (ten checks), sends the look for review, publishes the new version, and the page server shows it.
 */
import { chromium } from 'playwright'
import { ADMIN, signInStaff } from './lib/staff.mjs'

const LOG = process.env.API_LOG
const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS
    ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true })
    : Promise.resolve(null)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
try {
  await signInStaff(page, LOG)
  step('signed in to admin with 2-step login')

  // ---- open Céleste in the studio ----
  await page.goto(`${ADMIN}/designs`)
  const card = page.locator('.design', { hasText: 'Céleste' })
  await card.getByRole('link', { name: 'Edit the look' }).click()
  await page.waitForURL(/\/designs\/celeste\/look/)
  await page.getByRole('heading', { name: 'Céleste', level: 1 }).waitFor()
  await page.locator('.studio-frame iframe').waitFor({ timeout: 20_000 })
  step('the studio shows Céleste with its preview')

  // ---- change the names ----
  await page.locator('.studio-parts').getByRole('button', { name: 'Names', exact: true }).click()
  await page.locator('#c-ink').fill('#5a2a10')
  await page.getByLabel('Size in pixels').fill('64')
  const preview = page.frameLocator('.studio-frame iframe')
  await preview.locator('[data-part="names"]').first().waitFor({ timeout: 15_000 })
  // The preview redraws with the change (the outline marks the chosen part).
  await page.waitForFunction(
    () => document.querySelector('.studio-frame iframe')?.getAttribute('srcdoc')?.includes('#5a2a10'),
    null,
    { timeout: 15_000 },
  )
  await shot(page, 'studio-editor')

  // ---- save, check and send ----
  await page.getByRole('button', { name: 'Save and check' }).click()
  await page.getByText('10 of 10 checks passed').waitFor({ timeout: 60_000 })
  step('saved: 10 of 10 checks passed')
  await page.getByRole('button', { name: 'Send for review' }).click()
  const sent = page.getByText(/Sent for review as version \d+\.\d+\.\d+/)
  await sent.waitFor({ timeout: 60_000 })
  const version = /version (\d+\.\d+\.\d+)/.exec(await sent.textContent())[1]
  step(`sent for review as ${version}`)

  // ---- publish it ----
  await page.goto(`${ADMIN}/designs`)
  await card.getByRole('button', { name: `Publish ${version}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click()
  await page.getByText(`Céleste ${version} is live for couples.`).waitFor({ timeout: 20_000 })
  step(`published ${version}`)

  // ---- the page server shows the look ----
  const link = await page.evaluate(async (v) => {
    const res = await fetch('/api/v1/admin/designs/celeste/preview-link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ version: v }),
    })
    return (await res.json()).url
  }, version)
  const demo = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await demo.goto(link)
  const css = await demo.locator('#lme-look').textContent()
  if (!css?.includes('[data-part="names"]') || !css.includes('#5a2a10'))
    fail(`the page server's look is ${css}`)
  if (!css?.includes('font-size:min(64px,16.41vw)')) fail(`the size is not in the look: ${css}`)
  await shot(demo, 'studio-published')
  step('the page server shows the new look')
} catch (e) {
  fail(e instanceof Error ? e.message : String(e))
  await shot(page, 'studio-failure').catch(() => {})
} finally {
  await browser.close()
}

if (!process.exitCode) console.log('Studio look passed')
