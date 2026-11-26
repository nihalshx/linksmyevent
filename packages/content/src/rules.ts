/**
 * Our rules for event pages, as in the terms ("What isn't allowed", apps/site/src/pages/terms.astro).
 * When the team takes a page down they pick one, and the couple's email says which (task 1.23).
 * Each reads after "because it …".
 */
export const PAGE_RULES = {
  money: 'asks guests for money, bank details, OTPs or KYC',
  impersonation: 'pretends to be someone else',
  scam: 'offers loans, lotteries, crypto or something illegal',
  harmful: 'has hateful, violent or sexual content',
  guest_data: 'collects guests’ details for something other than the celebration',
} as const

export type PageRule = keyof typeof PAGE_RULES
export const PAGE_RULE_IDS = Object.keys(PAGE_RULES) as PageRule[]

export const isPageRule = (v: unknown): v is PageRule =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(PAGE_RULES, v)
