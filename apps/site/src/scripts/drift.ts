/**
 * The strip's drifting row (build roadmap Part 3). The page carries one copy of the covers; when motion is
 * allowed, hidden repeats are added until the row is wider than the screen plus one copy, and the row moves
 * one copy's width per loop at a slow, steady speed. Nothing moves with reduced motion.
 */
const SPEED = 26 // px a second

export function initDrift(root: ParentNode = document): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  root.querySelectorAll<HTMLElement>('[data-drift]').forEach((row) => {
    const copy = row.firstElementChild as HTMLElement | null
    if (!copy || row.classList.contains('is-drifting')) return
    const width = copy.getBoundingClientRect().width
    if (!width) return
    // Wide enough for the widest this screen can get (a phone turned sideways, a window made bigger).
    const need = Math.max(innerWidth, screen.width) + width
    for (let total = width; total < need; total += width) {
      const clone = copy.cloneNode(true) as HTMLElement
      clone.setAttribute('aria-hidden', 'true')
      row.append(clone)
    }
    row.style.setProperty('--drift-shift', `-${width}px`)
    row.style.setProperty('--drift-time', `${Math.round(width / SPEED)}s`)
    row.classList.add('is-drifting')
  })
}
