import { liveCovers } from './live-covers'

/**
 * Designs gallery: the filters already work without JavaScript (radio inputs); this keeps the count
 * in words and opens a larger preview of a design in a dialog.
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

  const dialog = document.querySelector<HTMLDialogElement>('[data-preview-dialog]')
  if (!dialog || typeof dialog.showModal !== 'function') return
  const screen = dialog.querySelector<HTMLElement>('[data-preview-screen]')
  const name = dialog.querySelector<HTMLElement>('[data-preview-name]')
  const tag = dialog.querySelector<HTMLElement>('[data-preview-tag]')
  const use = dialog.querySelector<HTMLAnchorElement>('[data-preview-use]')
  const phone = dialog.querySelector<HTMLElement>('[data-live-phone]')
  document.querySelectorAll<HTMLAnchorElement>('.gallery [data-preview]').forEach((link) =>
    link.addEventListener('click', (e) => {
      const card = link.closest<HTMLElement>('.design-card')
      const cover = card?.querySelector('[data-cover]')
      if (!card || !cover || !screen) return
      e.preventDefault()
      screen.replaceChildren(cover.cloneNode(true))
      if (name) name.textContent = card.dataset.name ?? ''
      if (tag) tag.textContent = card.dataset.tag ?? ''
      const useLink = card.querySelector<HTMLAnchorElement>('.btn-primary')
      if (use && useLink) use.href = useLink.href
      dialog.showModal()
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) phone?.classList.add('is-live')
    }),
  )
  dialog.addEventListener('close', () => phone?.classList.remove('is-live'))
}
