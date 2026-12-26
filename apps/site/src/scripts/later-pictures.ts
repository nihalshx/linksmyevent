/**
 * Fills in the pictures that wait (lib/later.ts) when the visitor is about to reach their part of the page: the
 * home page shows every design, and none of those pictures may slow its first look.
 */
export function initLaterPictures(root: ParentNode = document): void {
  const fill = (part: Element) =>
    part.querySelectorAll<HTMLImageElement>('img[data-src]').forEach((img) => {
      const { src, srcset } = img.dataset
      if (srcset) img.srcset = srcset
      if (src) img.src = src
      delete img.dataset.src
      delete img.dataset.srcset
    })
  const parts = root.querySelectorAll('[data-later]')
  if (!('IntersectionObserver' in window)) return parts.forEach(fill)
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          io.unobserve(e.target)
          fill(e.target)
        }
    },
    // About half a phone screen ahead.
    { rootMargin: '400px 0px' },
  )
  parts.forEach((p) => io.observe(p))
}
