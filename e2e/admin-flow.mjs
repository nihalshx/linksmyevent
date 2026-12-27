/**
 * The admin flow, end to end in a real browser (phase 1 tasks 1.20, 1.21, 1.23). Needs the dev servers:
 *   API (8787, logs to $API_LOG), render (8788), admin (5174), with `pnpm dev:data` done.
 *   API_LOG=/path/to/api.log SHOTS=/tmp/shots node e2e/admin-flow.mjs
 *
 * A guest reports the sample page -> the seeded super admin signs in, sets up 2-step login, takes the
 * page down from the report, restores it, looks at what the couple sees, suspends and restores them,
 * and finds every one of those actions in the audit log.
 */
import { createHmac } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { checkContrast, checkLook } from './lib/look.mjs'

const ADMIN = process.env.ADMIN_URL ?? 'http://localhost:5174'
const PAGE = 'http://priya-rahul.localhost:8788/'
const API = process.env.API_URL ?? 'http://localhost:8787'
const EVENT = 'evt_seedpriyarahul'
const LOG = process.env.API_LOG
const SHOTS = process.env.SHOTS
if (!LOG) throw new Error('Set API_LOG to the API dev server log')
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = async (page, name, fullPage = true) => {
  if (!SHOTS) return
  await page.waitForTimeout(700)
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage })
}
// New-look checks on each admin screen (Phase B): font, colours, touch targets, contrast.
const look = async (page, where) => {
  for (const p of [...(await checkLook(page, where)), ...(await checkContrast(page, where))]) fail(p)
}

/** RFC 6238 code, like the staff member's authenticator app. */
function totp(base32, now = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const ch of base32.replace(/[\s=]/g, '').toUpperCase())
    bits += alphabet.indexOf(ch).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)))
  const h = createHmac('sha1', key).update(counter).digest()
  const o = h[h.length - 1] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

/** The confirm sheet closes a moment after its toast; wait, so Escape reaches the drawer under it. */
const sheetClosed = (page) => page.locator('dialog.sheet[open]').waitFor({ state: 'detached' })

