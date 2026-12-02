import { offerEnd, offerPricePaise, type Offer } from '@linksmyevent/content'
import { site } from '../content/site'

export { countdownText } from './countdown'

/** When the offer stops, as an ISO time (ended early, or its end). */
export const offerEndIso = (o: Offer) => new Date(offerEnd(o)).toISOString()

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`

/** Plus and Pro, yearly, with the offer applied: what the pop-up and the plans show. */
export function offerTiles(o: Offer) {
  return (['plus', 'pro'] as const).flatMap((id) => {
    const plan = site.pricing.plans.find((p) => p.id === id)
    if (!plan || !plan.yearlyPaise) return []
    const pct = id === 'plus' ? o.plusPct : o.proPct
    const now = offerPricePaise(plan.yearlyPaise, pct)
    return [
      {
        id,
        name: plan.name,
        was: rupees(plan.yearlyPaise),
        now: rupees(now),
        save: rupees(plan.yearlyPaise - now),
      },
    ]
  })
}

/** "3 December 2026 at midnight, India time" style end line. */
export function offerEndLine(o: Offer) {
  const end = new Date(offerEnd(o))
  const date = end.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
  const time = end.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
  return `Offer ends ${date} at ${time}, India time.`
}

/** "until 3 December" (India time), for the offer strip above the plans. */
export function offerUntil(o: Offer) {
  const day = new Date(offerEnd(o)).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  })
  return `until ${day}`
}
