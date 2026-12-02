/**
 * Try first, sign in only to go live (plan 2026-12-02-try-first). Needs the local stack:
 *   pnpm e2e:try-first   (node e2e/with-stack.mjs node e2e/try-first.mjs)
 *
 * Part 1: make a page while signed out; only the public make routes are called, the preview shows the
 * names, and the draft survives a reload, a junk pass, a junk saved draft and blocked storage.
 */
import { chromium } from 'playwright'
import { APP } from './lib/urls.mjs'

const API = (process.env.API_URL ?? 'http://localhost:8787').replace(/\/$/, '')
const root = new URL('..', import.meta.url).pathname

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const PHONE = { viewport: { width: 390, height: 844 } }

/** Waits until the preview frame shows `text` (the frame is sandboxed, so read its srcdoc). */
async function previewShows(page, text) {
  await page.waitForFunction(
    (t) =>
      [...document.querySelectorAll('iframe[title="Preview of your page"]')].some((f) =>
        f.getAttribute('srcdoc')?.includes(t),
      ),
    text,
    { timeout: 15_000 },
  )
}

const heading = (page, text) =>
  page.getByRole('heading', { name: text, level: 1 }).waitFor({ timeout: 10_000 })
const next = (page) => page.getByRole('button', { name: 'Next', exact: true }).click()

const browser = await chromium.launch()
try {
  // ---- Part 1: make a page signed out ----
  const context = await browser.newContext(PHONE)
  const page = await context.newPage()
  const apiPaths = []
  page.on('request', (r) => {
    if (r.url().startsWith(API)) apiPaths.push(new URL(r.url()).pathname)
  })
  await page.goto(`${APP}/make?design=celeste`)
  await heading(page, 'What are you celebrating?')
  await page.getByRole('button', { name: 'Wedding', exact: true }).click()
  await next(page)
  await heading(page, 'Whose wedding is it?')
  await page.getByLabel('First name', { exact: true }).fill('Meera')
  await page.getByLabel('Second name', { exact: true }).fill('Arjun')
  await next(page)
  await heading(page, 'Which functions are you having?')
  const chip = (name) => page.getByRole('button', { name, exact: true })
  if ((await chip('Wedding').getAttribute('aria-pressed')) !== 'true') fail('Wedding is not picked to start')
  await chip('Haldi').click()
  await next(page)
  await heading(page, 'When and where is the wedding?')
  await page.getByLabel('Date', { exact: true }).fill('2027-03-10')
  await page.getByLabel('Time', { exact: true }).fill('10:30')
  await page.getByLabel('Place', { exact: true }).fill('Temple Hall')
  await next(page)
  await heading(page, 'Pick a design')
  const celeste = page.locator('.design-card', { hasText: 'Céleste' })
  await celeste.waitFor()
  if ((await celeste.getAttribute('aria-pressed')) !== 'true') fail('"Use it" did not pick Céleste')
  await next(page)
  await heading(page, 'Pick your colours')
  const second = page.getByRole('radio').nth(1)
  const palette = (await second.textContent())?.trim()
  await second.click()
  await page.getByRole('button', { name: 'See my page' }).click()
  await previewShows(page, 'Meera')
  const frameBox = await page.locator('.sheet .phone-frame').boundingBox()
  if (!frameBox || frameBox.height < 400) fail(`the phone preview is ${frameBox?.height ?? 0}px tall`)
  step(`made a page signed out (Céleste, ${palette}); the preview shows the names`)
  if (process.env.SHOTS) {
    await page.screenshot({ path: `${process.env.SHOTS}/make-phone-preview.png` })
    await page.keyboard.press('Escape')
    await page.screenshot({ path: `${process.env.SHOTS}/make-phone.png`, fullPage: true })
    await page.setViewportSize({ width: 1280, height: 860 })
    await previewShows(page, 'Meera')
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${process.env.SHOTS}/make-computer.png` })
    await page.goto(`${APP}/make/when`)
    await heading(page, 'When and where is the wedding?')
    await page.screenshot({ path: `${process.env.SHOTS}/make-computer-when.png` })
    await page.setViewportSize(PHONE.viewport)
    await page.goto(`${APP}/make/functions`)
    await heading(page, 'Which functions are you having?')
    await page.screenshot({ path: `${process.env.SHOTS}/make-phone-functions.png`, fullPage: true })
    await page.goto(`${APP}/make/colours`)
  }

  const stray = apiPaths.filter((p) => !p.startsWith('/v1/public/make/') && p !== '/v1/me')
  if (stray.length) fail(`signed out, the page called ${[...new Set(stray)].join(', ')}`)
  if (!apiPaths.includes('/v1/public/make/preview')) fail('the preview endpoint was never called')
  step('only the public make routes were called')

  await page.reload()
  await heading(page, 'Pick your colours')
  if ((await page.getByRole('radio', { name: palette }).getAttribute('aria-checked')) !== 'true')
    fail('the colour was lost on reload')
  step('the draft survives a reload')

  // Review Focus 1: a junk pass is replaced quietly.
  await page.evaluate(() =>
    sessionStorage.setItem(
      'lme.makepass',
      JSON.stringify({ pass: `1.${'0'.repeat(64)}`, expiresAt: 9999999999 }),
    ),
  )
  await page.reload()
  await heading(page, 'Pick your colours')
  await page.getByRole('button', { name: 'See my page' }).click()
  await previewShows(page, 'Meera')
  step('a junk pass is replaced and the preview still shows')
  await context.close()

  // Review Focus 2: a broken saved draft starts fresh.
  const junk = await browser.newContext(PHONE)
  await junk.addInitScript(() => localStorage.setItem('lme.make', '{bad'))
  const junkPage = await junk.newPage()
  await junkPage.goto(`${APP}/make`)
  await heading(junkPage, 'What are you celebrating?')
  await junk.close()
  step('a broken saved draft starts fresh')

  // Review Focus 5: blocked storage still works for the visit.
  const blocked = await browser.newContext(PHONE)
  await blocked.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
  })
  const blockedPage = await blocked.newPage()
  await blockedPage.goto(`${APP}/make`)
  await heading(blockedPage, 'What are you celebrating?')
  await next(blockedPage)
  await blockedPage.getByLabel('First name', { exact: true }).fill('Asha')
  await blockedPage.getByLabel('Second name', { exact: true }).fill('Dev')
  await next(blockedPage)
  await heading(blockedPage, 'Which functions are you having?')
  await blocked.close()
  step('blocked storage: the steps still work')
} catch (err) {
  fail(err instanceof Error ? err.message : String(err))
} finally {
  await browser.close()
}
if (!process.exitCode) console.log('Try first passed')
void root
