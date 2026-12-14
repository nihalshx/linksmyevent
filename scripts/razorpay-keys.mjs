/**
 * Which Razorpay key belongs where (plan 2026-12-03-payments): production takes money for real, so it never
 * runs with a test key; staging and local never run with a live key. Used by scripts/preflight.mjs; the API
 * checks the same thing when it starts a payment (workers/api/src/billing/razorpay.ts).
 *
 * @param {'staging' | 'production'} target
 * @param {string | undefined} keyId  RAZORPAY_KEY_ID (the public half; never the secret)
 * @returns {string[]} problems, in plain words
 */
export function razorpayKeyProblems(target, keyId) {
  if (!keyId) return []
  if (target === 'production' && keyId.startsWith('rzp_test_'))
    return ['RAZORPAY_KEY_ID is a test key: production must use the live key (rzp_live_…)']
  if (target !== 'production' && keyId.startsWith('rzp_live_'))
    return [`RAZORPAY_KEY_ID is a live key: ${target} must use the test key (rzp_test_…)`]
  if (!/^rzp_(test|live)_/.test(keyId)) return ['RAZORPAY_KEY_ID does not look like a Razorpay key id']
  return []
}

const MONTHLY = ['RAZORPAY_PLAN_PLUS_MONTHLY', 'RAZORPAY_PLAN_PRO_MONTHLY']

/**
 * The monthly plans' ids. Plans are sold by the year only (owner, 14 Dec 2026), so empty is right. An id that
 * is set would offer monthly plans again, which warns. Production's must never be staging's test plans.
 *
 * @param {'staging' | 'production'} target
 * @param {Record<string, string>} vars  this environment's [vars] from workers/api/wrangler.toml
 * @param {Record<string, string>} stagingVars  staging's [vars], to catch copied test plan ids
 * @returns {{ problems: string[], warnings: string[] }}
 */
export function razorpayPlanNotes(target, vars, stagingVars) {
  const problems = []
  const set = MONTHLY.filter((name) => vars[name])
  for (const name of MONTHLY)
    if (target === 'production' && vars[name] && vars[name] === stagingVars[name])
      problems.push(`${name} is staging’s test plan: empty it (plans are sold by the year only)`)
  const warnings = set.length
    ? [
        `${set.join(' and ')} ${set.length === 1 ? 'is' : 'are'} set: plans are sold by the year only, so empty ${set.length === 1 ? 'it' : 'them'} (both set would offer monthly plans again)`,
      ]
    : []
  return { problems, warnings }
}
