/**
 * The two "held still" parts of the home page (build roadmap Part 3), both on IntersectionObserver:
 *
 * - How it works ([data-steps]): on computers with motion, the step list and picture stick while three markers
 *   scroll by; the marker crossing the middle of the screen makes its step current (aria-current="step").
 * - What your page includes ([data-parts]): tapping a part glides the phone's screen to it, everywhere. On
 *   computers with motion the phone also sticks and follows the part crossing the middle as the list scrolls.
 *
 * Without the script, on phones and with reduced motion, both are plain lists. Safe to call more than once.
 */
const SCREEN = 852 // px, one sample screen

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

  root.querySelectorAll<HTMLElement>('[data-parts]').forEach((sec) => {
    if (sec.dataset.bound) return
    sec.dataset.bound = '1'
    const buttons = [...sec.querySelectorAll<HTMLButtonElement>('[data-part-btn]')]
    const screens = sec.querySelector<HTMLElement>('[data-part-screens]')
    // A tap wins over the scroll for a moment, so the phone doesn't jump to whatever part is in the middle.
    let tappedAt = 0
    const go = (i: number) => {
      buttons.forEach((b, k) => b.setAttribute('aria-current', String(k === i)))
      // Screen 0 is the cover; part i is screen i + 1.
      if (screens) screens.style.transform = `translateY(-${(i + 1) * SCREEN}px)`
    }
    buttons.forEach((b, i) =>
      b.addEventListener('click', () => {
        tappedAt = Date.now()
        go(i)
      }),
    )
    if (!pin) return
    sec.classList.add('is-pinned')
    const io = new IntersectionObserver((entries) => {
      if (Date.now() - tappedAt < 900) return
      for (const e of entries) if (e.isIntersecting) go(Number((e.target as HTMLElement).dataset.part))
    }, middle)
    sec.querySelectorAll('[data-part]').forEach((li) => io.observe(li))
  })
}
