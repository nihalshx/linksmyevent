import { site } from '../content/site'

/**
 * The plans the website shows. Admin can close Pro (owner, 14 Dec 2026): then the cards and the compare
 * table show Free and Plus only, and the rows that only Pro had are left out.
 */
export function plansShown(proClosed: boolean) {
  return site.pricing.plans.filter((p) => !(proClosed && p.id === 'pro'))
}

export function compareShown(proClosed: boolean) {
  const plans = plansShown(proClosed)
  const keep = site.pricing.plans.map((p) => plans.includes(p))
  const rows = site.pricing.compare
    .map((r) => ({ row: r.row, values: r.values.filter((_, i) => keep[i]) }))
    .filter((r) => r.values.some((v) => v !== 'no'))
  return { plans, rows }
}
