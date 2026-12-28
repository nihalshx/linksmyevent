/**
 * The main couple flow, end to end in a real browser (phase 1: "a new user goes from sign-in to a
 * live page in under 5 minutes on a phone"). Needs the dev servers running:
 *   API (8787, logs to $API_LOG), render (8788), app (5173), with `pnpm dev:data` done.
 *   API_LOG=/path/to/api.log SHOTS=/tmp/shots node e2e/couple-flow.mjs
 */
import { existsSync, readFileSync, readdirSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { checkContrast, checkLook, checkStill } from './lib/look.mjs'
import { pastLink } from './lib/make.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const SHOTS = process.env.SHOTS
const PHOTO = new URL('../packages/template-kit/sample-photos/med_sample0003/1600.webp', import.meta.url)
  .pathname
const email = `couple-${Date.now()}@example.com`
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
// Wait out the 0.6 s screen fade-in so screenshots show the real colours.
const shot = async (page, name) => {
  if (!SHOTS) return
  await page.waitForTimeout(700)
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true })
}
// New-look checks on the screen as it is now (Phase B): font, colours, touch targets, contrast.
const look = async (page, where, { contrast = false } = {}) => {
  for (const p of await checkLook(page, where)) fail(p)
  if (contrast) for (const p of await checkContrast(page, where)) fail(p)
}

