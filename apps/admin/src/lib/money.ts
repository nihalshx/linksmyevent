/** Small sums behind the money part of the first screen (owner, 6 Dec 2026). */

/** This month against last month, in words. Nothing to compare when last month was empty. */
export function monthChange(monthPaise: number, lastMonthPaise: number) {
  if (lastMonthPaise <= 0) return null
  const pct = Math.round(((monthPaise - lastMonthPaise) / lastMonthPaise) * 100)
  if (pct === 0) return { tone: 'same' as const, words: 'Same as last month' }
  return pct > 0
    ? { tone: 'up' as const, words: `${pct}% more than last month` }
    : { tone: 'down' as const, words: `${-pct}% less than last month` }
}

/** Bar heights for the chart: the best day fills `max`; a day with any money stays visible. */
export function barHeights(values: number[], max: number) {
  const top = Math.max(0, ...values)
  if (top === 0) return values.map(() => 0)
  return values.map((v) => (v > 0 ? Math.max(3, Math.round((v / top) * max)) : 0))
}

/** "Sun, 6 Dec" from an India date like 2026-12-06. */
export function dayWords(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

/** Paise as whole rupees for the big numbers: "₹27,994", never a long number that breaks in two. */
export function wholeRupees(paise: number) {
  return `₹${Math.round(paise / 100).toLocaleString('en-IN')}`
}
