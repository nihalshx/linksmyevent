/**
 * Stops a production deploy while the plan prices on the site are samples
 * (spec 2026-11-27-new-look-design: sample prices must never reach production).
 *
 *   tsx scripts/check-prices.ts production   # exits 1 until site.pricing.pricesFinal is true
 */
import { site } from '../src/content/site'
import { assertPricesFinal } from '../src/lib/prices'

const env = process.argv[2] ?? 'staging'
try {
  assertPricesFinal(env, site.pricing)
  console.log(`Prices check passed for ${env}.`)
} catch (e) {
  console.error((e as Error).message)
  process.exit(1)
}
