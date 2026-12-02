/**
 * Try first, sign in only to go live (plan 2026-12-02-try-first). Needs the local stack:
 *   pnpm e2e:try-first   (node e2e/with-stack.mjs node e2e/try-first.mjs)
 *
 * Part 1: make a page while signed out; only the public make routes are called, the preview shows the
 * names, and the draft survives a reload, a junk pass, a junk saved draft and blocked storage.
 * Part 2: "Make my page live" asks for sign-in; the draft becomes the page, with the same names, date,
 * functions and design, exactly once.
 * Part 3: signed in, with the beta switch off, a Plus design follows the plan lock (no sign-in screen).
 * Turns the beta switch off with `pnpm flag` for part 3 and always turns it back on.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { latestCode } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const API = (process.env.API_URL ?? 'http://localhost:8787').replace(/\/$/, '')
const root = new URL('..', import.meta.url).pathname
const LOG = process.env.API_LOG
const email = `try-${Date.now()}@example.com`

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

function betaSwitch(on) {
  const r = spawnSync('pnpm', ['flag', 'set', 'beta_unlimited', on ? 'on' : 'off'], {
    cwd: root,
    encoding: 'utf8',
  })
  if (r.status !== 0) throw new Error(`pnpm flag failed: ${r.stderr}`)
}
/** Reads the API as the signed-in person in `page` (the account's own origin may call it). */
const apiGet = (page, path) =>
  page.evaluate(async ([api, p]) => (await fetch(api + p, { credentials: 'include' })).json(), [API, path])
