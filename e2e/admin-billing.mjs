/**
 * Admin: Payments and Coupons (plan 2026-12-03-payments, Task 8; boards AdminPayments and AdminCoupons), with
 * the local stack:
 *   pnpm e2e:admin-billing   (node e2e/with-stack.mjs node e2e/admin-billing.mjs)
 * Razorpay is never called: e2e/lib/razorpay.mjs stands in (its header lists what workers/api/.dev.vars needs).
 *
 * The seeded super admin (who may do everything finance may) makes a code, a couple pays with it through the
 * stubbed payment window, the admin sees the payment and refunds it, and the couple is back on Free.
 */
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { makePage, signIn } from './lib/couple.mjs'
import { pretendRazorpay, stubCheckout } from './lib/razorpay.mjs'
import { ADMIN, signInStaff } from './lib/staff.mjs'
import { APP } from './lib/urls.mjs'

const LOG = process.env.API_LOG
const root = new URL('..', import.meta.url).pathname
const PHONE = { viewport: { width: 390, height: 844 } }
const DESK = { viewport: { width: 1280, height: 900 } }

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

const razorpay = await pretendRazorpay()
const browser = await chromium.launch()
try {
  payments(true)
  const code = `E2E${String(Date.now()).slice(-8)}`

  // ---- 1. admin makes a code ----
  const staff = await (await browser.newContext(DESK)).newPage()
  await signInStaff(staff, LOG)
  await staff.goto(`${ADMIN}/coupons`)
  await staff.getByRole('heading', { name: 'Coupons', level: 1 }).waitFor()
  await staff.getByRole('button', { name: 'New code' }).click()
  await staff.getByLabel('The code').fill(code.toLowerCase())
  await staff.getByLabel('Percent off (1 to 90)').fill('50')
  await staff.getByText(`${code} takes ₹2,000 off Plus yearly: the couple pays ₹2,000.`).waitFor()
  await shot(staff, 'admin-coupon-form')
  await staff.getByRole('button', { name: 'Make the code' }).click()
  await staff.getByRole('cell', { name: new RegExp(code) }).waitFor()
  step('admin made a code, and the form said what it takes off')

  // ---- 2. a couple pays with it ----
  const couple = await browser.newPage(PHONE)
  await stubCheckout(couple)
  const email = `coupon-${Date.now()}@example.com`
  await signIn(couple, email, LOG)
  await couple.waitForURL(/\/make/)
  await makePage(couple, 'Wedding', ['Anu', 'Rahul'], '2027-02-14', 'Wedding')
  await couple.goto(`${APP}/more/plan`)
  await couple
    .getByRole('heading', { name: 'Plan and billing', level: 1 })
    .waitFor()
    .catch(() => {
      throw new Error(
        'Payments did not open. workers/api/.dev.vars needs the lines listed in e2e/lib/razorpay.mjs.',
      )
    })
  await couple.getByRole('button', { name: 'Have a code?' }).click()
  await couple.getByLabel('Your code').fill(code)
  await couple.getByRole('button', { name: 'Use this code' }).click()
  await couple.getByText(`${code} is in. The prices above show it.`).waitFor()
  await couple.locator('[data-plan="plus"]').getByText('₹2,000', { exact: true }).waitFor()
  await shot(couple, 'plan-with-code')
  await couple.getByRole('button', { name: 'Choose Plus' }).click()
  await couple.getByText('You’re on Plus. Thank you.').waitFor()
  step('the couple paid ₹2,000 for Plus with the code')

  // ---- 3. admin sees the payment and refunds it ----
  await staff.goto(`${ADMIN}/payments`)
  await staff.getByRole('heading', { name: 'Payments', level: 1 }).waitFor()
  const row = staff.getByRole('row', { name: new RegExp(email) })
  await row.waitFor()
  const words = await row.innerText()
  if (!words.includes('₹2,000')) fail('the payment row does not show ₹2,000')
  if (!words.includes('LME/')) fail('the payment row does not show the receipt number')
  if (/pay_|order_/.test(await staff.locator('main').innerText())) fail('admin shows a Razorpay id')
  await shot(staff, 'admin-payments')
  await row.getByRole('button', { name: 'Refund' }).click()
  await staff.getByLabel('Why?').fill('e2e: asked for a refund')
  await staff.getByRole('button', { name: 'Refund in full' }).click()
  await row.getByText('Refunded').waitFor()
  if (razorpay.refunds.length !== 1) fail(`Razorpay was asked for ${razorpay.refunds.length} refunds`)
  step('admin refunded it, once, in full')

  // ---- 4. the couple is back on Free, and the receipt says refunded ----
  await couple.reload()
  await couple.getByText('Your plan ended. Your page stays as a memory.').waitFor()
  await couple.getByText(/Refunded/).waitFor()
  step('the couple’s plan ended and the receipt says refunded')

  // ---- 5. the code shows one use, and can be ended ----
  await staff.goto(`${ADMIN}/coupons`)
  const coupon = staff.getByRole('row', { name: new RegExp(code) })
  await coupon.getByRole('button', { name: 'End now' }).click()
  await staff.getByRole('button', { name: 'End the code' }).click()
  await coupon.getByText('Ended').waitFor()
  step('the code is ended')

  // ---- 6. a phone: nothing scrolls sideways ----
  await staff.setViewportSize({ width: 375, height: 800 })
  for (const path of ['/payments', '/coupons']) {
    await staff.goto(`${ADMIN}${path}`)
    await staff.getByRole('heading', { level: 1 }).waitFor()
    if (await staff.evaluate(() => document.documentElement.scrollWidth > window.innerWidth))
      fail(`${path} scrolls sideways at 375 px`)
    await shot(staff, `admin${path.replace('/', '-')}-phone`)
  }

  if (!process.exitCode) console.log('admin billing e2e passed')
} finally {
  payments(false)
  await browser.close()
  await razorpay.close()
}
