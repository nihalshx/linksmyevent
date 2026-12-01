import { liveCovers } from './live-covers'

/**
 * Small, library-free behaviour for the home page. Everything already works without it:
 * tabs and prices are radio inputs, the FAQ is <details>, and the invitation shows open without JS.
 */
export function init(): void {
  liveCovers()
  envelope()
}

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function envelope(): void {
  const box = document.querySelector<HTMLElement>('[data-envelope]')
  if (!box) return
  const openBtn = box.querySelector<HTMLButtonElement>('[data-envelope-open]')
  const closeBtn = box.querySelector<HTMLButtonElement>('[data-envelope-close]')
  const title = box.querySelector<HTMLElement>('[data-envelope-title]')
  let timer: number | undefined
  const opened = () => {
    box.dataset.state = 'open'
    title?.focus({ preventScroll: true })
  }
  openBtn?.addEventListener('click', () => {
    clearTimeout(timer)
    if (reduceMotion()) return opened()
    box.dataset.state = 'opening'
    timer = window.setTimeout(opened, 1300)
  })
  closeBtn?.addEventListener('click', () => {
    clearTimeout(timer)
    box.dataset.state = 'closed'
    openBtn?.focus({ preventScroll: true })
  })
}
