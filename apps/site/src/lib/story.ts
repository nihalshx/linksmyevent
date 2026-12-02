import { ratingLine, type Review, type SiteSettings } from '@linksmyevent/content'

/**
 * Our story's numbers and the reviews' detail line (build roadmap Part 7). Numbers show only when they are real:
 * the published designs, the couples admin entered, and the rating worked out from verified reviews.
 */
export function storyNumbers(s: SiteSettings, designCount: number): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = []
  if (designCount > 0) out.push({ value: designCount.toLocaleString('en-IN'), label: 'designs' })
  if (s.stats.couples !== null) out.push({ value: s.stats.couples.toLocaleString('en-IN'), label: 'couples' })
  const rating = ratingLine(s.reviews)
  if (rating) out.push({ value: rating.average.toFixed(1), label: 'rating' })
  // Like the home page's numbers: a designs count alone says little, so it doesn't show on its own.
  return out.length === 1 && out[0]!.label === 'designs' ? [] : out
}

export const OCCASION_NAMES: Record<NonNullable<Review['occasion']>, string> = {
  wedding: 'Wedding',
  engagement: 'Engagement',
  birthday: 'Birthday',
  baby_shower: 'Baby shower',
  anniversary: 'Anniversary',
  festive: 'Festival',
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Wedding · Kochi · Nov 2026", from the parts a review has. */
export function reviewLine(r: Review): string {
  const month = r.month ? `${MONTHS[Number(r.month.slice(5, 7)) - 1]} ${r.month.slice(0, 4)}` : null
  return [r.occasion ? OCCASION_NAMES[r.occasion] : null, r.city ?? null, month].filter(Boolean).join(' · ')
}
