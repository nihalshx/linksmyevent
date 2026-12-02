import { savedDesigns } from './hearts'
import { liveCovers } from './live-covers'

/**
 * The designs gallery (build roadmap Part 3): the occasion and plan filters are radio buttons and the page
 * already applies the address when it opens; this keeps the cards, the count and the address (?occasion=,
 * ?tier=) in step as the visitor changes them, and adds "Saved" (the hearts kept in this browser).
 */
export function initGallery(): void {
  liveCovers()
  const root = document.querySelector<HTMLElement>('[data-gallery-root]')
  if (!root) return
  const cards = [...root.querySelectorAll<HTMLElement>('[data-design-card]')]
  const count = root.querySelector<HTMLElement>('[data-count]')
  const none = root.querySelector<HTMLElement>('[data-gallery-empty]')
  const savedOnly = root.querySelector<HTMLInputElement>('[data-saved-only]')
  const picked = (name: string) =>
    root.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value ?? 'all'

  const apply = () => {
    const occasion = picked('occasion')
    const tier = picked('tier')
    const saved = new Set(savedOnly?.checked ? savedDesigns() : [])
    let shown = 0
    for (const card of cards) {
      const ok =
        (occasion === 'all' || (card.dataset.occasions ?? '').split(' ').includes(occasion)) &&
        (tier === 'all' || card.dataset.tier === tier) &&
        (!savedOnly?.checked || saved.has(card.dataset.designCard ?? ''))
      card.hidden = !ok
      if (ok) shown++
    }
    if (count)
      count.textContent =
        shown === 1 ? (count.dataset.one ?? '') : (count.dataset.many ?? '').replace('{n}', String(shown))
    if (none) none.hidden = shown > 0
    const url = new URL(location.href)
    for (const [key, value] of [
      ['occasion', occasion],
      ['tier', tier],
    ] as const) {
      if (value === 'all') url.searchParams.delete(key)
      else url.searchParams.set(key, value)
    }
    history.replaceState(null, '', url)
  }

  root.addEventListener('change', apply)
  document.addEventListener('lme:saved', () => {
    if (savedOnly?.checked) apply()
  })
  root.querySelector('[data-show-all]')?.addEventListener('click', (e) => {
    e.preventDefault()
    for (const name of ['occasion', 'tier']) {
      const all = root.querySelector<HTMLInputElement>(`input[name="${name}"][value="all"]`)
      if (all) all.checked = true
    }
    if (savedOnly) savedOnly.checked = false
    apply()
  })
}
