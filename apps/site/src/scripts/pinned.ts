/**
 * The "held still" part of the home page (build roadmap Part 3), on IntersectionObserver:
 *
 * - How it works ([data-steps]): on computers with motion, the step list and picture stick while three markers
 *   scroll by; the marker crossing the middle of the screen makes its step current (aria-current="step").
 *
 * Without the script, on phones and with reduced motion, it is a plain list. Safe to call more than once.
 * ("What your page includes" used this too until the owner removed that section, 15 Dec 2026.)
 */
export function initPinned(root: ParentNode = document): void {
  const pin =
    matchMedia('(min-width: 1100px)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const middle = { rootMargin: '-50% 0px -50% 0px' }

  root.querySelectorAll<HTMLElement>('[data-steps]').forEach((sec) => {
    if (!pin || sec.dataset.bound) return
    sec.dataset.bound = '1'
    const steps = [...sec.querySelectorAll<HTMLElement>('[data-step]')]
    const set = (i: number) =>
      steps.forEach((s, k) =>
        k === i ? s.setAttribute('aria-current', 'step') : s.removeAttribute('aria-current'),
      )
    set(0)
    sec.classList.add('is-pinned')
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) set(Number((e.target as HTMLElement).dataset.stepTrig))
    }, middle)
    sec.querySelectorAll('[data-step-trig]').forEach((t) => io.observe(t))
  })
}
