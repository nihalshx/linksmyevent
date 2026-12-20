/**
 * Plan and billing (plan 2026-12-03-payments, Tasks 5 and 6; board PlanBilling), with the local stack:
 *   pnpm e2e:plan   (node e2e/with-stack.mjs node e2e/plan.mjs)
 * Razorpay is never called: e2e/lib/razorpay.mjs stands in for it (its header lists the four lines that
 * workers/api/.dev.vars needs). The switch `payments_on` is turned on for the run and put back off at the end.
 *
 * A Free owner at 390 px opens More, then Plan and billing, chooses Plus for a year, the stub "pays", the
 * screen says "You're on Plus" and a receipt opens with its number. A helper sees the plan and no buttons.
 * With payments off the More row is not there.
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { pretendRazorpay, stubCheckout } from './lib/razorpay.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const PHONE = { viewport: { width: 390, height: 844 } }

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
const payments = (on) =>
  sql(
    `INSERT INTO feature_flags (key, enabled, rules) VALUES ('payments_on', ${on ? 1 : 0}, '{}') ON CONFLICT(key) DO UPDATE SET enabled = ${on ? 1 : 0}`,
  )
/** No sideways scroll at this width. */
const fits = async (page, name) => {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  if (wide) fail(`${name} scrolls sideways`)
}

