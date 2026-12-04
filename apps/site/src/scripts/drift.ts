/**
 * The strip's moving row (build roadmap Part 3). The row is a sideways scroller, so a finger can always swipe
 * it. When motion is allowed, the row is repeated until it is wider than the screen plus two copies, and it
 * moves left at a slow, steady speed while it is on screen; it jumps back by one copy's width where the eye
 * cannot tell, so it never ends in either direction. It stops while someone touches, drags, scrolls or tabs
 * into it, and starts again a moment after. A mouse can drag it. Nothing moves by itself with reduced motion.
 */
const SPEED = 30 // px a second
const REST = 1600 // ms still after the last touch

export function initDrift(root: ParentNode = document): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  root.querySelectorAll<HTMLElement>('[data-drift-view]').forEach((view) => {
    const row = view.querySelector<HTMLElement>('[data-drift]')
    const copy = row?.firstElementChild as HTMLElement | null
    if (!row || !copy || view.classList.contains('is-drifting')) return
    const width = copy.getBoundingClientRect().width
    if (!width) return
    // Wide enough for the widest this screen can get (a phone turned sideways, a window made bigger), with
    // one spare copy on each side to swipe into.
    const need = Math.max(innerWidth, screen.width) + width * 2
    for (let total = width; total < need; total += width) {
      const clone = copy.cloneNode(true) as HTMLElement
      clone.setAttribute('aria-hidden', 'true')
      clone.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'))
      row.append(clone)
    }
    view.classList.add('is-drifting')
    view.scrollLeft = width

    let at = width // where the row is, with fractions (scrollLeft keeps whole pixels on some phones)
    let last = 0
    let restUntil = 0
    let held = false
    let seen = false
    let frame = 0
    // Keep within the middle copies, so there is always more row on both sides.
    const wrap = (x: number) => (x >= width * 2 ? x - width : x < width ? x + width : x)
    const tick = (now: number) => {
      frame = 0
      const dt = last ? Math.min(now - last, 64) : 0
      last = now
      if (!held && now >= restUntil) {
        at = wrap(at + (SPEED * dt) / 1000)
        view.scrollLeft = at
      } else {
        // Someone is moving it: follow them, and still never reach an end.
        const x = wrap(view.scrollLeft)
        if (x !== view.scrollLeft && !held) view.scrollLeft = x
        at = x
      }
      if (seen) frame = requestAnimationFrame(tick)
    }
    const rest = () => (restUntil = performance.now() + REST)

    new IntersectionObserver(([e]) => {
      seen = Boolean(e?.isIntersecting)
      last = 0
      if (seen && !frame) frame = requestAnimationFrame(tick)
    }).observe(view)

    for (const ev of ['touchstart', 'touchmove', 'wheel', 'keydown', 'focusin'] as const)
      view.addEventListener(ev, rest, { passive: true })
    view.addEventListener('touchend', rest, { passive: true })

    // A mouse drags the row; a drag is not a click on the design under it.
    let startX = 0
    let startAt = 0
    let moved = false
    view.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      held = true
      moved = false
      startX = e.clientX
      startAt = view.scrollLeft
    })
    addEventListener('pointermove', (e) => {
      if (!held) return
      const dx = e.clientX - startX
      if (Math.abs(dx) > 4 && !moved) {
        moved = true
        view.classList.add('is-held')
      }
      if (moved) view.scrollLeft = startAt - dx
    })
    const drop = () => {
      if (!held) return
      held = false
      view.classList.remove('is-held')
      view.scrollLeft = wrap(view.scrollLeft)
      rest()
    }
    addEventListener('pointerup', drop)
    addEventListener('pointercancel', drop)
    view.addEventListener(
      'click',
      (e) => {
        if (!moved) return
        e.preventDefault()
        e.stopPropagation()
        moved = false
      },
      true,
    )
  })
}
