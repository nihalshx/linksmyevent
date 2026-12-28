/**
 * Try first, sign in only to go live (plan 2026-12-02-try-first). Needs the local stack:
 *   pnpm e2e:try-first   (node e2e/with-stack.mjs node e2e/try-first.mjs)
 *
 * Part 1: make a page while signed out; only the public make routes are called, the preview shows the
 * names, and the draft survives a reload, a junk pass, a junk saved draft and blocked storage.
 * Part 2: "Make my page live" asks for sign-in; the draft becomes the page, with the same names, date,
 * functions and design, exactly once.
 * Part 3: signed in, with the beta switch off, a premium design follows the plan lock (no sign-in screen).
 * Turns the beta switch off with `pnpm flag` for part 3 and always turns it back on.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { latestCode, signIn } from './lib/couple.mjs'
import { pastLink, toPublish } from './lib/make.mjs'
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
const next = (page) => page.getByRole('button', { name: /^Next/ }).click()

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
  // "Use it" on the website already chose the design: the names come first, the designs are one step back.
  await heading(page, 'The couple')
  const back = (p) => p.locator('.make-nav').getByRole('button', { name: 'Back', exact: true }).click()
  await back(page)
  await heading(page, 'Pick a design')
  const chip = (name) => page.getByRole('button', { name, exact: true })
  if ((await chip('Wedding').getAttribute('aria-pressed')) !== 'true') fail('Wedding is not picked to start')
  const celeste = page.locator('.design-card', { hasText: 'Céleste' })
  await celeste.waitFor()
  if ((await celeste.getAttribute('aria-pressed')) !== 'true') fail('"Use it" did not pick Céleste')
  // Picking a design starts its preview on the opening, and a tap plays it (owner, 26 Dec 2026).
  await page.getByRole('button', { name: 'Preview' }).click()
  const opened = page.frameLocator('.sheet iframe[title="Preview of your page"]')
  await opened.locator('[data-part="envelope"]').waitFor()
  await page.waitForTimeout(1500)
  await opened.locator('[data-part="envelope"] button').first().click()
  await opened
    .locator('[data-part="envelope"]')
    .waitFor({ state: 'hidden', timeout: 20_000 })
    .catch(() => fail('tapping the envelope in the preview does not open it'))
  await page.getByRole('button', { name: 'Skip the opening' }).click()
  await opened.locator('[data-part="envelope"]').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Play the opening' }).waitFor()
  await page.keyboard.press('Escape')
  step('the preview plays the opening of the design, and can skip it')
  // Céleste comes in one set of colours (the owner's art is blue), so there is nothing to pick.
  const palette = 'Powder blue'
  await next(page)
  await heading(page, 'The couple')
  await page.getByLabel('First partner’s name', { exact: true }).fill('Meera')
  await page.getByLabel('Second partner’s name', { exact: true }).fill('Arjun')
  await next(page)
  await heading(page, 'When and where is the wedding?')
  await page.getByLabel('Date', { exact: true }).fill('2027-03-10')
  await page.getByLabel('Time', { exact: true }).fill('10:30')
  await page.getByLabel('Place', { exact: true }).fill('Temple Hall')
  await page.getByRole('button', { name: 'Preview' }).click()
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
    await page.goto(`${APP}/make`)
    await heading(page, 'Pick a design')
    await page.screenshot({ path: `${process.env.SHOTS}/make-phone-design.png`, fullPage: true })
    await page.goto(`${APP}/make/when`)
  }

  const stray = apiPaths.filter((p) => !p.startsWith('/v1/public/make/') && p !== '/v1/me')
  if (stray.length) fail(`signed out, the page called ${[...new Set(stray)].join(', ')}`)
  if (!apiPaths.includes('/v1/public/make/preview')) fail('the preview endpoint was never called')
  step('only the public make routes were called')

  await page.goto(`${APP}/make`)
  await heading(page, 'Pick a design')
  if ((await page.locator('.design-card', { hasText: 'Céleste' }).getAttribute('aria-pressed')) !== 'true')
    fail('the design was lost on reload')
  await page.goto(`${APP}/make/when`)
  if ((await page.getByLabel('Place', { exact: true }).inputValue()) !== 'Temple Hall')
    fail('the place was lost on reload')
  step('the draft survives a reload')

  // Review Focus 1: a junk pass is replaced quietly.
  await page.evaluate(() =>
    sessionStorage.setItem(
      'lme.makepass',
      JSON.stringify({ pass: `1.${'0'.repeat(64)}`, expiresAt: 9999999999 }),
    ),
  )
  await page.reload()
  await heading(page, 'When and where is the wedding?')
  await page.getByRole('button', { name: 'Preview' }).click()
  await previewShows(page, 'Meera')
  step('a junk pass is replaced and the preview still shows')

  // ---- Part 2: the optional steps, then sign in only to go live ----
  await page.keyboard.press('Escape')
  await next(page)
  await heading(page, 'Make it yours')
  await page.getByLabel('Your line').fill('Together with our families')
  await page.getByRole('button', { name: 'Haldi' }).click()
  await next(page)
  await heading(page, 'Review and publish')
  await page.getByText('Everything needed is filled in').waitFor()
  // Their own link name, checked before they have an account.
  const ownLink = `meera-arjun-${Date.now().toString(36)}`
  await page.getByRole('button', { name: 'Change' }).click()
  await page.getByLabel('Link name').fill(ownLink)
  await page.getByText('That link is free.').waitFor({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Use this link' }).click()
  await page.locator('.make-link-url', { hasText: ownLink }).waitFor()
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    fail('the Publish step scrolls sideways')
  step('extras and publish: a line, a function, their own link')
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
  // The page got the link they chose, so "Choose your link" is not asked again.
  await page.waitForURL(/\/make\/go-live/)
  await heading(page, 'Ready to go live')
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/golive-open.png`, fullPage: true })
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/make\/ready/)
  const made = await events(page)
  if (made.length !== 1) fail(`expected one page, found ${made.length}`)
  const c = made[0]?.content
  if (c?.people.primary !== 'Meera' || c?.people.secondary !== 'Arjun') fail('the names changed')
  if (c?.mainDate !== '2027-03-10') fail(`the date changed: ${c?.mainDate}`)
  const fnNames = c?.functions.map((f) => f.name).join(', ')
  if (fnNames !== 'Haldi, Wedding') fail(`the functions are not the ones chosen: ${fnNames}`)
  if (c?.cover.tagline !== 'Together with our families') fail('the line under the names was lost')
  if (made[0]?.slug !== ownLink) fail(`the link is ${made[0]?.slug}, not ${ownLink}`)
  if (c?.look.templateId !== 'celeste' || c?.look.palette !== 'powder-blue')
    fail(`the design changed: ${c?.look.templateId}/${c?.look.palette}`)
  if (made[0]?.status !== 'live') fail(`the page is ${made[0]?.status}, not live`)
  step('signed in: the same names, date, functions and design went live')

  // Review Focus 3: going back to /make/live does not make a second page.
  await page.goto(`${APP}/make/live`)
  await page.waitForURL((u) => !u.pathname.includes('/make'))
  if ((await events(page)).length !== 1) fail('a second page was made')
  step('back to /make/live: still one page')

  // ---- Part 3: signed in, beta off, a premium design follows the plan lock ----
  // One account has one page (owner, 26 Dec 2026), so this is another couple, signed in before they start.
  await context.close()
  const third = await browser.newContext(PHONE)
  const riyaPage = await third.newPage()
  await signIn(riyaPage, `try-riya-${Date.now()}@example.com`, LOG)
  await riyaPage.waitForURL(/\/make/)
  betaSwitch(false)
  await riyaPage.goto(`${APP}/make?design=celeste`)
  await heading(riyaPage, 'The couple')
  await back(riyaPage)
  await heading(riyaPage, 'Pick a design')
  const again = riyaPage.locator('.design-card', { hasText: 'Céleste' })
  await again.waitFor()
  if ((await again.getAttribute('aria-pressed')) !== 'true') fail('part 3 did not start on Céleste')
  await next(riyaPage)
  await riyaPage.getByLabel('First partner’s name', { exact: true }).fill('Riya')
  await riyaPage.getByLabel('Second partner’s name', { exact: true }).fill('Kabir')
  await next(riyaPage)
  await riyaPage.getByLabel('Date', { exact: true }).fill('2027-05-02')
  await riyaPage.getByLabel('Time', { exact: true }).fill('18:00')
  await riyaPage.getByLabel('Place', { exact: true }).fill('Rose Garden')
  await toPublish(riyaPage)
  await riyaPage.getByRole('button', { name: 'Make my page live' }).click()
  await riyaPage.waitForURL(/\/make\/(live|link|go-live)/)
  step('signed in: "Make my page live" skips sign-in')
  await pastLink(riyaPage)
  await riyaPage.getByText('Céleste is a premium design. Choose how to go live:').waitFor({ timeout: 10_000 })
  if (process.env.SHOTS)
    await riyaPage.screenshot({ path: `${process.env.SHOTS}/golive-locked.png`, fullPage: true })
  const plans = await riyaPage.getByRole('link', { name: 'See Plus plans' }).getAttribute('href')
  if (!plans?.endsWith('/pricing')) fail(`"See Plus plans" goes to ${plans}`)
  await riyaPage.getByRole('radio', { name: /Go live free with Midnight Lace/ }).click()
  await riyaPage.getByRole('button', { name: 'Go live free' }).click()
  await riyaPage.waitForURL(/\/make\/ready/)
  const riya = (await events(riyaPage)).find((e) => e.content.people.primary === 'Riya')
  if (riya?.content.look.templateId !== 'midnight-lace')
    fail(`the locked page went live on ${riya?.content.look.templateId}`)
  if (riya?.status !== 'live') fail('the free choice did not go live')
  step('locked: Plus links to plans; "Go live free" went live on Midnight Lace')

  await third.close()

  // Final review: "Use it" keeps its design even when Next is tapped before the designs arrive.
  const slow = await browser.newContext(PHONE)
  await slow.route('**/v1/public/make/designs', async (route) => {
    await new Promise((r) => setTimeout(r, 2500))
    await route.continue()
  })
  const slowPage = await slow.newPage()
  await slowPage.goto(`${APP}/make?design=celeste`)
  await heading(slowPage, 'The couple')
  await slowPage.getByLabel('First partner’s name', { exact: true }).fill('Asha')
  await slowPage.getByLabel('Second partner’s name', { exact: true }).fill('Dev')
  await back(slowPage)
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
  await heading(junkPage, 'Pick a design')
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
  await heading(blockedPage, 'Pick a design')
  await next(blockedPage)
  await blockedPage.getByLabel('First partner’s name', { exact: true }).fill('Asha')
  await blockedPage.getByLabel('Second partner’s name', { exact: true }).fill('Dev')
  await next(blockedPage)
  await heading(blockedPage, 'When and where is the wedding?')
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
