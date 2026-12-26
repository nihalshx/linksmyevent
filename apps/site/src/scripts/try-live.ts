/**
 * "Try it live" on a design's page: put the real design (a sample couple, /_demo/<id>) into the phone. Tapping the
 * phone does the same and opens the invitation too, as that tap would on a guest's phone. Nothing loads until the
 * visitor taps, so the page itself stays fast; the film (or picture) stays in the phone until the design is ready.
 */
export function initTryLive(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-try-live]')) {
    const stage = button.closest<HTMLElement>('.stage')
    const screen = stage?.querySelector<HTMLElement>('[data-live-screen]')
    const src = button.dataset.src
    if (!stage || !screen || !src) continue
    const play = (openIt: boolean) => {
      if (screen.querySelector('iframe')) return
      const before = [...screen.children]
      const frame = document.createElement('iframe')
      frame.src = src
      frame.title = button.dataset.title ?? ''
      frame.setAttribute('loading', 'eager')
      frame.style.opacity = '0'
      frame.addEventListener(
        'load',
        () => {
          frame.style.opacity = ''
          before.forEach((el) => el.remove())
          frame.focus({ preventScroll: true })
          if (openIt) setTimeout(() => openInvitation(frame), 500)
        },
        { once: true },
      )
      screen.append(frame)
      screen.setAttribute('aria-busy', 'true')
      frame.addEventListener('load', () => screen.removeAttribute('aria-busy'), { once: true })
      stage.classList.add('is-live')
      button.textContent = button.dataset.playing ?? button.textContent
      button.disabled = true
    }
    button.addEventListener('click', () => play(false))
    screen.querySelector('[data-live-open]')?.addEventListener('click', () => play(true))
  }
}

/** The tap that started the design was meant for its seal: pass it on. */
function openInvitation(frame: HTMLIFrameElement): void {
  try {
    frame.contentDocument?.querySelector<HTMLElement>('[data-part="envelope"] button')?.click()
  } catch {
    // A sample on another address can't be reached: the visitor taps its seal.
  }
}
