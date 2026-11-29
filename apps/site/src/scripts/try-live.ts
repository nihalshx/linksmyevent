/**
 * "Try it live" on a design's page: put the real design (a sample couple, /_demo/<id>) into the phone.
 * Nothing loads until the visitor taps, so the page itself stays fast.
 */
export function initTryLive(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-try-live]')) {
    button.addEventListener('click', () => {
      const screen = button.closest('.stage')?.querySelector<HTMLElement>('[data-live-screen]')
      const src = button.dataset.src
      if (!screen || !src || screen.querySelector('iframe')) return
      const frame = document.createElement('iframe')
      frame.src = src
      frame.title = button.dataset.title ?? ''
      frame.setAttribute('loading', 'eager')
      screen.replaceChildren(frame)
      button.textContent = button.dataset.playing ?? button.textContent
      button.disabled = true
      frame.focus({ preventScroll: true })
    })
  }
}
