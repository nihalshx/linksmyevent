/**
 * Template covers animate only while their phone is on screen and the page is not being scrolled, so a page full
 * of designs stays smooth on a mid-range phone. A phone that scrolls into view shows its cover; its opening
 * starts to play once the visitor stops (nine starting at once in mid-scroll made the home page stutter).
 * Nothing runs under reduced motion (CSS also guards it).
 */
const STOPPED = 160 // ms without scrolling

export function liveCovers(root: ParentNode = document): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const phones = root.querySelectorAll<HTMLElement>('[data-live-phone]')
  if (!('IntersectionObserver' in window)) {
    phones.forEach((p) => p.classList.add('is-live'))
    return
  }
  const seen = new Set<Element>()
  let scrolling = 0
  const play = () => seen.forEach((p) => p.classList.add('is-live'))
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) seen.add(e.target)
      else {
        seen.delete(e.target)
        e.target.classList.remove('is-live')
      }
    }
    if (!scrolling) play()
  })
  phones.forEach((p) => io.observe(p))
  addEventListener(
    'scroll',
    () => {
      clearTimeout(scrolling)
      scrolling = window.setTimeout(() => {
        scrolling = 0
        play()
      }, STOPPED)
    },
    { passive: true },
  )
}