async function latestCode(after) {
  for (let i = 0; i < 40; i++) {
    const text = readFileSync(LOG, 'utf8').slice(after)
    const m = [...text.matchAll(/sign-in code is (\d{3}) (\d{3})/g)].at(-1)
    if (m) return m[1] + m[2]
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('no sign-in code in the API log')
}

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: true,
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on(
  'console',
  (m) =>
    m.type() === 'error' &&
    !/fonts\.g|favicon|401 \(Unauthorized\)/.test(m.text()) &&
    // The design pictures live on the website; the account alone (this local stack) draws the cover instead.
    !/\/designs\/[a-z-]+-\d+\.webp/.test(m.location()?.url ?? '') &&
    errors.push(`${m.text()} ${m.location()?.url ?? ''}`.trim()),
)

// Sign-in look on its own pages: phones never download the computer-only phone art (slow networks),
// computers show both pictures, and nothing moves when reduced motion is asked for.
async function signInLook() {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  const asked = []
  phone.on('request', (r) => asked.push(r.url()))
  await phone.goto(`${APP}/signin`, { waitUntil: 'networkidle' })
  if (asked.some((u) => u.endsWith('/signin/phones.webp'))) fail('sign-in: phone downloaded the phone art')
  for (const p of await checkStill(phone, 'sign-in (phone)')) fail(p)
  await phone.close()
  const computer = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  await computer.goto(`${APP}/signin`, { waitUntil: 'networkidle' })
  const art = await computer.evaluate(() =>
    [...document.querySelectorAll('.signin-art img')].map((i) => ({
      src: i.currentSrc,
      ok: i.complete && i.naturalWidth > 1 && i.getBoundingClientRect().width > 0,
    })),
  )
  if (!art.some((a) => a.ok && a.src.endsWith('/signin/phones.webp'))) fail('sign-in: phone art not shown')
  if (!art.some((a) => a.ok && a.src.endsWith('/signin/hand-dots.svg'))) fail('sign-in: hand art not shown')
  for (const p of await checkStill(computer, 'sign-in (computer)')) fail(p)
  for (const p of await checkLook(computer, 'sign-in (computer)')) fail(p)
  await computer.close()
}

try {
  // ---- 1.11 sign in with an email code ----
  await signInLook()
  await page.goto(APP)
  await page.waitForURL(/\/signin/)
  await shot(page, '01-signin')
  await look(page, 'sign-in', { contrast: true })
  if (
    !(await page
      .getByRole('heading', { name: 'Every celebration, one beautiful link' })
      .waitFor({ timeout: 5000 })
      .then(
        () => true,
        () => false,
      ))
  )
    fail('sign-in: heading "Every celebration, one beautiful link" is missing')
  await page.keyboard.press('Tab') // first stop: the logo link, then "Continue with Google"
  await page.keyboard.press('Tab')
  const focused = await page.evaluate(() => ({
    text: document.activeElement.textContent.trim(),
    ring: getComputedStyle(document.activeElement).outlineStyle,
  }))
  if (!focused.text.includes('Continue with Google')) fail(`sign-in: Tab reached "${focused.text}"`)
  if (focused.ring === 'none') fail('sign-in: no focus ring on "Continue with Google"')
  const logStart = readFileSync(LOG, 'utf8').length
  await page.click('text=Continue with email')
  await page.fill('input[type=email]', email)
  await page.click('text=Send me a code')
  await page.waitForURL(/\/signin\/code/)
  await shot(page, '02-code')
  await look(page, 'code')
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(logStart))
  // New people start at the designs (design first, owner 4 Dec 2026).
  await page.waitForURL(/\/make$/)
  step('signed in, sent to make a page')

  // ---- 1.12 making the page: design, names, when and where; then the link and going live ----
  await page.locator('.design-card').first().waitFor()
  await shot(page, '03-design')
  await look(page, 'make: design')
  // The steps by name, as pills, with where they are (owner, 28 Dec 2026).
  const steps = page.getByRole('navigation', { name: 'Steps' })
  if ((await steps.getByText('Step 1 of 5').count()) !== 1) fail('make: "Step 1 of 5" is missing')
  const pills = (await steps.getByRole('button').allTextContents()).map((t) => t.replace(/^\d/, ''))
  if (pills.join(', ') !== 'Design, Couple, Details, Extras, Publish') fail(`make: the steps are ${pills}`)
  const wedding = page.locator('.make-chips').getByRole('button', { name: 'Wedding', exact: true })
  await wedding.click()
  const picked = await wedding.evaluate((el) => ({
    pressed: el.getAttribute('aria-pressed'),
    background: getComputedStyle(el).backgroundColor,
  }))
  if (picked.pressed !== 'true' || picked.background !== 'rgb(35, 24, 21)')
    fail(`make: picked Wedding chip looks wrong ${JSON.stringify(picked)}`)
  if (!(await page.locator('.design-card[aria-pressed="true"]').count())) fail('make: no design is picked')
  await page.locator('.make-nav').getByRole('button', { name: /^Next/ }).click()
  await page.getByRole('heading', { name: 'The couple', level: 1 }).waitFor()
  await page.fill('label:has-text("First partner’s name") input', 'Anjali')
  await page.fill('label:has-text("Second partner’s name") input', 'Vishnu')
  await shot(page, '04-names')
  await look(page, 'make: names')
  await page.locator('.make-nav').getByRole('button', { name: /^Next/ }).click()
  await page.getByRole('heading', { name: 'When and where is the wedding?', level: 1 }).waitFor()
  await page.fill('label:has-text("Date") input', '2027-05-07')
  await page.fill('label:has-text("Time") input', '10:30')
  await page.fill('label:has-text("Place") input', 'Guruvayur Temple Hall')
  await page.fill(
    'label:has-text("Google Maps link") input',
    'https://www.google.com/maps/place/Guruvayur+Temple/@10.5946,76.0411,17z',
  )
  await shot(page, '05-when')
  await look(page, 'make: when')
  await page.locator('.make-nav').getByRole('button', { name: /^Next/ }).click()
  await page.getByRole('heading', { name: 'Make it yours', level: 1 }).waitFor()
  await page.getByRole('button', { name: 'No music' }).waitFor()
  await shot(page, '05b-extras')
  await look(page, 'make: extras')
  await page.locator('.make-nav').getByRole('button', { name: /^Next/ }).click()
  await page.getByRole('heading', { name: 'Review and publish', level: 1 }).waitFor()
  await page.waitForSelector('text=Everything needed is filled in')
  await shot(page, '06-publish')
  await look(page, 'make: publish')
  await page.locator('.make-nav').getByRole('button', { name: 'Make my page live' }).click()
  await pastLink(page)
  await page.getByRole('heading', { name: 'Ready to go live', level: 1 }).waitFor()
  await shot(page, '07-go-live')
  await look(page, 'make: go live')
  await page.getByRole('button', { name: 'Make my page live' }).click()
  await page.waitForURL(/\/make\/ready/)
  step('page made: design, names, when and where, link, live')
  const url = await page.locator('.link-url').getAttribute('href')
  await shot(page, '08-ready')
  await look(page, 'ready')
  const ready = await page.evaluate(() => {
    const h = [...document.querySelectorAll('h1')].find((x) => x.textContent.includes('Your page is ready'))
    const serif = h
      ? [h, ...h.querySelectorAll('*')].some((el) => /Cormorant/.test(getComputedStyle(el).fontFamily))
      : null
    const logo = document.querySelector('img[src*="draw-once"]')
    return { heading: Boolean(h), serif, logo: logo && logo.getAttribute('loading') }
  })
  if (!ready.heading || ready.serif || ready.logo !== 'lazy')
    fail(`ready screen looks wrong ${JSON.stringify(ready)}`)
  step(`page live at ${url} (target: under 5 minutes)`)

  // ---- 1.25 beta feedback: one tap, then a few words ----
  await page.click('button.face[aria-label="Very easy"]')
  await page.waitForSelector('text=Thank you! Anything we should fix or add?')
  await page.fill('.ready-feedback textarea', 'So easy. Please add a Malayalam font.')
  await page.check('.ready-feedback input[type=checkbox]')
  await shot(page, '08b-feedback')
  await page.click('.ready-feedback button[type=submit]')
  await page.waitForSelector('.feedback-done')
  step('rated it and sent a note')

  // ---- the guest side: open the page and reply ----
  const guest = await context.newPage()
  const res = await guest.goto(url)
  if (res.status() !== 200) fail(`live page answered ${res.status()}`)
  // The design every new page starts on (Midnight Lace): open the envelope, then the reply sheet.
  await guest.getByRole('button', { name: 'Open the invitation' }).click()
  await guest.getByRole('button', { name: 'Reply online' }).click({ timeout: 15_000 })
  const sheet = guest.locator('#ml-sheet')
  await sheet.getByLabel('Your name').fill('Meera Menon')
  await sheet.getByLabel('Phone (optional)').fill('98950 12345')
  await sheet.getByText('Joyfully yes').first().click()
  await shot(guest, '08-guest-reply')
  await sheet.getByRole('button', { name: 'Send RSVP' }).click()
  await sheet.getByRole('status').filter({ hasText: /\S/ }).first().waitFor({ timeout: 15_000 })
  // The design's own thank-you, with the guest's name.
  const thanks = guest.locator('.lme-ty-card[open]')
  await thanks.getByText('Meera Menon').waitFor({ timeout: 10_000 })
  await guest.waitForTimeout(3500)
  await shot(guest, '08b-guest-thanks')
  await thanks.getByRole('button', { name: 'Back to the invitation' }).click()
  await thanks.waitFor({ state: 'detached' })
  await guest.close()
  step('a guest replied on the live page')

  // ---- 1.14 Home ----
  await page.click('text=Go to Home')
  await page.waitForSelector('text=/(people|person)( are| is)? coming/')
  await shot(page, '09-home')
  await look(page, 'home', { contrast: true })
  // New look (17 Dec 2026): one next step in a peach card, then the link in a white card.
  const nextCard = await page
    .locator('.next-card')
    .evaluate((el) => getComputedStyle(el).backgroundColor)
    .catch(() => 'missing')
  if (nextCard !== 'rgb(252, 230, 204)') fail(`home: next step card is ${nextCard}`)
  if (!(await page.locator('.next-card .btn-primary').count())) fail('home: the next step has no button')
  if ((await page.locator('.reply-boxes .reply-box').count()) !== 3)
    fail('home: the three reply boxes are missing')
  const waButton = await page
    .getByRole('link', { name: 'Share on WhatsApp' })
    .evaluate((el) => getComputedStyle(el).backgroundColor)
    .catch(() => 'missing')
  if (waButton !== 'rgb(16, 124, 65)') fail(`home: WhatsApp button is ${waButton}`)
  if (
    !(await page
      .getByRole('heading', { name: /days to your wedding|Your wedding/, level: 1 })
      .waitFor({ timeout: 5000 })
      .then(
        () => true,
        () => false,
      ))
  )
    fail('home: the days-to-go heading is missing')
  // The account wears the website (plan 2026-11-30-one-website): header and six tabs, no old bars.
  const phoneShell = await page.evaluate(() => {
    const tabs = document.querySelector('nav[aria-label="Your account"]')
    return {
      header: Boolean(document.querySelector('header.site-header')),
      links: tabs ? tabs.querySelectorAll('a').length : 0,
      tabsShown: Boolean(tabs && tabs.getBoundingClientRect().height > 0),
      oldBars: document.querySelectorAll('nav.tabbar, aside.sidebar').length,
    }
  })
  if (!phoneShell.header || phoneShell.links !== 6 || !phoneShell.tabsShown || phoneShell.oldBars)
    fail(`home (phone): header/tabs wrong ${JSON.stringify(phoneShell)}`)
  step('home shows the reply')

  // ---- 1.17 Guests: add, match reply, remind ----
  await page.getByRole('navigation', { name: 'Your account' }).getByRole('link', { name: 'Guests' }).click()
  await page.waitForSelector('text=1 new reply')
  await page.click('button:has-text("Add to my list")')
  await page.waitForSelector('.list-row:has-text("Meera Menon") .pill-coming')
  const pill = await page
    .locator('.list-row:has-text("Meera Menon") .pill-coming')
    .evaluate((el) => `${getComputedStyle(el).backgroundColor} / ${getComputedStyle(el).color}`)
  if (pill !== 'rgb(221, 240, 227) / rgb(31, 90, 55)') fail(`guests: "Coming" pill is ${pill}`)
  const addGuest = page.getByRole('button', { name: 'Add guest', exact: true })
  // New look: "Add guest" is the first big button on the screen, not a floating one.
  const placed = await addGuest.evaluate((el) => ({
    position: getComputedStyle(el).position,
    wide: el.getBoundingClientRect().width > 300,
  }))
  if (placed.position !== 'static' || !placed.wide) fail(`guests: "Add guest" is ${JSON.stringify(placed)}`)
  await addGuest.click()
  await page.locator('dialog.sheet[open]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
  const backTo = await page.evaluate(() => document.activeElement?.textContent?.trim())
  if (backTo !== 'Add guest') fail(`guests: after Escape, focus is on "${backTo}"`)
  await addGuest.click()
  await page.fill('dialog[open] label:has-text("Name") input', 'Ravi Uncle')
  await page.fill('dialog[open] label:has-text("WhatsApp number") input', '99887 76655')
  await page.click('dialog[open] button:has-text("Save guest")')
  await page.waitForSelector('.guest-li:has-text("Ravi Uncle") .row-remind')
  await page.getByText('1 person has not replied').waitFor()
  await page.click('button:has-text("Remind on WhatsApp")')
  const wa = await page.locator('a:has-text("Send on WhatsApp")').getAttribute('href')
  if (!wa.startsWith('https://wa.me/919988776655?text=')) fail(`reminder link is ${wa}`)
  await shot(page, '10-guests-remind')
  await look(page, 'guests', { contrast: true })
  step('guest list, reply linked, reminder ready')

  // ---- 1.16 Photos ----
  await page.getByRole('navigation', { name: 'Your account' }).getByRole('link', { name: 'Photos' }).click()
  await page.setInputFiles('.spot[data-spot="cover"] input[type=file]', PHOTO)
  await page.waitForSelector('.spot[data-spot="cover"] img')
  await shot(page, '11-photos')
  await look(page, 'photos')
  const photoLook = await page.evaluate(() => {
    const p = document.querySelector('.spot-frame')
    return {
      radius: p ? parseFloat(getComputedStyle(p).borderTopLeftRadius) : 0,
      note: document.body.innerText.includes('Only you and your helpers can add them.'),
    }
  })
  if (photoLook.radius < 18 || !photoLook.note) fail(`photos: ${JSON.stringify(photoLook)}`)
  step('photo resized, uploaded and set as cover')

  // ---- 1.15 My page: add a function, toggle a section, preview, publish ----
  await page.getByRole('navigation', { name: 'Your account' }).getByRole('link', { name: 'My page' }).click()
  await page.waitForSelector('.part-row')
  // The steps start the page with its main function; more are added here, each with its own time and map.
  await page.click('.part-row[data-part="functions"]')
  await page.waitForSelector('.fn-card:has-text("Wedding")')
  await page.getByRole('button', { name: 'Add a function' }).click()
  await page.fill('dialog[open] label:has-text("Name") input', 'Haldi')
  await page.fill('dialog[open] label:has-text("Starts") input', '09:00')
  await page.fill('dialog[open] label:has-text("Venue name") input', 'Anjali’s home')
  await page.fill(
    'dialog[open] label:has-text("Google Maps link") input',
    'https://www.google.com/maps/place/Thrissur/@10.5276,76.2144,13z',
  )
  await page.locator('dialog[open] label:has-text("Venue name") input').focus()
  await page.waitForSelector('text=Map and directions added')
  await page.click('dialog[open] button:has-text("Add function")')
  await page.waitForSelector('.fn-card:has-text("Haldi")')
  await shot(page, '12a-functions')
  await page.click('button:has-text("Save")')
  await page.waitForURL(/\/page$/)
  await page.click('.part-row[data-part="faq"]')
  await page.click('text=Add a question')
  await page.fill('label:has-text("Question") input', 'Is there parking?')
  await page.fill('label:has-text("Answer") textarea', 'Yes, at the temple.')
  await page.click('button:has-text("Save")')
  await page.waitForURL(/\/page$/)
  await page.click('.preview-btn')
  await page.waitForSelector('dialog[open] iframe[title="Preview of your page"]')
  await page.waitForTimeout(800)
  await shot(page, '12-preview')
  await page.click('[aria-label="Close"]')
  await page.click('button:has-text("Publish changes")')
  await page.waitForSelector('text=Published. Everyone sees the changes within a minute.')
  await shot(page, '13-mypage')
  await look(page, 'my page', { contrast: true })
  await page.getByRole('link', { name: 'Change the order' }).click()
  await page.waitForURL(/\/page\/arrange$/)
  await page.waitForSelector('.arrange-row')
  await look(page, 'order of my page', { contrast: true })
  const switches = await page
    .locator('.arrange-row input.toggle')
    .evaluateAll((els) =>
      els.map((el) => ({ role: el.getAttribute('role'), h: Math.round(el.getBoundingClientRect().height) })),
    )
  if (!switches.length || switches.some((t) => t.role !== 'switch' || t.h < 44))
    fail(`my page: switches ${JSON.stringify(switches)}`)
  await page.locator('.arrange-row[data-part="functions"] .arrange-move').last().focus()
  await page.keyboard.press('Tab')
  const onSwitch = await page.evaluate(() => ({
    role: document.activeElement.getAttribute('role'),
    ring: getComputedStyle(document.activeElement).outlineStyle,
  }))
  if (onSwitch.role !== 'switch' || onSwitch.ring === 'none')
    fail(`my page: Tab after a part's arrows lands on ${JSON.stringify(onSwitch)}`)
  // Chromium resolves *.localhost; Node's HTTP client doesn't, so read the live page in a tab.
  // Pages are cached at the edge; a publish reaches everyone within about a minute (KV read cache).
  const check = await context.newPage()
  let live = ''
  for (let i = 0; i < 16 && !(live.includes('Is there parking?') && live.includes('Haldi')); i++) {
    if (i) await check.waitForTimeout(5000)
    await check.goto(url)
    live = await check.content()
  }
  await check.close()
  if (!live.includes('Is there parking?')) fail('published change is not on the live page')
  if (!live.includes('Haldi')) fail('the function added in My page is not on the live page')
  // The Google Maps link typed on the "when and where" step reaches the live page (as given, or as its place).
  if (!live.includes('10.5946,76.0411')) fail('the map link from the steps is not on the live page')
  if (!/\/_m\/evt_[^/]+\/med_/.test(live)) fail('cover photo is not on the live page')
  step('function added, section edited, previewed and published; live page updated')

  // ---- 1.18 Share & QR ----
  await page.goto(`${APP}/share`)
  await page.waitForSelector('svg.qr')
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.click('text=Download PDF')])
  const bytes = readFileSync(await pdf.path())
  if (!bytes.subarray(0, 8).toString().startsWith('%PDF-1.4')) fail('PDF download is not a PDF')
  await shot(page, '14-share')
  await look(page, 'share')
  if (!(await page.getByRole('button', { name: 'Download image' }).count()))
    fail('share: "Download image" is missing')

  // ---- More ----
  await page.goto(`${APP}/more`)
  const signOut = page.getByRole('button', { name: 'Sign out' })
  await signOut.waitFor()
  await shot(page, '15-more')
  await look(page, 'more', { contrast: true })
  const signOutRadius = await signOut.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))
  if (signOutRadius < 22) fail(`more: "Sign out" is not a pill (${signOutRadius} px)`)
  step('QR shown, A6 card PDF downloaded')

  // ---- desktop layout ----
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [path, name] of [
    ['/', '20-home-desktop'],
    ['/page', '21-mypage-desktop'],
    ['/page/cover', '23-editor-desktop'],
    ['/guests', '22-guests-desktop'],
  ]) {
    await page.goto(APP + path)
    await page.waitForTimeout(1200)
    await shot(page, name)
    await look(page, name, { contrast: true })
    if (path === '/page/cover') {
      const cols = await page.evaluate(() =>
        ['.edit-form', '.edit-preview'].map((sel) => {
          const r = document.querySelector(sel)?.getBoundingClientRect()
          return r && r.width > 0 ? { left: r.left, right: r.right, top: r.top } : null
        }),
      )
      const [form, preview] = cols
      const side =
        form && preview && form.right <= preview.left ? Math.abs(form.top - preview.top) < 120 : false
      if (!side) fail(`editor (computer): form and preview not side by side ${JSON.stringify(cols)}`)
    }
    if (path === '/') {
      const computerShell = await page.evaluate(() => {
        const site = document.querySelector('nav[aria-label="Website"]')
        const tabs = document.querySelector('nav[aria-label="Your account"]')
        return {
          siteShown: Boolean(site && site.getBoundingClientRect().width > 0),
          tabs: tabs ? [...tabs.querySelectorAll('a')].map((a) => a.textContent.trim()) : [],
          sidebar: Boolean(document.querySelector('aside.sidebar')),
        }
      })
      if (
        !computerShell.siteShown ||
        computerShell.sidebar ||
        !computerShell.tabs.includes('Share') ||
        !computerShell.tabs.includes('More')
      )
        fail(`home (computer): header/tabs wrong ${JSON.stringify(computerShell)}`)
    }
  }

  // ---- long names on the smallest phones, and stillness with reduced motion ----
  await page.goto(`${APP}/page/cover`)
  await page
    .locator('label')
    .filter({ hasText: /^First partner’s name/ })
    .first()
    .locator('input')
    .fill('Anjali Krishnamoorthy')
  await page.fill('label:has-text("Second partner’s name") input', 'Vishnuvardhan Nair')
  await page.click('button:has-text("Save")')
  await page.waitForURL(/\/page$/)
  await page.setViewportSize({ width: 320, height: 700 })
  for (const path of ['/', '/page', '/share', '/more']) {
    await page.goto(APP + path)
    await page.waitForLoadState('networkidle')
    await shot(page, `30-narrow${path.replace(/\W/g, '-')}`)
    for (const p of await checkLook(page, `320 px ${path}`)) fail(p)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of ['/', '/guests', '/page', '/photos', '/more']) {
    await page.goto(APP + path)
    await page.waitForLoadState('networkidle')
    for (const p of await checkStill(page, `reduced motion ${path}`)) fail(p)
  }
  step('long names fit at 320 px; nothing moves with reduced motion')

  // ---- switching design never loses anything: publish the page in every design, one after another ----
  const API = process.env.API_URL ?? 'http://localhost:8787'
  const call = (path, method = 'GET', body) =>
    page.evaluate(
      async ({ url, method, body }) => {
        const res = await fetch(url, {
          method,
          credentials: 'include',
          headers: body ? { 'content-type': 'application/json' } : {},
          body: body ? JSON.stringify(body) : undefined,
        })
        return { status: res.status, json: await res.json().catch(() => null) }
      },
      { url: API + path, method, body },
    )
  // The launch set the seed publishes: every design in templates/.
  const manifestAt = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
  const designs = [
    ...readdirSync(new URL('../templates/', import.meta.url))
      .filter((id) => existsSync(new URL(`../templates/${id}/template.json`, import.meta.url)))
      .sort()
      .map((id) => manifestAt(`../templates/${id}/template.json`)),
  ].map((m) => ({ id: m.id, palette: m.palettes[0].id, coverSpot: m.photoSpots?.cover !== false }))
  const listed = await call('/v1/events')
  const ours = listed.json?.events?.[0]
  if (!ours) throw new Error('switch: the couple has no page')
  const guestView = await context.newPage()
  let switchFailures = 0
  for (const { id, palette, coverSpot } of designs) {
    const { json } = await call(`/v1/events/${ours.id}`)
    const content = json.event.content
    content.look = { ...content.look, templateId: id, palette }
    const saved = await call(`/v1/events/${ours.id}/content`, 'PUT', { content })
    const published = await call(`/v1/events/${ours.id}/publish`, 'POST')
    if (saved.status !== 200 || published.status !== 200) {
      fail(
        `switch to ${id}: save ${saved.status}, publish ${published.status} ${JSON.stringify(published.json)}`,
      )
      switchFailures++
      continue
    }
    // A publish reaches guests within about a minute (KV read cache), as in the edit step above,
    // so keep looking until this publish shows (the page may still show the last one).
    const want = [content.people.primary, content.people.secondary, ...content.functions.map((f) => f.name)]
    const storyOn = content.sections.some((s) => s.type === 'story' && s.enabled)
    if (storyOn && content.story?.text) want.push(content.story.text.replace(/\s+/g, ' ').slice(0, 40))
    let missing = []
    for (let i = 0; i < 18; i++) {
      if (i) await guestView.waitForTimeout(5000)
      await guestView.goto(json.event.url, { waitUntil: 'load' })
      const seen = await guestView.evaluate(() => ({
        design: document.querySelector('[data-template]')?.getAttribute('data-template'),
        text: document.body.textContent.replace(/\s+/g, ' '),
        images: [...document.images].map((i) => i.getAttribute('src') ?? ''),
        wide: document.documentElement.scrollWidth > window.innerWidth,
      }))
      missing = []
      if (seen.design !== id) missing.push(`design is ${seen.design}`)
      for (const w of want.filter(Boolean)) if (!seen.text.includes(w)) missing.push(`"${w}"`)
      // A design with no cover photo spot (Rosé Swan) keeps the photo, but does not show it.
      if (coverSpot && content.cover.photo && !seen.images.some((s) => s.includes(content.cover.photo.id)))
        missing.push('the cover photo')
      if (seen.wide) missing.push('no sideways scroll')
      if (!missing.length) break
    }
    if (missing.length) {
      fail(`switch to ${id}: live page lost ${missing.join(', ')}`)
      switchFailures++
    }
  }
  await guestView.close()
  if (!switchFailures)
    step(
      `${designs.length === 1 ? 'published in the one design' : `published in all ${designs.length} designs`}; names, functions, story and photo kept every time`,
    )
} catch (e) {
  fail(e.message)
  await shot(page, 'zz-failure')
} finally {
  // Any browser error fails the run, including a security policy refusing something the app needs.
  if (errors.length) fail(`browser errors:\n  ${errors.join('\n  ')}`)
  await browser.close()
  console.log(process.exitCode ? 'Couple flow FAILED' : 'Couple flow passed')
}
