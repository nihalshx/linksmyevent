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
    m.type() === 'error' && !/fonts\.g|favicon|401 \(Unauthorized\)/.test(m.text()) && errors.push(m.text()),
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
  await page.waitForURL(/\/make/)
  // New people now start at the designs (owner, 4 Dec 2026). This script still walks the older step-by-step
  // screens at /setup to make its page; moving it to the new steps is on the list in docs/status.md.
  await page.goto(`${APP}/setup`)
  await page.waitForURL(/\/setup/)
  step('signed in, sent to setup')

  // ---- 1.12 setup ----
  await shot(page, '03-occasion')
  await look(page, 'setup start')
  if (
    !(await page
      .getByText('1 of 5', { exact: true })
      .waitFor({ timeout: 5000 })
      .then(
        () => true,
        () => false,
      ))
  )
    fail('setup: "1 of 5" is missing')
  await page.click('button:has-text("Wedding")')
  const picked = await page.locator('button:has-text("Wedding")').evaluate((el) => ({
    pressed: el.getAttribute('aria-pressed'),
    border: getComputedStyle(el).borderTopColor,
  }))
  if (picked.pressed !== 'true' || picked.border !== 'rgb(194, 65, 12)')
    fail(`setup: picked Wedding card looks wrong ${JSON.stringify(picked)}`)
  await page.click('button:has-text("Next")')
  await page.fill('label:has-text("Bride’s name") input', 'Anjali')
  await page.fill('label:has-text("Groom’s name") input', 'Vishnu')
  await page.fill('label:has-text("The main day") input', '2027-05-07')
  await page.fill('label:has-text("City") input', 'Thrissur')
  await shot(page, '04-names')
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/functions/)
  step('page created')

  for (const [name, time, venue, maps] of [
    ['Haldi', '09:00', 'Anjali’s home', ''],
    [
      'Wedding',
      '10:30',
      'Guruvayur Temple Hall',
      'https://www.google.com/maps/place/Guruvayur+Temple/@10.5946,76.0411,17z',
    ],
  ]) {
    await page.click(`.chip-add:has-text("${name}")`)
    await page.fill('label:has-text("Starts") input', time)
    await page.fill('label:has-text("Venue name") input', venue)
    if (maps) {
      await page.fill('label:has-text("Google Maps link") input', maps)
      await page.locator('label:has-text("Venue name") input').focus()
      await page.waitForSelector('text=Map and directions added')
    }
    await page.click('button:has-text("Add function")')
    await page.waitForSelector(`.fn-card:has-text("${name}")`)
  }
  await shot(page, '05-functions')
  await look(page, 'setup functions')
  await page.click('button:has-text("Continue")')
  await page.waitForURL(/\/setup\/link/)
  await page.waitForSelector('text=That link is yours.')
  await shot(page, '06-link')
  await look(page, 'setup link')
  await page.click('text=Use this link')
  await page.waitForURL(/\/setup\/design/)
  await page.waitForSelector('.design-card')
  await shot(page, '07-design')
  await look(page, 'setup design')
  await page.click('text=Make my page live')
  await page.waitForURL(/\/setup\/ready/)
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
  await guest.fill('input[name=name]', 'Meera Menon')
  await guest.fill('input[name=phone]', '98950 12345')
  await guest.click('button:has-text("Send my reply")')
  await guest.waitForSelector('text=can’t wait to see you')
  await guest.close()
  step('a guest replied on the live page')

  // ---- 1.14 Home ----
  await page.click('text=Go to Home')
  await page.waitForSelector('text=/(people|person)( are| is)? coming/')
  await shot(page, '09-home')
  await look(page, 'home', { contrast: true })
  const linkCard = await page
    .locator('.home-link')
    .evaluate((el) => getComputedStyle(el).backgroundColor)
    .catch(() => 'missing')
  if (linkCard !== 'rgb(255, 241, 230)') fail(`home: link card is ${linkCard}`)
  const waButton = await page
    .getByRole('link', { name: 'Share on WhatsApp' })
    .evaluate((el) => getComputedStyle(el).backgroundColor)
    .catch(() => 'missing')
  if (waButton !== 'rgb(16, 124, 65)') fail(`home: WhatsApp button is ${waButton}`)
  if (
    !(await page
      .getByRole('heading', { name: 'Your wedding page' })
      .waitFor({ timeout: 5000 })
      .then(
        () => true,
        () => false,
      ))
  )
    fail('home: heading "Your wedding page" is missing')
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
  await page.waitForSelector('text=New from the page')
  await page.click('button:has-text("Add to my list")')
  await page.waitForSelector('.list-row:has-text("Meera Menon") .pill-coming')
  const pill = await page
    .locator('.list-row:has-text("Meera Menon") .pill-coming')
    .evaluate((el) => `${getComputedStyle(el).backgroundColor} / ${getComputedStyle(el).color}`)
  if (pill !== 'rgb(221, 240, 227) / rgb(31, 90, 55)') fail(`guests: "Coming" pill is ${pill}`)
  const addGuest = page.getByRole('button', { name: 'Add guest', exact: true })
  const floating = await addGuest.evaluate((el) => getComputedStyle(el).position).catch(() => 'missing')
  if (floating !== 'fixed') fail(`guests: "Add guest" is ${floating}, not floating above the tabs`)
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
  await page.waitForSelector('.list-row:has-text("Ravi Uncle") .pill-waiting')
  await page.click('button:has-text("Remind 1 waiting on WhatsApp")')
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

  // ---- 1.15 My page: toggle a section, preview, publish ----
  await page.getByRole('navigation', { name: 'Your account' }).getByRole('link', { name: 'My page' }).click()
  await page.waitForSelector('.section-row')
  await page.click('[aria-label="Show Questions on my page"]')
  await page.click('.section-link:has-text("Questions")')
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
  if (
    !(await page
      .getByText('Turn a section off to hide it. Drag to change the order.')
      .waitFor({ timeout: 5000 })
      .then(
        () => true,
        () => false,
      ))
  )
    fail('my page: the sections hint is missing')
  const switches = await page
    .locator('.section-row input.toggle')
    .evaluateAll((els) =>
      els.map((el) => ({ role: el.getAttribute('role'), h: Math.round(el.getBoundingClientRect().height) })),
    )
  if (!switches.length || switches.some((t) => t.role !== 'switch' || t.h < 44))
    fail(`my page: switches ${JSON.stringify(switches)}`)
  await page.locator('.section-link').first().focus()
  await page.keyboard.press('Tab')
  const onSwitch = await page.evaluate(() => ({
    role: document.activeElement.getAttribute('role'),
    ring: getComputedStyle(document.activeElement).outlineStyle,
  }))
  if (onSwitch.role !== 'switch' || onSwitch.ring === 'none')
    fail(`my page: Tab after a section name lands on ${JSON.stringify(onSwitch)}`)
  // Chromium resolves *.localhost; Node's HTTP client doesn't, so read the live page in a tab.
  // Pages are cached at the edge; a publish reaches everyone within about a minute (KV read cache).
  const check = await context.newPage()
  let live = ''
  for (let i = 0; i < 16 && !live.includes('Is there parking?'); i++) {
    if (i) await check.waitForTimeout(5000)
    await check.goto(url)
    live = await check.content()
  }
  await check.close()
  if (!live.includes('Is there parking?')) fail('published change is not on the live page')
  if (!/\/_m\/evt_[^/]+\/med_/.test(live)) fail('cover photo is not on the live page')
  step('section edited, previewed and published; live page updated')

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
        ['.edit-sections', '.edit-form', '.edit-preview'].map((sel) => {
          const r = document.querySelector(sel)?.getBoundingClientRect()
          return r && r.width > 0 ? { left: r.left, right: r.right, top: r.top } : null
        }),
      )
      const [list, form, preview] = cols
      const side =
        list && form && preview && list.right <= form.left && form.right <= preview.left
          ? Math.max(list.top, form.top, preview.top) - Math.min(list.top, form.top, preview.top) < 120
          : false
      if (!side)
        fail(`editor (computer): sections, form and preview not side by side ${JSON.stringify(cols)}`)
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
    .filter({ hasText: /^Name/ })
    .first()
    .locator('input')
    .fill('Anjali Krishnamoorthy')
  await page.fill('label:has-text("Second name") input', 'Vishnuvardhan Nair')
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
  // The launch set the seed publishes: the built-in Simple design and every design in templates/.
  const manifestAt = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
  const designs = [
    manifestAt('../packages/template-kit/template/template.json'),
    ...readdirSync(new URL('../templates/', import.meta.url))
      .filter((id) => existsSync(new URL(`../templates/${id}/template.json`, import.meta.url)))
      .sort()
      .map((id) => manifestAt(`../templates/${id}/template.json`)),
  ].map((m) => ({ id: m.id, palette: m.palettes[0].id }))
  const listed = await call('/v1/events')
  const ours = listed.json?.events?.[0]
  if (!ours) throw new Error('switch: the couple has no page')
  const guestView = await context.newPage()
  let switchFailures = 0
  for (const { id, palette } of designs) {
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
      if (content.cover.photo && !seen.images.some((s) => s.includes(content.cover.photo.id)))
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
