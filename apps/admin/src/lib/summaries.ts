/**
 * The summary row on top of each admin screen (the new look, 15 Dec 2026): each counts what its screen lists,
 * so the numbers and the list can never disagree.
 */

export function reportSummary(reports: { source: 'guest' | 'auto' }[]) {
  const auto = reports.filter((r) => r.source === 'auto').length
  return { total: reports.length, guests: reports.length - auto, auto }
}

export function buildSummary(builds: { status: string }[]) {
  const at = (status: string) => builds.filter((b) => b.status === status).length
  return { fresh: at('new'), building: at('building'), withCouple: at('with_couple'), done: at('done') }
}

interface CouponLike {
  startsAt: string
  endsAt: string
  endedAt: string | null
  maxUses: number | null
  used: number
}
/** Codes that work today, codes with no uses left, and every use so far. */
export function couponSummary(coupons: CouponLike[], now = new Date()) {
  const t = +now
  const usedUp = (c: CouponLike) => c.maxUses !== null && c.used >= c.maxUses
  const running = (c: CouponLike) => Date.parse(c.startsAt) <= t && t < Date.parse(c.endedAt ?? c.endsAt)
  return {
    live: coupons.filter((c) => running(c) && !usedUp(c)).length,
    usedUp: coupons.filter(usedUp).length,
    uses: coupons.reduce((sum, c) => sum + c.used, 0),
  }
}

interface OfferLike {
  name: string
  startsAt: string
  endsAt: string
  endedAt: string | null
}
/** The offer running now (by name, with its end), the ones still to start and the ones that are over. */
export function offerSummary(offers: OfferLike[], now = new Date()) {
  const t = +now
  const end = (o: OfferLike) => Date.parse(o.endedAt ?? o.endsAt)
  const live = offers.find((o) => Date.parse(o.startsAt) <= t && t < end(o)) ?? null
  return {
    live: live?.name ?? null,
    liveEnds: live ? (live.endedAt ?? live.endsAt) : null,
    coming: offers.filter((o) => !o.endedAt && Date.parse(o.startsAt) > t).length,
    over: offers.filter((o) => end(o) <= t).length,
  }
}

export function articleSummary(articles: { status: 'draft' | 'published' }[]) {
  const published = articles.filter((a) => a.status === 'published').length
  return { published, drafts: articles.length - published }
}

export function mediaSummary(media: { kind: string }[]) {
  const of = (kind: string) => media.filter((m) => m.kind === kind).length
  return { photo: of('photo'), video: of('video'), sticker: of('sticker'), song: of('song') }
}

export function teamSummary(staff: { twoFactorEnabled: boolean }[], switches: { enabled: boolean }[]) {
  return {
    people: staff.length,
    noTwoStep: staff.filter((s) => !s.twoFactorEnabled).length,
    switchesOn: switches.filter((s) => s.enabled).length,
    switches: switches.length,
  }
}
