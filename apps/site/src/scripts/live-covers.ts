/**
 * Template covers animate only while their phone is on screen, so a page full of designs
 * stays smooth on a mid-range phone. Nothing runs under reduced motion (CSS also guards it).
 */
export function liveCovers(root: ParentNode = document): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const phones = root.querySelectorAll<HTMLElement>('[data-live-phone]')
  if (!('IntersectionObserver' in window)) {
    phones.forEach((p) => p.classList.add('is-live'))
    return
  }
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.target.classList.toggle('is-live', e.isIntersecting)),
    { rootMargin: '80px' },
  )
  phones.forEach((p) => io.observe(p))
}
