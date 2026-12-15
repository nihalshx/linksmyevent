/**
 * Free is open to guests for 14 days (owner, 14 Dec 2026; it was 30. Plan 2026-12-03-photo-spots-free-built, Task 3; boards FreeEnding and
 * GuestPaused), with the local stack:
 *   pnpm e2e:free-days   (node e2e/with-stack.mjs node e2e/free-days.mjs)
 * With limits on, Home says how many days are left; after day 14 guests see "paused" and the couple still
 * opens their page. The switch that turns limits off is put back at the end.
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const API = process.env.API_URL ?? 'http://localhost:8787'
const root = new URL('..', import.meta.url).pathname
const PHONE = { viewport: { width: 390, height: 844 } }
const DAY = 24 * 60 * 60 * 1000

const started = Date.now()
const step = (msg) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${msg}`)
const fail = (msg) => {
  console.error(`FAIL: ${msg}`)
  process.exitCode = 1
}
const shot = (page, name) =>
  process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null
const sql = (command) =>
  execFileSync(
    'pnpm',
    [
      'exec',
      'wrangler',
      'd1',
      'execute',
      'DB',
      '--command',
      command,
      '--local',
      '--persist-to',
      join(root, '.wrangler/state'),
    ],
    { cwd: join(root, 'workers/api'), stdio: ['ignore', 'pipe', 'ignore'] },
  )
const limits = (on) => sql(`UPDATE feature_flags SET enabled = ${on ? 0 : 1} WHERE key = 'beta_unlimited'`)

const browser = await chromium.launch()
const couple = await browser.newPage(PHONE)
couple.on('dialog', (d) => void d.accept())
const email = `free-${Date.now()}@example.com`
const card = couple.locator('[data-free-days]')
/** Calls the API as the signed-in couple. */
const api = (method, path) =>
  couple.evaluate(
    async ([url, m]) => {
      const res = await fetch(url, {
        method: m,
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: m === 'GET' ? undefined : '{}',
      })
      return { status: res.status, body: await res.json().catch(() => null) }
    },
    [`${API}${path}`, method],
  )
const startedDaysAgo = (days) =>
  sql(
    `UPDATE workspaces SET free_started_at = '${new Date(Date.now() - days * DAY).toISOString()}' WHERE owner_user_id = (SELECT id FROM users WHERE email = '${email}')`,
  )

try {
  limits(true)
  await signIn(couple, email, LOG)
  await couple.waitForURL(/\/make/)
  await makePage(couple, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')
  const pageUrl = await couple.locator('.link-url').getAttribute('href')
  await couple.goto(`${APP}/`)
  await card.waitFor({ timeout: 15_000 })
  if (!(await card.innerText()).includes('Open to guests for 14 more days'))
    fail('Home does not say 14 more days')
  await shot(couple, 'free-14')
  step('a live page on Free: Home says it is open for 14 more days')

  // ---- 5 days before ----
  startedDaysAgo(9.5)
  await couple.reload()
  await card.getByText('Open to guests for 5 more days').waitFor({ timeout: 15_000 })
  await card.getByRole('button', { name: 'What guests will see' }).click()
  await card.getByText('This invitation is paused').waitFor()
  if (
    !(await card.getByRole('link', { name: 'Keep it open: choose Plus' }).getAttribute('href'))?.endsWith(
      '/pricing',
    )
  )
    fail('"Keep it open" does not go to pricing')
  await shot(couple, 'free-5')
  const desk = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    storageState: await couple.context().storageState(),
  })
  await desk.goto(`${APP}/`)
  await desk.locator('[data-free-days]').waitFor({ timeout: 15_000 })
  await shot(desk, 'free-5-desk')
  await desk.close()
  step('5 days before: the card warns, shows what guests will see, and offers Plus')

  // ---- after day 14 ----
  startedDaysAgo(15)
  const events = await api('GET', '/v1/events')
  const id = events.body?.events?.[0]?.id
  if (!id) fail('could not find the page')
  // Publishing again writes the end date guests' pages read (the daily check does the same).
  const again = await api('POST', `/v1/events/${id}/publish`)
  if (again.status !== 200) fail(`publish again answered ${again.status}`)
  const guest = await browser.newPage(PHONE)
  const res = await guest.goto(pageUrl)
  await guest.getByText('This invitation is paused').waitFor({ timeout: 15_000 })
  const text = await guest.locator('body').innerText()
  if (!text.includes('Anu') || !text.includes('Rahul')) fail('the paused page does not name the couple')
  if (await guest.locator('form').count()) fail('the paused page has a form')
  if (res.headers()['cache-control'] !== 'no-store') fail('the paused page can be cached')
  await shot(guest, 'guest-paused')
  await couple.reload()
  await card.getByText('Your page is paused for guests').waitFor({ timeout: 15_000 })
  await shot(couple, 'free-paused')
  await couple.goto(`${APP}/page`)
  await couple.waitForSelector('.section-row')
  step('day 15: guests see "paused"; the couple still opens and changes the page')

  // ---- limits off again: the page opens ----
  limits(false)
  if ((await api('POST', `/v1/events/${id}/publish`)).status !== 200) fail('publish with limits off failed')
  await guest.goto(pageUrl)
  await guest.getByText('Send my reply').first().waitFor({ timeout: 15_000 })
  step('with limits off the whole invitation is back')
} catch (e) {
  fail(e instanceof Error ? e.message : String(e))
  await Promise.resolve(shot(couple, 'free-failure')).catch(() => {})
} finally {
  limits(false)
  await browser.close()
}
if (!process.exitCode) console.log('Free days passed')