async function latestCode(after) {
  for (let i = 0; i < 40; i++) {
    const text = readFileSync(LOG, 'utf8').slice(after)
    const m = [...text.matchAll(/sign-in code is (\d{3}) (\d{3})/g)].at(-1)
    if (m) return m[1] + m[2]
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('no sign-in code in the API log')
}

/** The seeded couple, talking to the real API as the couple app does. */
async function coupleSession() {
  const headers = { 'content-type': 'application/json', origin: 'http://localhost:5173' }
  const post = (path, body) => fetch(`${API}${path}`, { method: 'POST', headers, body: JSON.stringify(body) })
  const start = readFileSync(LOG, 'utf8').length
  await post('/v1/auth/email-otp/send-verification-otp', { email: 'priya@example.com', type: 'sign-in' })
  const res = await post('/v1/auth/sign-in/email-otp', {
    email: 'priya@example.com',
    otp: await latestCode(start),
  })
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  return async (method, path, body) => {
    const r = await fetch(`${API}${path}`, {
      method,
      headers: { ...headers, cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status}`)
    return r.json()
  }
}

/** Guests see a change within about a minute (KV read cache). */
async function waitForPage(page, text) {
  for (let i = 0; i < 40; i++) {
    await page.goto(PAGE)
    if ((await page.content()).includes(text)) return true
    await page.waitForTimeout(2000)
  }
  return false
}

// Local dev data only: start from a staff member who hasn't set up 2-step login yet, and clear the
// sample page's old reports (guests may send 3 per page per hour, so reruns would be refused).
execFileSync(
  'npx',
  [
    'wrangler',
    'd1',
    'execute',
    'DB',
    '--local',
    '--persist-to',
    '../../.wrangler/state',
    '--command',
    "update staff set two_factor_enabled = 0, totp_secret = null, totp_last_step = null where id = 'stf_seedadmin001'; delete from reports where event_id = 'evt_seedpriyarahul'",
  ],
  { cwd: new URL('../workers/api', import.meta.url).pathname, stdio: 'ignore' },
)

let original = null
const browser = await chromium.launch()
const desk = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 })
const page = await desk.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on(
  'console',
  (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()),
)
// Failed requests, except the two this test causes on purpose: "who am I?" before signing in, and
// the wrong 2-step code.
page.on('response', (r) => {
  const path = new URL(r.url()).pathname
  const expected =
    (r.status() === 401 && path === '/api/v1/admin/me') ||
    (r.status() === 400 && path === '/api/v1/admin/2fa/enable')
  if (r.status() >= 400 && !expected) errors.push(`${r.status()} ${r.request().method()} ${path}`)
})

try {
  // ---- a guest reports the page (render worker /_report -> API) ----
  const guest = await desk.newPage()
  await guest.goto(PAGE)
  // The design opens with a sealed card: a guest opens it first, then finds the link at the end of the page.
  const seal = guest.locator('[data-part="envelope"] button').first()
  if (await seal.count()) await seal.click()
  await guest.getByText('Report this page').click({ timeout: 20_000 })
  await guest.waitForURL(/\/_report\?e=/)
  await guest.check('input[value="scam"]')
  await guest.fill('textarea', 'Asks guests to send shagun by UPI to an unknown number.')
  await shot(guest, 'a01-guest-report')
  await guest.click('button:has-text("Send report")')
  await guest.waitForSelector('h1')
  if (!(await guest.textContent('h1')).includes('Report sent'))
    throw new Error(`report not sent: ${await guest.textContent('.error').catch(() => '?')}`)
  await shot(guest, 'a02-guest-report-sent')
  step('guest reported the page')

  // ---- the couple publishes a page with a scam word (automatic check, task 1.23) ----
  const couple = await coupleSession()
  original = (await couple('GET', `/v1/events/${EVENT}`)).event.content
  const story = {
    ...(original.story ?? {}),
    text: `${original.story?.text ?? ''} Complete your KYC to get your gift.`.trim(),
  }
  await couple('PUT', `/v1/events/${EVENT}/content`, { content: { ...original, story } })
  await couple('POST', `/v1/events/${EVENT}/publish`)
  step('the couple published a page with a scam word')

  // ---- staff sign in with an email code ----
  await page.goto(ADMIN)
  await page.waitForURL(/\/signin/)
  await shot(page, 'a03-signin')
  await look(page, 'a03-signin')
  const logStart = readFileSync(LOG, 'utf8').length
  await page.fill('input[type=email]', 'admin@linksmyevent.com')
  await page.click('text=Email me a code')
  await page.waitForSelector('text=Check your email')
  await page.fill('input[autocomplete="one-time-code"]', await latestCode(logStart))
  await page.waitForURL(/\/two-step/)
  step('signed in, asked for 2-step setup')

  // ---- 2-step setup with an authenticator app ----
  await shot(page, 'a04-two-step-start')
  await page.click('button:has-text("Start")')
  await page.waitForSelector('svg.qr')
  await page.click('text=Can’t scan? Show the key')
  const secret = (await page.textContent('.key-box code')).replace(/\s/g, '')
  await shot(page, 'a05-two-step-qr')
  await page.fill('input[autocomplete="one-time-code"]', '000000')
  await page.waitForSelector('text=That code didn’t work')
  await page.fill('input[autocomplete="one-time-code"]', totp(secret))
  await page.waitForSelector('h1:has-text("Good")')
  step('2-step login on, overview open')

  // ---- overview ----
  // "Needs you today" names the reports and how many (the new look, 15 Dec 2026).
  await page.waitForSelector('.need:has-text("report")')
  const openReports = Number(await page.textContent('.need:has-text("report") .need-n'))
  if (!(openReports >= 2))
    fail(`overview shows ${openReports} open reports, expected the guest's and the automatic one`)
  await shot(page, 'a06-overview')
  await look(page, 'a06-overview')
  if (!(await page.locator('.sidebar svg path[fill^="url("]').count()))
    fail('admin: the sidebar has no "me" logo')

  // ---- moderation: the guest's report and the automatic check; take the page down ----
  await page.click('.side-link:has-text("Reports")')
  await page.waitForSelector('.report:has-text("Money or scam")')
  const auto = await page.textContent('.report:has-text("Automatic check")')
  if (!auto.includes('KYC (Story)')) fail(`the automatic check card doesn't list the word: ${auto}`)
  await shot(page, 'a07-reports')
  await look(page, 'a07-reports')
  await page.click('.report:has-text("Automatic check") button:has-text("Take down")')
  await page.waitForSelector('dialog[open] .choices')
  await page.fill('dialog[open] textarea', 'Automatic check: asks guests for KYC (team note).')
  await page.click('dialog[open] button[type=submit]')
  await page.waitForSelector('dialog[open] .error:has-text("Choose the rule")')
  await page.click('dialog[open] label.choice-row:has-text("asks guests for money")')
  await shot(page, 'a08-take-down-confirm')
  const mailStart = readFileSync(LOG, 'utf8').length
  await page.click('dialog[open] button[type=submit]')
  await page.waitForSelector('.toast:has-text("We emailed the couple")')
  await page.waitForSelector('text=No open reports')
  step('taken down from the automatic check; both reports dealt with')
  // The couple's email names the rule and never carries the team's note.
  let mail = ''
  for (let i = 0; i < 20 && !mail.includes('was taken down'); i++) {
    await page.waitForTimeout(250)
    mail = readFileSync(LOG, 'utf8').slice(mailStart)
  }
  if (!mail.includes('because it asks guests for money, bank details, OTPs or KYC'))
    fail('no take-down email with the rule')
  if (mail.includes('team note')) fail('the team’s note went into the couple’s email')
  step('the couple was emailed which rule the page broke')

  const visitor = await desk.newPage()
  if (!(await waitForPage(visitor, 'This page has been removed'))) fail('guests still see the page')
  else step('guests see “This page has been removed”')
  await shot(visitor, 'a09-removed-page')

  // ---- pages: restore ----
  await page.click('.side-link:has-text("Pages")')
  await page.click('.chip:has-text("Taken down")')
  await page.click(`tr:has-text("priya-rahul") .row-open`)
  await page.waitForSelector('dialog.drawer[open] >> text=Taken down.')
  await shot(page, 'a10-page-drawer')
  await page.click('dialog.drawer[open] button:has-text("Restore")')
  await page.click('dialog.sheet[open] button[type=submit]')
  await page.waitForSelector('.toast:has-text("Restored")')
  await page.waitForSelector('dialog.drawer[open] a:has-text("Open page")')
  // The toast must show above the open drawer: both live in the browser's top layer, and the toast
  // box is re-opened (raised) for each new message.
  if (!(await page.evaluate(() => document.querySelector('.toasts').matches(':popover-open'))))
    fail('the toast box is not in the top layer')
  await shot(page, 'a10b-toast-over-drawer', false)
  await sheetClosed(page)
  step('restored')
  if (!(await waitForPage(visitor, 'Priya'))) fail('page not live again')
  else step('page live again for guests')
  await page.keyboard.press('Escape')

  // ---- people: view as, suspend, restore ----
  await page.click('.side-link:has-text("People")')
  await page.waitForSelector('h1:has-text("People")')
  await page.fill('.toolbar input[type=search]', 'priya')
  await page.waitForURL(/q=priya/)
  await page.click('tr:has-text("priya") .row-open')
  await page.waitForSelector('dialog.drawer[open] >> text=Pages')
  await shot(page, 'a11-person-drawer')
  await page.click('button:has-text("See what they see")')
  await page.waitForSelector('dialog.sheet[open] .view-card')
  if (!(await page.textContent('dialog.sheet[open]')).includes('Read-only'))
    fail('view-as not marked read-only')
  await shot(page, 'a12-view-as')
  await page.click('dialog.sheet[open] button[aria-label="Close"]')
  await page.click('dialog.drawer[open] button:has-text("Suspend")')
  await page.click('dialog.sheet[open] button[type=submit]')
  await page.waitForSelector('dialog.sheet[open] .error:has-text("Write why")')
  await page.fill('dialog.sheet[open] textarea', 'Checking the suspend flow (test).')
  await page.click('dialog.sheet[open] button[type=submit]')
  await page.waitForSelector('.toast:has-text("Suspended")')
  await page.waitForSelector('dialog.drawer[open] >> text=Checking the suspend flow')
  await page.click('dialog.drawer[open] button:has-text("Restore")')
  await page.click('dialog.sheet[open] button[type=submit]')
  await page.waitForSelector('.toast:has-text("Restored")')
  await sheetClosed(page)
  step('viewed as the couple, suspended and restored them')
  await page.keyboard.press('Escape')

  // ---- beta feedback (task 1.25): the couple's note reaches the team ----
  const writer = await coupleSession()
  const { id: noteId } = await writer('POST', '/v1/feedback', {
    rating: 4,
    source: 'more',
    canContact: true,
    message: 'Can guests add the date to their calendar on iPhone?',
  })
  await page.click('.side-link:has-text("Notes from couples")')
  await page.waitForSelector('h1:has-text("Feedback")')
  await page.waitForSelector('.note:has-text("calendar on iPhone")')
  if (!(await page.textContent('.note:has-text("calendar on iPhone")')).includes('Email them'))
    fail('no Email button for an opted-in note')
  await shot(page, 'a12b-feedback')
  await look(page, 'a12b-feedback')
  await page.click('.note:has-text("calendar on iPhone") button:has-text("Done")')
  await page.waitForSelector('.toast:has-text("Marked as done")')
  step(`read the couple's note (${noteId}) and marked it done`)

  // ---- designs: the team chooses free or premium ----
  await page.click('.side-link:has-text("Designs")')
  await page.waitForSelector('h1:has-text("Designs")')
  // Take the first design that is Free now, and find it again by its slug (its card changes when switched).
  const freeNow = page
    .locator('.design')
    .filter({ has: page.getByRole('radio', { name: 'Free', checked: true }) })
  const slug = (await freeNow.first().locator('code').textContent()).trim()
  const simple = page.locator('.design', { has: page.locator('code', { hasText: new RegExp(`^${slug}$`) }) })
  await simple.getByRole('radio', { name: 'Premium' }).check()
  await page.waitForSelector('.toast:has-text("is now Premium")')
  if (!(await simple.getByRole('radio', { name: 'Premium' }).isChecked()))
    fail('the design did not switch to Premium')
  await shot(page, 'a12c-designs')
  await look(page, 'a12c-designs')
  await simple.getByRole('radio', { name: 'Free' }).check()
  await page.waitForSelector('.toast:has-text("is now Free")')
  step('switched a design to Premium and back to Free')

  // ---- audit log: every action is there ----
  await page.click('.side-link:has-text("Audit log")')
  await page.waitForSelector('h1:has-text("Audit log")')
  await page.waitForSelector('.table')
  const log = await page.textContent('.table')
  for (const a of [
    'Set up 2-step login',
    'Took down a page',
    'Restored a page',
    'Looked at what a person sees',
    'Suspended a person',
    'Restored a person',
    'Changed a design to Free or Premium',
  ]) {
    if (!log.includes(a)) fail(`audit log is missing “${a}”`)
  }
  await shot(page, 'a13-audit')
  await look(page, 'a13-audit')
  step('every action is in the audit log')

  // ---- the same panel on a phone ----
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
    storageState: await desk.storageState(),
  })
  const p = await phone.newPage()
  await p.goto(ADMIN)
  await p.waitForSelector('h1:has-text("Good")')
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (overflow > 0) fail(`phone overview scrolls sideways by ${overflow}px`)
  await shot(p, 'a14-phone-overview')
  await look(p, 'a14-phone-overview')
  await p.goto(`${ADMIN}/people`)
  await p.waitForSelector('.table')
  await shot(p, 'a15-phone-people')
  await look(p, 'a15-phone-people')
  await p.click('.row-open >> nth=0')
  await p.waitForSelector('dialog.drawer[open] .facts')
  const wide = await p.evaluate(() => {
    const d = document.querySelector('dialog.drawer[open] .drawer-body')
    return d.scrollWidth - d.clientWidth
  })
  if (wide > 0) fail(`phone drawer scrolls sideways by ${wide}px`)
  await shot(p, 'a16-phone-drawer', false)
  step('phone layout checked')

  if (errors.length) fail(`browser errors:\n  ${errors.join('\n  ')}`)
} catch (e) {
  fail(e.stack ?? String(e))
  await page
    .screenshot({ path: join(SHOTS ?? '.wrangler', 'admin-failure.png'), fullPage: true })
    .catch(() => {})
} finally {
  await browser.close()
  // Put the sample page back as it was (local dev data).
  if (original) {
    try {
      const couple = await coupleSession()
      await couple('PUT', `/v1/events/${EVENT}/content`, { content: original })
      await couple('POST', `/v1/events/${EVENT}/publish`)
    } catch (e) {
      console.error(`Could not put the sample page back: ${e.message}`)
    }
  }
}
if (!process.exitCode) step('admin flow passed')
