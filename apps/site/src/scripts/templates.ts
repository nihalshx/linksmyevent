import { liveCovers } from './live-covers'

/**
 * Designs gallery: the filters already work without JavaScript (radio inputs); this keeps the count
 * in words. "Preview" on a card opens the design's own page (/templates/<slug>).
 */
export function initGallery(): void {
  liveCovers()
  const count = document.querySelector<HTMLElement>('[data-count]')
  document.querySelectorAll<HTMLInputElement>('[data-filter]').forEach((input) =>
    input.addEventListener('change', () => {
      if (!count) return
      const n = Number(input.dataset.n)
      count.textContent =
        n === 1 ? (count.dataset.one ?? '') : (count.dataset.many ?? '').replace('{n}', String(n))
    }),
  )
}
