/**
 * A phone holding several pictures of a design (a design page's steps, the home page phones) shows one at a time.
 * The others wait (loading="lazy"), and the browser would fetch each only once it slides in, a blank moment.
 * When the phone ([data-shots]) comes near the screen, they all load, so each is ready before it shows. A phone
 * that only moves by itself ([data-shots="motion"]) stands still for visitors who ask for less motion: its other
 * pictures never show, so they never load.
 */
export function loadShotsNear(root: ParentNode = document): void {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  // Each phone is watched once, however many parts of the page ask.
  const holders = [...root.querySelectorAll<HTMLElement>('[data-shots]:not([data-shots-watched])')].filter(
    (h) => !(still && h.dataset.shots === 'motion'),
  )
  holders.forEach((h) => (h.dataset.shotsWatched = ''))
  const load = (holder: Element) =>
    holder.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => (img.loading = 'eager'))
  if (!('IntersectionObserver' in window)) return holders.forEach(load)
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        io.unobserve(e.target)
        load(e.target)
      }),
    { rootMargin: '400px' },
  )
  holders.forEach((h) => io.observe(h))
}