async function events(page) {
  const { events: list } = await apiGet(page, '/v1/events')
  return Promise.all(list.map(async (e) => (await apiGet(page, `/v1/events/${e.id}`)).event))
}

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

  // ---- Part 2: sign in only to go live ----
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/signin\?/)
  if (!decodeURIComponent(page.url()).includes('next=/make/live'))
    fail(`sign-in forgets the way back: ${page.url()}`)
  const logStart = readFileSync(LOG, 'utf8').length
  await page.click('text=Continue with email')
  await page.fill('input[type=email]', email)
  await page.click('text=Send me a code')
  await page.waitForURL(/\/signin\/code/)
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(LOG, logStart))
  await page.waitForURL(/\/make\/link/)
  await heading(page, 'Choose your link')
  await page.getByRole('button', { name: 'Use this link' }).click()
  await page.waitForURL(/\/make\/go-live/)
  await heading(page, 'Ready to go live')
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/golive-open.png`, fullPage: true })
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/setup\/ready/)
  const made = await events(page)
  if (made.length !== 1) fail(`expected one page, found ${made.length}`)
  const c = made[0]?.content
  if (c?.people.primary !== 'Meera' || c?.people.secondary !== 'Arjun') fail('the names changed')
  if (c?.mainDate !== '2027-03-10') fail(`the date changed: ${c?.mainDate}`)
  const fnNames = c?.functions.map((f) => f.name).join(', ')
  if (fnNames !== 'Haldi, Wedding') fail(`the functions changed: ${fnNames}`)
  if (c?.look.templateId !== 'celeste' || c?.look.palette !== 'blush')
    fail(`the design changed: ${c?.look.templateId}/${c?.look.palette}`)
  if (made[0]?.status !== 'live') fail(`the page is ${made[0]?.status}, not live`)
  step('signed in: the same names, date, functions and design went live')

  // Review Focus 3: going back to /make/live does not make a second page.
  await page.goto(`${APP}/make/live`)
  await page.waitForURL((u) => !u.pathname.includes('/make'))
  if ((await events(page)).length !== 1) fail('a second page was made')
  step('back to /make/live: still one page')

  // ---- Part 3: signed in, beta off, a Plus design follows the plan lock ----
  // Free has one live page once the beta switch is off, so take Meera's page down first.
  const down = await page.evaluate(
    async ([api, id]) =>
      (await fetch(`${api}/v1/events/${id}/unpublish`, { method: 'POST', credentials: 'include' })).status,
    [API, made[0]?.id],
  )
  if (down !== 200) fail(`could not take the first page down (${down})`)
  betaSwitch(false)
  await page.goto(`${APP}/make?design=celeste`)
  await heading(page, 'What are you celebrating?')
  await next(page)
  await page.getByLabel('First name', { exact: true }).fill('Riya')
  await page.getByLabel('Second name', { exact: true }).fill('Kabir')
  await next(page)
  await heading(page, 'Which functions are you having?')
  await next(page)
  await page.getByLabel('Date', { exact: true }).fill('2027-05-02')
  await page.getByLabel('Time', { exact: true }).fill('18:00')
  await page.getByLabel('Place', { exact: true }).fill('Rose Garden')
  await next(page)
  await heading(page, 'Pick a design')
  if ((await page.locator('.design-card', { hasText: 'Céleste' }).getAttribute('aria-pressed')) !== 'true')
    fail('part 3 did not start on Céleste')
  await next(page)
  await heading(page, 'Pick your colours')
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/make\/(live|link)/)
  await page.waitForURL(/\/make\/link/)
  step('signed in: "Make my page live" skips sign-in')
  await page.getByRole('button', { name: 'Use this link' }).click()
  await page.waitForURL(/\/make\/go-live/)
  await page.getByText('Céleste is a Plus design. Choose how to go live:').waitFor({ timeout: 10_000 })
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/golive-locked.png`, fullPage: true })
  const plans = await page.getByRole('link', { name: 'See Plus plans' }).getAttribute('href')
  if (!plans?.endsWith('/pricing')) fail(`"See Plus plans" goes to ${plans}`)
  await page.getByRole('radio', { name: /Go live free with Simple/ }).click()
  await page.getByRole('button', { name: 'Go live free' }).click()
  await page.waitForURL(/\/setup\/ready/)
  const riya = (await events(page)).find((e) => e.content.people.primary === 'Riya')
  if (riya?.content.look.templateId !== 'starter')
    fail(`the locked page went live on ${riya?.content.look.templateId}`)
  if (riya?.status !== 'live') fail('the free choice did not go live')
  step('locked: Plus links to plans; "Go live free" went live on Simple')

  // Final review: a second name typed for a wedding must not reach a birthday page, where it can't be seen.
  await page.goto(`${APP}/make`)
  await heading(page, 'What are you celebrating?')
  await next(page)
  await page.getByLabel('First name', { exact: true }).fill('Zoya')
  await page.getByLabel('Second name', { exact: true }).fill('Imran')
  await page.locator('.make-nav').getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Birthday', exact: true }).click()
  await next(page)
  await heading(page, 'Whose birthday is it?')
  await next(page)
  await next(page)
  await page.getByLabel('Date', { exact: true }).fill('2027-08-01')
  await page.getByLabel('Time', { exact: true }).fill('17:00')
  await page.getByLabel('Place', { exact: true }).fill('Home')
  await next(page)
  await next(page)
  const sent = page.waitForRequest((r) => r.url().endsWith('/v1/events/from-draft'))
  await page.getByRole('button', { name: 'Make my page live' }).click()
  const draftSent = JSON.parse((await sent).postData() ?? '{}').draft
  if (draftSent?.secondary !== undefined)
    fail(`a birthday page got a hidden second name: ${draftSent.secondary}`)
  await page.waitForURL(/\/make\/link/)
  step('a second name left from a wedding does not reach a birthday page')
  await context.close()

  // Final review: "Use it" keeps its design even when Next is tapped before the designs arrive.
  const slow = await browser.newContext(PHONE)
  await slow.route('**/v1/public/make/designs', async (route) => {
    await new Promise((r) => setTimeout(r, 2500))
    await route.continue()
  })
  const slowPage = await slow.newPage()
  await slowPage.goto(`${APP}/make?design=celeste`)
  await heading(slowPage, 'What are you celebrating?')
  await next(slowPage)
  await slowPage.getByLabel('First name', { exact: true }).fill('Asha')
  await slowPage.getByLabel('Second name', { exact: true }).fill('Dev')
  await next(slowPage)
  await next(slowPage)
  await slowPage.getByLabel('Date', { exact: true }).fill('2027-03-10')
  await slowPage.getByLabel('Time', { exact: true }).fill('10:30')
  await slowPage.getByLabel('Place', { exact: true }).fill('Temple Hall')
  await next(slowPage)
  const slowCard = slowPage.locator('.design-card', { hasText: 'Céleste' })
  await slowCard.waitFor()
  if ((await slowCard.getAttribute('aria-pressed')) !== 'true')
    fail('"Use it" lost its design on a slow list')
  await slow.close()
  step('"Use it" keeps its design when the list is slow')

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
  for (const ctx of browser.contexts())
    for (const p of ctx.pages())
      await p.screenshot({ path: `${root}.wrangler/try-first-failure.png` }).catch(() => {})
} finally {
  betaSwitch(true)
  await browser.close()
}
if (!process.exitCode) console.log('Try first passed')
