/**
 * The free pop-up (WelcomePopup.astro): opens by itself once, on a visitor's first visit, and never again
 * after it was closed (remembered in the browser). Not shown to someone who is already making a page.
 */
const SEEN = 'lme-welcome-seen'
const OPEN_AFTER_MS = 6000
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
  // After the visitor has had a look at the page: the pop-up's photo and film-like pictures are heavy, and
  // loading them at once slowed the first screen (the home page speed check failed with them at 1.2 s).
  setTimeout(() => {
    if (!pop.open && document.visibilityState === 'visible') pop.showModal()
  }, OPEN_AFTER_MS)
}
