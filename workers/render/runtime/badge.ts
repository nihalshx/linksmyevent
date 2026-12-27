/** The bar a button is fixed in, unless what is fixed is a whole scene of the page. */
function fixedPart(button: Element): Element | null {
  for (let el: Element | null = button; el && el !== document.body; el = el.parentElement)
    if (getComputedStyle(el).position === 'fixed') return el.getBoundingClientRect().height < 160 ? el : null
  return null
}

/**
 * The floating "Made with Linksmyevent" badge (packages/renderer badge.ts): it comes in once the invitation is
 * open, steps aside while a guest types, and leaves when the larger badge at the end of the page is in view.
 */
export function initBadge(): void {
  const badge = document.querySelector<HTMLElement>('[data-lme-badge="float"]')
  if (!badge) return
  // Straight under <body>: a design that scales its page would otherwise carry the badge along.
  document.body.append(badge)
  let open = false
  let typing = false
  let atEnd = false
  let onOpen = () => {}
  const show = () => {
    badge.dataset.on = String(open && !typing && !atEnd)
  }
  const covered = () => {
    const at = document.elementFromPoint(innerWidth / 2, innerHeight / 2)
    return Boolean(at?.closest('[data-part="envelope"]'))
  }
  const look = () => {
    if (covered()) return void setTimeout(look, 400)
    open = true
    onOpen()
  }
  setTimeout(look, 900)
  const field = (el: EventTarget | null) =>
    el instanceof HTMLElement && el.matches('input:not([type="radio"],[type="checkbox"]),textarea,select')
  document.addEventListener('focusin', (e) => {
    typing = field(e.target)
    show()
  })
  document.addEventListener('focusout', () => {
    typing = false
    show()
  })
  const end = document.querySelector<HTMLElement>('[data-lme-badge="end"]')
  const place = () => {
    const at = end?.getBoundingClientRect()
    // A design that stacks its scenes keeps the last one in place, unseen, until its turn.
    atEnd = Boolean(
      end &&
      at &&
      at.bottom > 0 &&
      at.top < innerHeight - 20 &&
      end.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false,
    )
    // A design's own menu or reply button along the bottom stays free: the badge stands above it.
    let lift = 0
    for (const x of [0.25, 0.5, 0.75])
      for (const el of document.elementsFromPoint(innerWidth * x, innerHeight - 34)) {
        const button = el.closest('a,button,nav')
        if (!button || button.closest('.lme-badge,.lme-easy,.lme-song,.lme-ty-card')) continue
        const bar = fixedPart(button)
        if (bar) lift = Math.max(lift, innerHeight - bar.getBoundingClientRect().top + 10)
      }
    badge.style.bottom = lift ? `${lift}px` : ''
    show()
  }
  let waiting = 0
  addEventListener(
    'scroll',
    () => {
      if (waiting) return
      // Once more after the page has settled: scenes fade in after the scroll.
      waiting = window.setTimeout(() => {
        waiting = 0
        place()
        setTimeout(place, 700)
      }, 150)
    },
    { passive: true },
  )
  addEventListener('resize', place)
  onOpen = place
}
