/**
 * The free pop-up (WelcomePopup.astro): opens by itself once, on a visitor's first visit, and never again
 * after it was closed (remembered in the browser). Not shown to someone who is already making a page.
 */
const SEEN = 'lme-welcome-seen'
const OPEN_AFTER_MS = 6000
const STILL_MS = 500
const MOVES = ['scroll', 'wheel', 'touchmove'] as const
const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}

/**
 * Runs `open` once the visitor has not scrolled for half a second: opening the pop-up takes a frame or two,
 * which shows as a stutter when it happens in the middle of a scroll.
 */
function whenStill(open: () => void) {
  let timer = 0
  const arm = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      for (const type of MOVES) removeEventListener(type, arm, true)
      requestAnimationFrame(open)
    }, STILL_MS)
  }
  // Capture: the page scrolls inside its own smooth scroller, so a scroll never reaches the window as its own.
  for (const type of MOVES) addEventListener(type, arm, { passive: true, capture: true })
  arm()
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
  // Nothing of the pop-up happens while the visitor scrolls. Once they are still, its pictures are fetched
  // and decoded, and then it opens: loading or opening it mid-scroll made the page stutter.
  setTimeout(() => {
    whenStill(() => {
      const ready = [...pop.querySelectorAll('img')].map((img) => {
        img.loading = 'eager'
        return img.decode().catch(() => {})
      })
      const wait = new Promise((done) => setTimeout(done, 4000))
      void Promise.race([Promise.all(ready), wait]).then(() =>
        whenStill(() => {
          if (!pop.open && document.visibilityState === 'visible') pop.showModal()
        }),
      )
    })
  }, OPEN_AFTER_MS)
}
