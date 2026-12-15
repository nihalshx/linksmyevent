// NOT NEEDED NOW: plans are sold by the year only (owner, 14 Dec 2026), and the monthly plan ids stay empty.
// Kept for the day monthly plans come back.
// Makes the two monthly plans (Plus and Pro) in one Razorpay account and prints their ids
// (plan 2026-12-03-payments, Task 6). Run once per environment, by a person, with that account's keys:
//
//   RAZORPAY_KEY_ID=rzp_test_... RAZORPAY_KEY_SECRET=... pnpm exec tsx scripts/razorpay-plans.mjs
//
// Then put the two ids into workers/api/wrangler.toml for that environment (RAZORPAY_PLAN_PLUS_MONTHLY and
// RAZORPAY_PLAN_PRO_MONTHLY) and deploy. Test keys make test plans (for staging); live keys make live plans
// (for production). The keys are read from the environment only and are never printed or written anywhere.
// A Razorpay plan's price cannot be changed later: when a monthly price changes, run this again and use the
// new ids (people already paying keep the plan they started on).
//
// Add --dry-run to see what would be sent without calling Razorpay.
import { PLAN_PRICES } from '../packages/content/src/prices.ts'

const dry = process.argv.includes('--dry-run')
const keyId = process.env.RAZORPAY_KEY_ID ?? ''
const keySecret = process.env.RAZORPAY_KEY_SECRET ?? ''
if (!dry && (!/^rzp_(test|live)_/.test(keyId) || !keySecret)) {
  console.error('Set RAZORPAY_KEY_ID (rzp_test_... or rzp_live_...) and RAZORPAY_KEY_SECRET first.')
  process.exit(1)
}

const plans = [
  { env: 'RAZORPAY_PLAN_PLUS_MONTHLY', name: 'Linksmyevent Plus, monthly', amount: PLAN_PRICES.plus.monthly },
  { env: 'RAZORPAY_PLAN_PRO_MONTHLY', name: 'Linksmyevent Pro, monthly', amount: PLAN_PRICES.pro.monthly },
]

console.log(
  dry
    ? 'Dry run: nothing is sent.'
    : `Making ${keyId.startsWith('rzp_live_') ? 'LIVE' : 'test'} plans in the Razorpay account of this key.`,
)
for (const plan of plans) {
  // Amounts are whole paise, from the one price list every screen uses.
  const body = {
    period: 'monthly',
    interval: 1,
    item: { name: plan.name, amount: plan.amount, currency: 'INR' },
  }
  if (dry) {
    console.log(`${plan.env}: would send`, JSON.stringify(body))
    continue
  }
  const res = await fetch('https://api.razorpay.com/v1/plans', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok || typeof json?.id !== 'string') {
    // Razorpay's own short reason only; never the request or the keys.
    console.error(`${plan.env}: Razorpay answered ${res.status}. ${json?.error?.description ?? ''}`)
    process.exit(1)
  }
  console.log(`${plan.env} = "${json.id}"`)
}