const razorpay = await pretendRazorpay()
const browser = await chromium.launch()
try {
  // ---- 0. payments off: the account is as it always was ----
  payments(false)
  const owner = await browser.newPage(PHONE)
  await stubCheckout(owner)
  const email = `plan-${Date.now()}@example.com`
  await signIn(owner, email, LOG)
  await owner.waitForURL(/\/make/)
  await makePage(owner, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')
  await owner.goto(`${APP}/more`)
  await owner.getByRole('heading', { name: 'More', level: 1 }).waitFor()
  if (await owner.getByRole('link', { name: /Plan and billing/ }).count())
    fail('with payments off, More shows "Plan and billing"')
  await owner.goto(`${APP}/more/plan`)
  await owner.waitForURL((u) => u.pathname.replace(/\/$/, '').endsWith('/more'))
  step('payments off: no row in More, and the screen is not there')

  // ---- 1. payments on: the row, the screen, the prices ----
  payments(true)
  await owner.reload()
  const row = owner.getByRole('link', { name: /Plan and billing/ })
  await row.waitFor().catch(() => {
    throw new Error(
      'Payments did not open. workers/api/.dev.vars needs the four lines listed in e2e/lib/razorpay.mjs.',
    )
  })
  await row.click()
  await owner.getByRole('heading', { name: 'Plan and billing', level: 1 }).waitFor()
  await owner.getByText('Free. One live page, 2 functions and 50 replies.').waitFor()
  await owner.getByRole('button', { name: 'Choose Plus' }).waitFor()
  // No Pro plan (owner, 20 Dec 2026): Plus is the one plan to choose.
  if (await owner.getByText('Pro', { exact: true }).count()) fail('Plan and billing still shows Pro')
  if ((await owner.locator('.plan-card').count()) !== 1) fail('Plan and billing should show one plan card')
  await fits(owner, 'Plan and billing at 390 px')
  for (const button of await owner.getByRole('button').all()) {
    const box = await button.boundingBox()
    if (box && box.height < 44) fail(`a button is ${box.height}px tall: ${await button.innerText()}`)
  }
  await shot(owner, 'plan-free')
  step('payments on: Plan and billing shows Free and the Plus card')

  // ---- 1b. with the Free limits on, the card counts the 14 days (new look, 17 Dec 2026) ----
  // The 14 days start when a page goes live with the limits on; this page went live before, so start them now.
  sql(`UPDATE feature_flags SET enabled = 0 WHERE key = 'beta_unlimited'`)
  sql(
    `UPDATE workspaces SET free_started_at = '${new Date().toISOString()}' WHERE owner_user_id = (SELECT id FROM users WHERE email = '${email}')`,
  )
  try {
    await owner.reload()
    await owner.locator('.plan-days', { hasText: '14 days left' }).waitFor({ timeout: 15_000 })
    if (!(await owner.locator('.plan-now[data-free] .plan-bar').count()))
      fail('the Free card has no days bar')
    await shot(owner, 'plan-free-days')
    step('Free with limits on: the card says 14 days left, with a bar')
  } finally {
    sql(`UPDATE feature_flags SET enabled = 1 WHERE key = 'beta_unlimited'`)
    sql(
      `UPDATE workspaces SET free_started_at = NULL WHERE owner_user_id = (SELECT id FROM users WHERE email = '${email}')`,
    )
    await owner.reload()
  }

  // ---- 2. closing the payment window changes nothing ----
  await owner.evaluate(() => (window.__e2eClose = true))
  await owner.getByRole('button', { name: 'Choose Plus' }).click()
  await owner.getByRole('button', { name: 'Choose Plus' }).waitFor()
  if (await owner.getByText(/You’re on/).count()) fail('closing the window started a plan')
  await owner.evaluate(() => (window.__e2eClose = false))
  step('closing the payment window leaves the plan as it was')

  // ---- 3. choose Plus for a year; the stub pays ----
  await owner.getByRole('button', { name: 'Choose Plus' }).click()
  await owner.getByText('You’re on Plus. Thank you.').waitFor()
  await owner.getByText(/^Ends on \d{1,2} \w+ \d{4}\.$/).waitFor()
  await owner.locator('[data-plan="plus"]').getByText('Your plan', { exact: true }).waitFor()
  if (await owner.getByRole('button', { name: /Pro/ }).count()) fail('a Plus account is offered Pro')
  await shot(owner, 'plan-plus')
  step('paid: the screen says Plus, with its end date')

  // ---- 4. the receipt opens in a new tab, with its number ----
  const [receipt] = await Promise.all([
    owner.context().waitForEvent('page'),
    owner.getByRole('link', { name: /Open receipt LME\// }).click(),
  ])
  await receipt.waitForLoadState()
  const words = await receipt.locator('body').innerText()
  if (!/LME\//.test(words)) fail('the receipt does not show its number')
  if (!/Linksmyevent Plus, one year/.test(words)) fail('the receipt does not say what was bought')
  await receipt.close()
  step('the receipt opens with its number')

  // ---- 5. a helper sees the plan and no buttons ----
  const helper = await browser.newContext(PHONE).then((c) => c.newPage())
  const helperEmail = `plan-helper-${Date.now()}@example.com`
  await signIn(helper, helperEmail, LOG)
  await helper.waitForURL(/\/make/)
  sql(
    `INSERT INTO workspace_members (workspace_id, user_id, role, created_at) SELECT w.id, u.id, 'editor', '${new Date().toISOString()}' FROM workspaces w, users u WHERE w.owner_user_id = (SELECT id FROM users WHERE email = '${email}') AND u.email = '${helperEmail}'`,
  )
  await helper.goto(`${APP}/more/plan`)
  await helper.getByRole('heading', { name: 'Plan and billing', level: 1 }).waitFor()
  await helper.locator('.plan-name').getByText('Plus').waitFor()
  await helper.getByText('Only the owner of this account can change the plan or pay.').waitFor()
  if (await helper.getByRole('button', { name: /Choose|Go up|Stop/ }).count())
    fail('a helper sees a pay button')
  if (await helper.getByRole('link', { name: /Open receipt/ }).count()) fail('a helper sees receipts')
  step('a helper sees the plan and nothing to pay with')

  // ---- 6. a computer: two cards side by side, nothing cut off ----
  await owner.setViewportSize({ width: 1280, height: 900 })
  await owner.reload()
  await owner.getByRole('heading', { name: 'Plan and billing', level: 1 }).waitFor()
  await fits(owner, 'Plan and billing at 1280 px')
  await shot(owner, 'plan-desktop')

  // ---- 7. monthly, and stopping auto-renew (only when this machine has the two monthly plan ids) ----
  const second = await browser.newContext(PHONE).then((c) => c.newPage())
  await stubCheckout(second)
  await signIn(second, `plan-monthly-${Date.now()}@example.com`, LOG)
  await second.waitForURL(/\/make/)
  await makePage(second, 'Wedding', ['Meera', 'Arjun'], '2027-03-01', 'Wedding')
  await second.goto(`${APP}/more/plan`)
  await second.getByRole('heading', { name: 'Plan and billing', level: 1 }).waitFor()
  await second.getByRole('button', { name: 'Choose Plus' }).waitFor()
  if (await second.getByRole('radio', { name: 'Monthly' }).count()) {
    await second.getByRole('radio', { name: 'Monthly' }).check({ force: true })
    await second.getByText('every month').first().waitFor()
    await second.getByRole('button', { name: 'Choose Plus' }).click()
    await second.getByText('You’re on Plus. Thank you.').waitFor()
    await second.getByText(/^Renews on \d{1,2} \w+ \d{4}\.$/).waitFor()
    await second.getByRole('button', { name: 'Stop auto-renew' }).click()
    await second.getByText(/Your plan stays until .* After that your page stays as a memory\./).waitFor()
    await shot(second, 'plan-stop')
    await second.getByRole('dialog').getByRole('button', { name: 'Stop auto-renew' }).click()
    await second.getByText(/^Ends on \d{1,2} \w+ \d{4}\.$/).waitFor()
    if (await second.getByRole('button', { name: 'Stop auto-renew' }).count())
      fail('"Stop auto-renew" is still there after stopping')
    step('monthly: paid, renews, and auto-renew stops')
  } else {
    step('monthly skipped: set RAZORPAY_PLAN_PLUS_MONTHLY in workers/api/.dev.vars')
  }

  if (!process.exitCode) console.log('plan e2e passed')
} finally {
  payments(false)
  await browser.close()
  await razorpay.close()
}
