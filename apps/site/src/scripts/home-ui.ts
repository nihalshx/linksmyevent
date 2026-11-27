import { liveCovers } from './live-covers'

/**
 * Small, library-free behaviour for the home page. Everything already works without it:
 * tabs and prices are radio inputs, the FAQ is <details>, and the invitation shows open without JS.
 */
export function init(): void {
  liveCovers()
  functionPicker()
  envelope()
}

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function functionPicker(): void {
  const section = document.querySelector<HTMLElement>('[data-fn-section]')
  if (!section) return
  const buttons = [...section.querySelectorAll<HTMLButtonElement>('[data-fn]')]
  const screens = [...section.querySelectorAll<HTMLElement>('.fn-screen')]
  const show = (i: number) => {
    section.dataset.fnIndex = String(i)
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
    screens.forEach((s, k) =>
      k === i ? s.removeAttribute('aria-hidden') : s.setAttribute('aria-hidden', 'true'),
    )
  }
  let picked = false
  buttons.forEach((b, i) =>
    b.addEventListener('click', () => {
      picked = true
      show(i)
    }),
  )
  if (reduceMotion()) return
  // Walk through the functions on its own until the visitor picks one, only while it's on screen.
  let visible = false
  new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting), { threshold: 0.3 }).observe(section)
  setInterval(() => {
    if (picked || !visible || document.hidden) return
    show((Number(section.dataset.fnIndex) + 1) % buttons.length)
  }, 2800)
}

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
