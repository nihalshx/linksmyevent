/**
 * A design's page (build roadmap Part 3): the arrows and the screen buttons step the phone through the design's
 * screens. "Try it live" swaps all of this for the real design (scripts/try-live.ts), and the arrows step aside.
 */
export function initSteps(): void {
  const shot = document.querySelector<HTMLElement>('[data-steps]')
  if (!shot) return
  const stage = shot.closest<HTMLElement>('.stage')
  const view = shot.querySelector<HTMLElement>('[data-steps-screen]')
  const screens = [...shot.querySelectorAll<HTMLElement>('[data-step-screen]')]
  const thumbs = [...document.querySelectorAll<HTMLButtonElement>('[data-step-thumb]')]
  let at = 0
  const show = (i: number) => {
    at = i
    screens.forEach((s, k) => (s.hidden = k !== i))
    thumbs.forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)))
    view?.setAttribute('aria-label', thumbs[i]?.getAttribute('aria-label') ?? '')
  }
  const step = (by: number) => show((at + by + screens.length) % screens.length)
  shot.querySelector('[data-step-prev]')?.addEventListener('click', () => step(-1))
  shot.querySelector('[data-step-next]')?.addEventListener('click', () => step(1))
  thumbs.forEach((t, i) => t.addEventListener('click', () => show(i)))
  document.querySelector('[data-try-live]')?.addEventListener('click', () => stage?.classList.add('is-live'))
}
