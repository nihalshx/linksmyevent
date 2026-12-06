/**
 * The free pop-up (WelcomePopup.astro): opens by itself once, on a visitor's first visit, and never again
 * after it was closed (remembered in the browser). Not shown to someone who is already making a page.
 */
const SEEN = 'lme-welcome-seen'
const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}

export function initWelcome() {
  const pop = document.querySelector<HTMLDialogElement>('[data-welcome-pop]')
  if (!pop) return
  pop.addEventListener('close', () => {
    try {
      localStorage.setItem(SEEN, '1')
    } catch {
      // private mode: it may show again next visit, which is fine
    }
  })
  // A tap on the dim area outside the card closes it too.
  pop.addEventListener('click', (e) => {
    if (e.target === pop) pop.close()
  })
  if (read(SEEN)) return
  setTimeout(() => {
    if (!pop.open && document.visibilityState === 'visible') pop.showModal()
  }, 1200)
}
