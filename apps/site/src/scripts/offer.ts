import { countdown } from '@linksmyevent/content/countdown'
import { countdownText } from '../lib/countdown'

/**
 * The offer bar and pop-up (build roadmap Part 3): the countdowns tick each second and both remove themselves
 * when the offer ends; the pop-up opens by itself only on a visitor's first visit (remembered per offer) and
 * again from the bar; the bar's ✕ hides it for this visit.
 */
const seenKey = (id: string) => `lme-offer-seen:${id}`
const store = {
  get: (s: Storage, k: string) => {
    try {
      return s.getItem(k)
    } catch {
      return null
    }
  },
  set: (s: Storage, k: string, v: string) => {
    try {
      s.setItem(k, v)
    } catch {
      // private mode: the pop-up may show again next visit, which is fine
    }
  },
}

export function initOffer() {
  const bar = document.querySelector<HTMLElement>('[data-offer-bar]')
  const pop = document.querySelector<HTMLDialogElement>('[data-offer-pop]')
  const end = bar?.dataset.offerEnd ?? pop?.dataset.offerEnd
  if (!end) return

  if (bar && store.get(sessionStorage, 'lme-offer-bar-closed') === end) bar.remove()
  bar?.querySelector('[data-offer-bar-close]')?.addEventListener('click', () => {
    store.set(sessionStorage, 'lme-offer-bar-closed', end)
    bar.remove()
  })

  if (pop) {
    const id = pop.dataset.offerId ?? ''
    pop.addEventListener('close', () => store.set(localStorage, seenKey(id), '1'))
    // A tap on the dim area outside the card closes it too.
    pop.addEventListener('click', (e) => {
      if (e.target === pop) pop.close()
    })
    document.querySelector('[data-offer-open]')?.addEventListener('click', () => pop.showModal())
    if (pop.hasAttribute('data-auto') && !store.get(localStorage, seenKey(id))) {
      setTimeout(() => {
        if (!pop.open && document.visibilityState === 'visible') pop.showModal()
      }, 1200)
    }
  }

  const two = (n: number) => String(n).padStart(2, '0')
  const tick = () => {
    const left = countdown(end, new Date())
    if (!left) {
      bar?.remove()
      if (pop?.open) pop.close()
      pop?.remove()
      // The plans go back to their plain prices, and their offer strip goes.
      document.querySelectorAll('[data-offer-strip]').forEach((s) => s.remove())
      document.querySelectorAll('[data-offer-prices]').forEach((g) => g.classList.remove('offer-on'))
      clearInterval(timer)
      return
    }
    // The bar's countdown and the Plans menu's (header) read the same.
    for (const text of document.querySelectorAll('[data-countdown]')) text.textContent = countdownText(left)
    // The pop-up's boxes and the plans' strip tick together.
    for (const unit of ['days', 'hours', 'minutes', 'seconds'] as const)
      document.querySelectorAll(`[data-cd="${unit}"]`).forEach((box) => (box.textContent = two(left[unit])))
  }
  const timer = setInterval(tick, 1000)
}
