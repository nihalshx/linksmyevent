/**
 * A design's page (build roadmap Part 3): the arrows and the screen buttons step the phone through the design's
 * screens; the section switches turn a screen off (the arrows then skip it). "Try it live" swaps all of this
 * for the real design (scripts/try-live.ts), and the arrows step aside.
 */
export function initSteps(): void {
  const shot = document.querySelector<HTMLElement>('[data-steps]')
  if (!shot) return
  const stage = shot.closest<HTMLElement>('.stage')
  const view = shot.querySelector<HTMLElement>('[data-steps-screen]')
  const screens = [...shot.querySelectorAll<HTMLElement>('[data-step-screen]')]
  const thumbs = [...document.querySelectorAll<HTMLButtonElement>('[data-step-thumb]')]
  const ids = screens.map((s) => s.dataset.stepScreen ?? '')
  const off = new Set<string>()
  let at = 0
  const on = () => ids.map((id, i) => ({ id, i })).filter((x) => !off.has(x.id))
  const show = (i: number) => {
    at = i
    screens.forEach((s, k) => (s.hidden = k !== i))
    thumbs.forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)))
    view?.setAttribute('aria-label', thumbs[i]?.getAttribute('aria-label') ?? '')
  }
  const step = (by: number) => {
    const list = on()
    const pos = list.findIndex((x) => x.i === at)
    const next = list[(pos + by + list.length) % list.length]
    if (next) show(next.i)
  }
  shot.querySelector('[data-step-prev]')?.addEventListener('click', () => step(-1))
  shot.querySelector('[data-step-next]')?.addEventListener('click', () => step(1))
  thumbs.forEach((t, i) => t.addEventListener('click', () => show(i)))
  document.querySelectorAll<HTMLButtonElement>('[data-step-switch]').forEach((sw) =>
    sw.addEventListener('click', () => {
      const id = sw.dataset.stepSwitch ?? ''
      const showing = sw.getAttribute('aria-checked') !== 'true'
      sw.setAttribute('aria-checked', String(showing))
      if (showing) off.delete(id)
      else off.add(id)
      const k = ids.indexOf(id)
      if (thumbs[k]) thumbs[k].hidden = !showing
      if (!showing && at === k) step(-1)
    }),
  )
  document.querySelector('[data-try-live]')?.addEventListener('click', () => stage?.classList.add('is-live'))
}
