/**
 * The header (build roadmap Part 3): menus open on hover or click (one at a time) and close with Escape, a click
 * outside or leaving the header; the name folds into the mark after 40 px of scroll; the phone menu opens from
 * its button and closes with Escape, handing focus back.
 */
export function initHeader() {
  const header = document.querySelector<HTMLElement>('[data-header]')
  if (!header) return
  const buttons = [...header.querySelectorAll<HTMLButtonElement>('[data-panel-btn]')]
  const panelOf = (b: HTMLButtonElement) => document.getElementById(b.getAttribute('aria-controls') ?? '')
  const hover = matchMedia('(hover: hover) and (min-width: 900px)')
  let leaveTimer: ReturnType<typeof setTimeout> | undefined
  // A hover opens a menu just before the click on the same button lands: that click must not close it again.
  let openedAt = 0

  const close = (focus?: HTMLButtonElement) => {
    for (const b of buttons) {
      b.setAttribute('aria-expanded', 'false')
      panelOf(b)?.setAttribute('hidden', '')
    }
    focus?.focus()
  }
  const open = (b: HTMLButtonElement) => {
    close()
    b.setAttribute('aria-expanded', 'true')
    panelOf(b)?.removeAttribute('hidden')
    openedAt = Date.now()
  }
  for (const b of buttons) {
    b.addEventListener('click', () => {
      if (b.getAttribute('aria-expanded') !== 'true') open(b)
      else if (Date.now() - openedAt > 500) close()
    })
    b.addEventListener('mouseenter', () => {
      if (!hover.matches) return
      clearTimeout(leaveTimer)
      if (b.getAttribute('aria-expanded') !== 'true') open(b)
    })
  }
  header.addEventListener('mouseleave', () => {
    if (hover.matches) leaveTimer = setTimeout(() => close(), 200)
  })
  header.addEventListener('mouseenter', () => clearTimeout(leaveTimer))
  document.addEventListener('click', (e) => {
    if (!header.contains(e.target as Node)) close()
  })

  const menuBtn = header.querySelector<HTMLButtonElement>('[data-menu-btn]')
  const phoneMenu = header.querySelector<HTMLElement>('[data-phone-menu]')
  const setMenu = (on: boolean, focus = false) => {
    menuBtn?.setAttribute('aria-expanded', String(on))
    header.classList.toggle('menu-open', on)
    if (on) phoneMenu?.removeAttribute('hidden')
    else phoneMenu?.setAttribute('hidden', '')
    if (!on && focus) menuBtn?.focus()
  }
  menuBtn?.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'))
  phoneMenu?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)))

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    const openBtn = buttons.find((b) => b.getAttribute('aria-expanded') === 'true')
    if (openBtn) close(openBtn)
    if (menuBtn?.getAttribute('aria-expanded') === 'true') setMenu(false, true)
  })

  const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 40)
  addEventListener('scroll', onScroll, { passive: true })
  onScroll()
}
