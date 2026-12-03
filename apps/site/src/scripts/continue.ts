/**
 * "Continue where you left off" (build roadmap Part 8d): when "Make your page" has a page saved on this
 * phone or computer, every website page shows a slim bar that leads back to it. Nothing is sent anywhere;
 * the draft stays in this browser (the account's `lme.make`, the same address as the website).
 */
export const DRAFT_KEY = 'lme.make'
export const CLOSED_KEY = 'lme.continue.closed'

/** Functions with one name on the page (the account's draft keeps a second name typed for another kind). */
const ONE_NAME = new Set(['birthday', 'baby_shower', 'other'])

const name = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 40) : '')

/** The bar's sentence for a stored draft, or null when there is nothing to continue. */
export function continueLine(raw: string | null): string | null {
  if (!raw) return null
  let draft: unknown
  try {
    draft = JSON.parse(raw)
  } catch {
    return null
  }
  if (!draft || typeof draft !== 'object') return null
  const d = draft as Record<string, unknown>
  const primary = name(d.primary)
  if (!primary) return null
  const secondary = ONE_NAME.has(String(d.occasion)) ? '' : name(d.secondary)
  return `Your page for ${secondary ? `${primary} & ${secondary}` : primary} is saved.`
}

export function initContinueBar(doc: Document = document) {
  const bar = doc.querySelector<HTMLElement>('[data-continue]')
  if (!bar) return
  const root = doc.documentElement
  let line: string | null = null
  try {
    if (!sessionStorage.getItem(CLOSED_KEY)) line = continueLine(localStorage.getItem(DRAFT_KEY))
  } catch {
    // Storage is blocked: there is nothing saved to continue.
  }
  if (!line) {
    root.classList.remove('has-draft')
    return
  }
  // textContent, never HTML: the names are whatever the visitor typed.
  bar.querySelector('[data-continue-line]')!.textContent = line
  root.classList.add('has-draft')
  bar.querySelector('[data-continue-close]')?.addEventListener('click', () => {
    root.classList.remove('has-draft')
    try {
      sessionStorage.setItem(CLOSED_KEY, '1')
    } catch {
      // Closed for this page view only.
    }
  })
}
