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
