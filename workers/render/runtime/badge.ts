/** The bar a button is fixed in, unless what is fixed is a whole scene of the page. */
function fixedPart(button: Element): Element | null {
  for (let el: Element | null = button; el && el !== document.body; el = el.parentElement)
    if (getComputedStyle(el).position === 'fixed') return el.getBoundingClientRect().height < 160 ? el : null
  return null
}

/**
 * The floating "Made with Linksmyevent" badge (packages/renderer badge.ts): it comes in once the invitation is
 * open, steps aside while a guest types or has a form where it would stand, and leaves when the larger badge at the
 * end of the page is in view. It never comes in under a finger: a tap on an answer must stay a tap on the answer.
 */
export function initBadge(): void {
  const badge = document.querySelector<HTMLElement>('[data-lme-badge="float"]')
  if (!badge) return
  // Straight under <body>: a design that scales its page would otherwise carry the badge along.
  document.body.append(badge)
  let open = false
  let typing = false
  let atEnd = false
  let overForm = false
  let touching = false
  let coming = 0
  let onOpen = () => {}
  const show = () => {
    clearTimeout(coming)
    if (!open || typing || atEnd || overForm) badge.dataset.on = 'false'
    else if (badge.dataset.on !== 'true')
      coming = window.setTimeout(() => {
        if (touching) show()
        else badge.dataset.on = 'true'
      }, 400)
  }
  addEventListener('pointerdown', () => (touching = true), true)
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => (touching = false), true)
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
    place()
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
    overForm = [0.25, 0.5, 0.75].some((x) =>
      [30, 70].some((up) =>
        document
          .elementsFromPoint(innerWidth * x, innerHeight - up)
          .find((el) => !el.closest('.lme-badge'))
          ?.closest('form'),
      ),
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
  // A reply sheet may open over the page without any scroll.
  addEventListener('click', () => setTimeout(place, 600))
  onOpen = place
}
