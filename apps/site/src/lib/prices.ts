/**
 * Plan prices are kept in paise (CLAUDE.md: money is integers in paise).
 * Until the owner sets the real prices, `site.pricing.pricesFinal` is false and the
 * production deploy refuses to run, so sample prices can never reach linksmyevent.com.
 */

export function assertPricesFinal(env: string, pricing: { pricesFinal: boolean }): void {
  if (env === 'production' && !pricing.pricesFinal) {
    throw new Error(
      'Plan prices are samples. Set the real prices in apps/site/src/content/site.ts and turn on pricing.pricesFinal before deploying to production.',
    )
  }
}

const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

/** 29900 → "₹299", 299000 → "₹2,990". */
export function formatPrice(paise: number): string {
  return `₹${rupees.format(Math.round(paise / 100))}`
}
